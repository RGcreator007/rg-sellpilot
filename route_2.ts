import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
const clean = (v: unknown, max = 1200) => typeof v === 'string' ? v.trim().slice(0, max) : '';

export async function POST(req: NextRequest) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const account = process.env.CLOUDFLARE_ACCOUNT_ID;
    const token = process.env.CLOUDFLARE_API_TOKEN;
    if (!url || !anon || !service || !account || !token) return NextResponse.json({ error: 'Image generation is not configured. Add the server environment variables in Vercel.' }, { status: 503 });
    const bearer = req.headers.get('authorization') || '';
    const accessToken = bearer.startsWith('Bearer ') ? bearer.slice(7) : '';
    if (!accessToken) return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    const auth = createClient(url, anon, { auth: { persistSession: false } });
    const { data: { user }, error } = await auth.auth.getUser(accessToken);
    if (error || !user) return NextResponse.json({ error: 'Your session is invalid. Please sign in again.' }, { status: 401 });
    const body = await req.json();
    const prompt = clean(body.prompt);
    if (prompt.length < 8) return NextResponse.json({ error: 'Please enter a more detailed image prompt.' }, { status: 400 });
    const admin = createClient(url, service, { auth: { persistSession: false } });
    const { data: quota, error: quotaError } = await admin.rpc('rg_consume_ai_credits', { p_user_id: user.id, p_amount: 10 });
    if (quotaError) return NextResponse.json({ error: 'Daily credits are not configured. Apply the Supabase migration first.' }, { status: 503 });
    if (!quota?.ok) return NextResponse.json({ error: 'Daily free credits exhausted. Please try again after the daily reset.', credits: quota }, { status: 429 });
    const cf = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt })
    });
    if (!cf.ok) {
      await admin.rpc('rg_refund_ai_credits', { p_user_id: user.id, p_amount: 10 });
      const detail = await cf.text();
      return NextResponse.json({ error: `Cloudflare image generation failed (${cf.status}).`, detail: detail.slice(0, 500) }, { status: 502 });
    }
    const result = await cf.json();
    const image = result?.result?.image;
    if (!image) {
      await admin.rpc('rg_refund_ai_credits', { p_user_id: user.id, p_amount: 10 });
      return NextResponse.json({ error: 'Image provider returned no image.' }, { status: 502 });
    }
    return NextResponse.json({ image: `data:image/png;base64,${image}`, creditsRemaining: quota.remaining, creditsUsed: 10 });
  } catch {
    return NextResponse.json({ error: 'Unexpected image generation error.' }, { status: 500 });
  }
}
