# RG SELLPILOT AI media integration — setup required

This update adds server-side API routes and a Supabase migration while preserving the existing app UI. The Create Content screen calls these routes. The API routes and Supabase migration must be configured before live generation works.

## 1. Supabase database

Run `supabase/migrations/202612130001_rg_ai_credits_and_keys.sql` in Supabase SQL Editor. It creates a 100-credit daily internal quota and encrypted Magic Hour key storage. Quota resets at 00:00 UTC. Internal credits are not Magic Hour or Cloudflare provider credits.

## 2. Vercel environment variables

Copy `.env.example` variable names into Vercel Project → Settings → Environment Variables and add values there. Never commit real secrets.

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`): Supabase publishable/anon key. The app accepts either name.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key (server-only; never use NEXT_PUBLIC_).
- `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`: Cloudflare Workers AI account credentials.
- `MAGIC_HOUR_ENCRYPTION_KEY`: exactly 64 hex characters (32 random bytes). Generate locally with `openssl rand -hex 32`.
- Keep existing `GEMINI_API_KEY` for text AI.

Redeploy after setting variables.

## 3. New server routes

- `POST /api/media/image` — authenticated Cloudflare FLUX image generation; consumes 10 internal credits.
- `POST /api/magic-hour/connect` — authenticated encrypted storage of a user's own Magic Hour API key.
- `DELETE /api/magic-hour/connect` — disconnects the saved key.
- `POST /api/magic-hour/video` — authenticated Magic Hour text-to-video request; consumes 25 internal credits.

Send the Supabase access token in `Authorization: Bearer <access_token>`. Image/video POST body: `{ "prompt": "..." }`. Connect POST body: `{ "apiKey": "..." }`. Never send a provider key from browser storage; only send it once over HTTPS to the connect endpoint.

The video endpoint returns the provider's initial response. If Magic Hour returns an asynchronous job ID, a separate status polling flow still needs to be added before presenting a finished video in the product UI.

## 4. Important limitations before production

- The app has the API-key form, credit display and image preview wired. Video job status polling and final video rendering still need implementation.
- The credit costs (10 image / 25 video) are RG SELLPILOT internal quota units chosen for this first integration, not provider credit prices. Revisit them after real provider cost testing.
- Magic Hour account balance is not displayed; no provider balance endpoint has been wired.
- Confirm Magic Hour's current commercial-use terms and API pricing before offering this inside a commercial SaaS.
- Cloudflare usage is paid/limited by the project owner's Cloudflare account. Apply rate limits and usage alerts before public launch.
- No payment gateway, subscription, auto-renewal or automatic billing has been enabled.
