
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

const clean = (v: unknown, max = 1500) =>
  typeof v === 'string' ? v.trim().slice(0, max) : '';

const supabaseKey = () =>
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';

export async function POST(req: NextRequest) {
  let admin: ReturnType<typeof createClient> | null = null;
  let userId = '';
  let creditsConsumed = false;

  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const anon = supabaseKey();
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    const account = process.env.CLOUDFLARE_ACCOUNT_ID || '';
    const token = process.env.CLOUDFLARE_API_TOKEN || '';

    if (!url || !anon || !service || !account || !token) {
      return NextResponse.json(
        {
          error: 'Image generation server setup incomplete. Check Supabase server keys and Cloudflare variables in Vercel.'
        },
        { status: 503 }
      );
    }

    const bearer = req.headers.get('authorization') || '';
    const accessToken = bearer.startsWith('Bearer ')
      ? bearer.slice(7).trim()
      : '';

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Please sign in first.' },
        { status: 401 }
      );
    }

    const auth = createClient(url, anon, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const {
      data: { user },
      error: authError
    } = await auth.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Your session is invalid. Please sign in again.' },
        { status: 401 }
      );
    }

    userId = user.id;

    const prompt = clean((await req.json())?.prompt);

    if (prompt.length < 8) {
      return NextResponse.json(
        { error: 'Please enter a more detailed image prompt.' },
        { status: 400 }
      );
    }

    admin = createClient(url, service, {
      auth: { persistSession: false }
    });

    // Consume AI credits
    const { data: quota, error: quotaError } =
      await (admin as any).rpc('rg_consume_ai_credits', {
        p_user_id: user.id,
        p_amount: 10
      });

    if (quotaError) {
      return NextResponse.json(
        {
          error: 'Daily credits are not configured. Apply the Supabase migration first.'
        },
        { status: 503 }
      );
    }

    if (!quota?.ok) {
      return NextResponse.json(
        {
          error: 'Daily free credits exhausted. Please try again after the daily reset.',
          credits: quota
        },
        { status: 429 }
      );
    }

    creditsConsumed = true;

    // Cloudflare FLUX image generation
    const cf = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ prompt })
      }
    );

    if (!cf.ok) {
      await (admin as any)
        .rpc('rg_refund_ai_credits', {
          p_user_id: user.id,
          p_amount: 10
        })
        .catch(() => undefined);

      creditsConsumed = false;

      return NextResponse.json(
        {
          error: `Cloudflare image generation failed (${cf.status}).`,
          detail: (await cf.text()).slice(0, 500)
        },
        { status: 502 }
      );
    }

    const result = await cf.json();
    const image = result?.result?.image;

    if (!image) {
      await (admin as any)
        .rpc('rg_refund_ai_credits', {
          p_user_id: user.id,
          p_amount: 10
        })
        .catch(() => undefined);

      creditsConsumed = false;

      return NextResponse.json(
        { error: 'Image provider returned no image.' },
        { status: 502 }
      );
    }

    return NextResponse.json({
      image: `data:image/png;base64,${image}`,
      creditsRemaining: quota.remaining,
      creditsUsed: 10
    });

  } catch (e) {
    if (admin && userId && creditsConsumed) {
      await (admin as any)
        .rpc('rg_refund_ai_credits', {
          p_user_id: userId,
          p_amount: 10
        })
        .catch(() => undefined);
    }

    return NextResponse.json(
      {
        error: e instanceof Error
          ? e.message
          : 'Unexpected image generation error.'
      },
      { status: 500 }
    );
  }
}
