import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

type ChatMessage = {
  role?: string;
  text?: string;
};

const ALLOWED_TASKS = [
  'caption',
  'image-prompt',
  'video-script',
  'bulk',
  'chat'
];

function clean(value: unknown, maxLength: number): string {
  return String(value ?? '').trim().slice(0, maxLength);
}

export async function POST(request: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is missing in Vercel Environment Variables.' },
        { status: 503 }
      );
    }

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Supabase URL or key is missing in Vercel Environment Variables.' },
        { status: 503 }
      );
    }

    const authorization = request.headers.get('authorization') || '';
    const accessToken = authorization.startsWith('Bearer ')
      ? authorization.slice(7).trim()
      : '';

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Please sign in first, then try again.' },
        { status: 401 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data: authData, error: authError } =
      await supabase.auth.getUser(accessToken);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: 'Your login session is invalid or expired. Please sign in again.' },
        { status: 401 }
      );
    }

    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid request body. Please try again.' },
        { status: 400 }
      );
    }

    const task = clean(body.task, 40);

    if (!ALLOWED_TASKS.includes(task)) {
      return NextResponse.json(
        { error: 'Invalid AI task selected.' },
        { status: 400 }
      );
    }

    const product = clean(body.product, 500);
    const category = clean(body.category, 150);
    const audience = clean(body.audience, 150);
    const language = clean(body.language, 50) || 'Hinglish';
    const tone = clean(body.tone, 100) || 'Friendly & Engaging';
    const description = clean(body.description, 2500);
    const bulk = clean(body.bulk, 6000);

    let prompt = '';
    let maxOutputTokens = 2500;

    // AI CHAT
    if (task === 'chat') {
      const message = clean(body.message, 4000);

      if (!message) {
        return NextResponse.json(
          { error: 'Please type a question for AI Assistant.' },
          { status: 400 }
        );
      }

      const rawHistory = Array.isArray(body.history)
        ? (body.history as ChatMessage[]).slice(-10)
        : [];

      const historyText = rawHistory
        .map((item) => {
          const speaker =
            item.role === 'assistant' ? 'AI Assistant' : 'User';

          return `${speaker}: ${clean(item.text, 1200)}`;
        })
        .filter((line) => !line.endsWith(': '))
        .join('\n\n');

      prompt = `
You are RG SELLPILOT AI Assistant.

You are an expert in:
- Ecommerce and online selling
- Product listing and SEO
- Digital marketing
- Social media growth
- Business ideas and planning
- Product descriptions and captions
- Customer service

LANGUAGE:
Reply in the same language and style as the user's latest message.
Understand Hindi, English and Hinglish.
Use simple, natural language.

ANSWER STYLE:
- Start with a direct answer.
- Use short headings when helpful.
- Use numbered steps and bullet points.
- Highlight important information using **bold**.
- Give practical examples and next steps.
- Avoid unnecessary technical language.

ACCURACY:
Never invent product features, prices, reviews, sales figures or platform policies.
Do not guarantee business results.
If important information is missing, ask one short follow-up question.
Do not claim that you performed an action outside this chat.

Previous conversation:
${historyText || 'No previous messages.'}

Latest user message:
${message}

Answer the latest user message helpfully.
`;

      maxOutputTokens = 2800;
    }

    // OTHER AI CONTENT TASKS
    else {
      if (task !== 'bulk' && !product) {
        return NextResponse.json(
          { error: 'Please enter a product name or product details.' },
          { status: 400 }
        );
      }

      if (task === 'bulk' && !bulk) {
        return NextResponse.json(
          { error: 'Please enter product details for Bulk Create.' },
          { status: 400 }
        );
      }

      const context = `
Product: ${product || 'Not provided'}
Category: ${category || 'Not specified'}
Target audience: ${audience || 'Not specified'}
Additional details: ${description || 'Not provided'}
Language: ${language}
Tone: ${tone}
`;

      const qualityRules = `
Write in ${language} using clear, natural and easy-to-understand language.
Use helpful headings, short paragraphs, bullet points and **bold highlights**.
Make the output ready to copy and use.
Never invent product specifications, materials, certifications, discounts, prices, guarantees or performance claims.
Only mention benefits supported by the supplied details.
`;

      const prompts: Record<string, string> = {
        caption: `
Create a high-quality ecommerce social media caption.

${qualityRules}

Structure:
1. Strong opening hook.
2. Product benefits based only on supplied facts.
3. Natural call to action.
4. 5 to 10 relevant hashtags.

Make it suitable for Instagram, Facebook and YouTube Shorts.

${context}
`,

        'image-prompt': `
Create a detailed, ready-to-copy prompt for a professional ecommerce product image.

Describe:
- Background
- Lighting
- Composition
- Camera angle
- Product placement
- Colors and visual mood

Keep the product faithful to supplied details.
Do not add fake labels or product features.
Include a short negative prompt.

${qualityRules}
${context}
`,

        'video-script': `
Create a practical ecommerce social video script.

Include:
1. A strong hook for the first 3 seconds.
2. Scene-by-scene visual directions.
3. Voiceover.
4. On-screen text.
5. A clear call to action.

Keep the script suitable for the requested duration.
Do not invent product facts.

${qualityRules}
${context}
`,

        bulk: `
Create a separate ecommerce caption for every product below.

Give every product:
- Its own hook
- Factual product benefits
- Call to action
- Relevant hashtags

Do not merge products.
Do not invent product facts.

${qualityRules}

Products:
${bulk}
`
      };

      prompt = prompts[task];
      maxOutputTokens = task === 'bulk' ? 5000 : 2500;
    }

    // GEMINI API
    const model =
      process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens
          }
        }),
        cache: 'no-store'
      }
    );

    const responseData = await geminiResponse.json().catch(() => null);

    if (!geminiResponse.ok) {
      const providerMessage =
        responseData?.error?.message ||
        `Gemini API request failed with status ${geminiResponse.status}.`;

      console.error(
        'Gemini API error:',
        geminiResponse.status,
        providerMessage
      );

      if (geminiResponse.status === 429) {
        return NextResponse.json(
          { error: 'Gemini free-tier quota or rate limit reached. Please wait and try again.' },
          { status: 429 }
        );
      }

      if (
        geminiResponse.status === 401 ||
        geminiResponse.status === 403
      ) {
        return NextResponse.json(
          { error: 'Gemini API key is invalid or does not have access. Check GEMINI_API_KEY in Vercel.' },
          { status: 502 }
        );
      }

      if (geminiResponse.status === 404) {
        return NextResponse.json(
          { error: `Gemini model "${model}" was not found or is unavailable.` },
          { status: 502 }
        );
      }

      return NextResponse.json(
        { error: providerMessage },
        { status: 502 }
      );
    }

    const generatedText =
      responseData?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text || '')
        .join('\n')
        .trim();

    if (!generatedText) {
      return NextResponse.json(
        { error: 'Gemini did not return text. Please try again.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ text: generatedText });

  } catch (error) {
    console.error('RG SELLPILOT AI route error:', error);

    return NextResponse.json(
      { error: 'Server error while generating AI content. Please try again.' },
      { status: 500 }
    );
  }
}
