# RG SELLPILOT

A responsive Next.js workspace inspired by the supplied SellPilot dashboard references.

## Included
- Dashboard, Create Content, My Products, Social Accounts, Social Post, Scheduled Posts, Analytics, Subscription, and Settings pages.
- Responsive dark-navy sidebar, light dashboard surfaces, purple accent theme, cards, charts, filters, forms, product upload preview, draft/post scheduling UI, and toast feedback.
- Subscription/payment screen is deliberately **non-charging**. It does not create a subscription, recurring payment, or payment request.
- Demo product and post data is local to the browser session. Real integrations are not falsely simulated.

## Run locally
1. Install Node.js 18.17+ (Node 20 LTS recommended).
2. Extract this ZIP.
3. In this folder run `npm install`.
4. Run `npm run dev` and open `http://localhost:3000`.
5. For production validation run `npm run build`, then `npm start`.

## Deploy to Vercel
Import the GitHub repository into Vercel. Framework preset: Next.js. Build command: `npm run build`; output directory: leave default. No environment variables are needed for the demo UI.

## Important: real services
The current project is a complete front-end starter/demo, not a production backend. To enable real AI video/image generation, AI captions, OAuth connections, scheduled publishing, marketplace imports, persistent user accounts, and analytics, configure the relevant providers and a secure backend/database. Required credentials belong in server-side environment variables only; never commit secrets to GitHub. `.env.example` lists placeholders. Social publishing must use each platform's official API, app review, permissions, and supported content rules.

## Billing safety
No payment gateway is integrated. No payment is initiated and no automatic subscription or renewal can start. Add a payment provider only after explicit product and compliance decisions, and require a deliberate user confirmation for every purchase/renewal.
