/** Integration boundary: real OAuth/API credentials and approved callback URLs are required. */
export type IntegrationName = 'openai'|'meta'|'youtube'|'tiktok'|'amazon'|'flipkart'|'meesho';
export function integrationStatus() {
 return { ai: !!process.env.OPENAI_API_KEY, meta: !!process.env.META_APP_ID, youtube: !!process.env.GOOGLE_CLIENT_ID, tiktok: !!process.env.TIKTOK_CLIENT_KEY, payments: process.env.PAYMENTS_ENABLED === 'true' };
}
export function requireConfigured(name: IntegrationName) {
 const s = integrationStatus();
 const ready: Record<IntegrationName, boolean> = {openai:s.ai,meta:s.meta,youtube:s.youtube,tiktok:s.tiktok,amazon:false,flipkart:false,meesho:false};
 if (!ready[name]) throw new Error(`${name} integration is not configured. Add approved API credentials and complete the provider setup first.`);
}
