import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

const allowedTasks = ['caption', 'image-prompt', 'video-script', 'bulk'];

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!apiKey || !supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Server configuration is missing.' },
        { status: 503 }
      );
    }

    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7)
      : '';

    if (!token) {
      return NextResponse.json(
        { error: 'Please sign in first.' },
        { status: 401 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return NextResponse.json(
        { error: 'Please sign in again.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const task = String(body.task || '');

    if (!allowedTasks.includes(task)) {
      return NextResponse.json(
        { error: 'Invalid AI task.' },
        { status: 400 }
      );
    }

    const product = String(body.product || '').slice(0, 160);
    const category = String(body.category || '').slice(0, 100);
    const audience = String(body.audience || '').slice(0, 100);
    const language = String(body.language || 'English').slice(0, 40);
    const tone = String(body.tone || 'Friendly').slice(0, 80);
    const description = String(body.description || '').slice(0, 1800);
    const bulk = String(body.bulk || '').slice(0, 5000);

    if (task !== 'bulk' && !product.trim()) {
      return NextResponse.json(
        { error: 'Enter a product name.' },
        { status: 400 }
      );
    }

    if (task === 'bulk' && !bulk.trim()) {
      return NextResponse.json(
        { error: 'Enter product details.' },
        { status: 400 }
      );
    }

    const context = `
Product: ${product}
Category: ${category}
Audience: ${audience}
Description: ${description}
Language: ${language}
Tone: ${tone}
`;

    const prompts: Record<string, string> = {
      caption: `Create an engaging ecommerce social media caption. Include a hook, product benefits, call to action and relevant hashtags. Do not invent facts.\n${context}`,

      'image-prompt': `Create a detailed prompt for an ecommerce product image. Describe lighting, background, composition and camera angle. This is a prompt only, not an actual image.\n${context}`,

      'video-script': `Create a 20-30 second ecommerce product video script with scenes, visuals, voiceover, on-screen text and a call to action. This is a script only, not an actual video.\n${context}`,

      bulk: `Create a separate ecommerce social media caption for each product below. Include a hook, benefits, call to action and hashtags. Do not invent facts. Language: ${language}. Tone: ${tone}.\n${bulk}`
    };

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [{ text: prompts[task] }]
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: task === 'bulk' ? 5000 : 1800
          }
        }),
        cache: 'no-store'
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: result?.error?.message || 'AI request failed.' },
        { status: response.status === 429 ? 429 : 502 }
      );
    }

    const text = result?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text || '')
      .join('\n')
      .trim();

    if (!text) {
      return NextResponse.json(
        { error: 'AI returned an empty response.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ text });
  } catch (error) {
    console.error('AI route error:', error);

    return NextResponse.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
