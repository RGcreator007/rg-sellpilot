import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getDecryptedMagicKey } from '../../../../lib/magic-hour';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
 try {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''; const anon = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''; const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const authHeader = req.headers.get('authorization') || ''; const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!url || !anon || !service || !token) return NextResponse.json({ error: 'Please sign in and configure server environment variables.' }, { status: 401 });
  const auth = createClient(url, anon, { auth: { persistSession: false } }); const { data: { user } } = await auth.auth.getUser(token); if (!user) return NextResponse.json({ error: 'Invalid login session.' }, { status: 401 });
  const body = await req.json(); const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 1500) : ''; if (prompt.length < 8) return NextResponse.json({ error: 'Enter a detailed video prompt.' }, { status: 400 });
  const apiKey = await getDecryptedMagicKey(user.id); if (!apiKey) return NextResponse.json({ error: 'Connect your own Magic Hour API key in Settings first.' }, { status: 400 });
  const admin = createClient(url, service, { auth: { persistSession: false } }); const { data: quota, error } = await admin.rpc('rg_consume_ai_credits', { p_user_id: user.id, p_amount: 25 }); if (error) return NextResponse.json({ error: 'Daily credits are not configured. Apply the Supabase migration first.' }, { status: 503 }); if (!quota?.ok) return NextResponse.json({ error: 'Daily free credits exhausted. Try again after the daily reset.', credits: quota }, { status: 429 });
  const response = await fetch('https://api.magichour.ai/v1/text-to-video', { method: 'POST', headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, name: 'RG SELLPILOT video' }) });
  const data = await response.json().catch(() => ({})); if (!response.ok) { await admin.rpc('rg_refund_ai_credits', { p_user_id: user.id, p_amount: 25 }); return NextResponse.json({ error: data?.message || `Magic Hour request failed (${response.status}).` }, { status: 502 }); }
  return NextResponse.json({ ...data, creditsUsed: 25, creditsRemaining: quota.remaining });
 } catch { return NextResponse.json({ error: 'Unexpected video generation error.' }, { status: 500 }); }
}
