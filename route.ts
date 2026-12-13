
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

type ChatMessage = {
  role?: string;
  text?: string;
};

const ALLOWED_TASKS = ['caption', 'image-prompt', 'video-script', 'bulk', 'chat'];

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
    const responseStyle = clean(body.responseStyle, 30).toLowerCase();
    const conciseMode = responseStyle !== 'detailed';

    let prompt = '';
    let maxOutputTokens = 1800;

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
        ? (body.history as ChatMessage[]).slice(-8)
        : [];

      const historyText = rawHistory
        .map((item) => {
          const speaker =
            item.role === 'assistant' ? 'AI Assistant' : 'User';

          return `${speaker}: ${clean(item.text, 900)}`;
        })
        .filter((line) => !line.endsWith(': '))
        .join('\n\n');

      prompt = `
You are RG SELLPILOT AI Assistant, a helpful and practical assistant for ecommerce, online selling, product listings, SEO, digital marketing, social media and business.

LANGUAGE AND TONE:
- Reply in the same language and style as the user's latest message.
- Understand and naturally use Hindi, English and Hinglish.
- Sound friendly, clear and human, like a helpful ChatGPT assistant.
- Do not sound robotic, overly formal or repetitive.

ANSWER STYLE:
- Give the direct answer first.
- Keep normal answers concise: usually 2-6 short sentences or a few bullets.
- Use simple words and short paragraphs.
- Use headings or numbered steps only when they genuinely make the answer easier to follow.
- Use **bold** only for important points.
- Add an occasional relevant emoji when it feels natural; do not overuse emojis.
- Do not repeat the user's question or add unnecessary introductions, conclusions or disclaimers.
- If the user asks for detail, provide a fuller step-by-step explanation.
- If one essential detail is missing, ask only one short follow-up question.

ACCURACY:
- Never invent product features, prices, reviews, sales figures or platform policies.
- Do not guarantee business results.
- Clearly say when you are unsure or when information may have changed.
- Do not claim to have performed actions outside this chat.

Previous conversation:
${historyText || 'No previous messages.'}

Latest user message:
${message}

Answer the latest user message directly and helpfully.
`;

      maxOutputTokens = conciseMode ? 900 : 2200;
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
Write in ${language} using clear, natural, easy-to-understand language.
Keep the output focused and avoid filler, repeated points and unnecessary explanations.
Use short paragraphs and bullets where useful. Make the result ready to copy and use.
Never invent product specifications, materials, certifications, discounts, prices, guarantees or performance claims.
Only mention benefits supported by the supplied details. If a detail is unknown, leave it out rather than guessing.
`;

      const prompts: Record<string, string> = {
        caption: `
Create one engaging ecommerce social media caption.

${qualityRules}

Keep it concise and suitable for Instagram, Facebook and YouTube Shorts.
Include a strong opening hook, factual product benefits, a natural call to action and 5-8 relevant hashtags.
Avoid unnecessary headings or explanations.

${context}
`,

        'image-prompt': `
Create a detailed, ready-to-copy prompt for a professional ecommerce product image.

Describe the background, lighting, composition, camera angle, product placement, colors and visual mood.
Keep the product faithful to the supplied details. Do not add fake labels or product features.
Finish with a short negative prompt. Output only the prompt and negative prompt, without a long explanation.

${qualityRules}
${context}
`,

        'video-script': `
Create a practical ecommerce social video script for the requested duration.

Include a strong first-3-second hook, concise scene-by-scene visual directions, voiceover, on-screen text and a clear call to action.
Keep each scene focused and easy to film. Do not invent product facts.

${qualityRules}
${context}
`,

        bulk: `
Create a separate, concise ecommerce caption for every product below.

For each product include its own hook, factual benefits, call to action and relevant hashtags.
Keep products separate. Do not merge products or invent product facts.
Use clear product labels so each caption is easy to identify.

${qualityRules}

Products:
${bulk}
`
      };

      prompt = prompts[task];
      maxOutputTokens =
        task === 'bulk' ? 4200 :
        task === 'image-prompt' ? 1400 : 1600;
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
            temperature: 0.65,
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
