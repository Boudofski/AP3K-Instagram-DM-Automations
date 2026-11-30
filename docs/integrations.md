# AP3K integration map

Last checked: 2026-11-30. Start in [Vercel project settings](https://vercel.com/ap3k/saas-instagram-dm-automations/settings) for deploys, environment scopes, and runtime logs. Vercel Marketplace is not the inventory of everything AP3K uses. The table lists service owners and where to make changes. Record variable names here, never values.

| Service | Where it is managed | AP3K connection |
| --- | --- | --- |
| Vercel | [AP3K team](https://vercel.com/ap3k) | Next.js production and previews, deployment/runtime logs, [spend alerts](https://vercel.com/ap3k/~/settings/billing/spend-management), Web Analytics and Speed Insights clients gated by visitor consent. |
| GitHub | [AP3K repository](https://github.com/Boudofski/SAAS-Instagram-DM-Automations) | Existing Vercel Git connection. `main` is the production source. GitHub Actions runs CI; the follow-up and marketing workflows are manual fallbacks, not a second recurring scheduler. |
| Neon | [Neon Console](https://console.neon.tech), MA GLOBAL → insta dm saas | One external Vercel installation. Production Prisma uses `DATABASE_URL`; migrations prefer the direct `DATABASE_URL_UNPOOLED`. Keep this connection and the protected production branch. |
| Upstash QStash | [Upstash Console](https://console.upstash.com), QStash | One active US schedule for `/api/cron/automation-follow-ups` every five minutes. The EU schedule for the same destination is paused. Vercel holds a publishing token and verification keys for regional callbacks. See `scripts/qstash-schedule.mjs` and `lib/qstash-scheduler-auth.ts`. |
| Upstash Blob | [Upstash Console](https://console.upstash.com), Blob | Attachment storage; AP3K uses the existing bucket through `UPSTASH_BLOB_TOKEN`. Not a Vercel Blob or Redis resource. |
| Clerk | [Clerk Dashboard](https://dashboard.clerk.com) | Authentication. Separate Vercel production/preview variable entries for `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`. Check instance identity at Clerk before replacing values. |
| Stripe | [Stripe Dashboard](https://dashboard.stripe.com) | Billing, prices, checkout and `/api/webhooks/stripe`. Current Stripe environment entries are production-only. Review test and live modes in Stripe before changes. |
| Resend | [Resend Dashboard](https://resend.com/overview) | Transactional and owner emails; `/api/webhooks/resend` receives delivery events. Production and preview have separate variable entries for `RESEND_API_KEY`; entry separation does not establish key isolation. |
| Meta / Instagram | [Meta for Developers](https://developers.facebook.com/apps/) | Instagram OAuth and Graph API, plus `/api/webhooks/meta`. Some Meta variable entries are shared across production and preview; keep live callback and webhook URLs on the production domain. |
| AI routing | AP3K admin and the configured model providers | The app supports Google, Groq and OpenRouter via its provider configuration. Vercel provides `AI_CONFIG_ENCRYPTION_KEY`. Do not replace it or add an AI gateway just to make the service visible in Vercel. |

## Guardrails for changes

- Keep one owner per service. The Git provider is already connected; do not add a second deployment trigger. The existing Upstash QStash and Blob resources do not need to be reprovisioned. Do not install Redis unless a measured problem calls for it.
- Do not unpause the EU schedule while the US schedule is active. Publishing and signing keys have different purposes. Validate the current publishing region and both verification key pairs before cleaning up credentials. A successful scheduled run is a better check than the Marketplace badge.
- Current project settings include an app-managed `DATABASE_URL` entry scoped to both Production and Preview, plus a branch-specific preview override. Preview builds do not run production migrations, but that alone does not isolate preview runtime traffic. Before load testing, use an isolated database and test credentials; verify preview sign-in, attachment handling and third-party calls before removing the shared scope. Do not turn on automatic database branching for every preview as a shortcut.
- Vercel metered overage notifications are set at $10, $15, and $20. Automatic production pausing is off. Marketplace charges and direct provider invoices need separate checks.
- Use the existing Vercel observability tools before adding dashboards, log drains, or agents with new permissions. Start with production errors, queue responses, and agreed baseline measurements.

## Checks after a connection change

1. Verify the deployment is READY and its commit matches GitHub. For database changes, inspect the build migration result and check `GET https://ap3k.com/api/health`.
2. For QStash changes, verify the expected schedule is the only active one for its destination. Check the next real delivery returns HTTP 200. Do not manually replay live events to test connectivity.
3. For login, billing, email, or attachments, verify the correct existing account and test the changed path in an isolated environment. Do not use a live purchase or send customer mail for a smoke test.
