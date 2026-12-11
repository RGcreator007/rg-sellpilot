# Production integration checklist

- [ ] Choose and configure a database (PostgreSQL/Supabase or equivalent).
- [ ] Add authentication and server-side session protection.
- [ ] Implement secure upload storage and file validation.
- [ ] Connect an AI provider for product understanding, captions, image/video generation, and cost limits.
- [ ] Build official OAuth flows for Meta, YouTube, TikTok, Pinterest and X where eligible.
- [ ] Add a queue/worker and scheduler for approved posts; include retries, rate limits and audit logs.
- [ ] Implement marketplace import using permitted seller APIs/feeds and their terms.
- [ ] Persist analytics from platform APIs and clearly label estimated/demo values.
- [ ] Add payment gateway only if requested; no auto-charge by default and require explicit consent.
- [ ] Configure monitoring, backups, privacy policy, terms, deletion/export workflows and security review.
