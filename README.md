# HausPilot AI

AI-assisted property management for private landlords and small property managers in Austria and Germany.
German is the primary UI language, English is secondary, and the i18n layer is ready for Russian.

**Stack:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, shadcn-style components on Radix UI, Supabase (Postgres, Auth, Storage, RLS), Anthropic Claude API, Stripe Billing, Resend, Recharts, Zod, React Hook Form.

---

## Features

| Area | What works |
|---|---|
| Landing page (`/`) | German marketing page: hero, product preview, features, how it works, pricing, FAQ, CTA, footer |
| Auth | Register, login, logout, password reset by e-mail, session refresh in middleware, protected routes, profile |
| Dashboard | Summary cards, 4 charts (income, payment history, occupancy, maintenance costs), activity feed, expiring leases, overdue rent, latest tickets, rule-based hints + optional AI insights. Every number comes from the database |
| Properties & apartments | CRUD, private image upload, rent + operating costs, tenant assignment, plan limits enforced in the database |
| Tenants | CRUD, optional lease on creation, rental history, payments balance, documents |
| Contracts | Lease CRUD, termination, overlap protection; PDF upload → Claude extracts fields → **user reviews and confirms** before anything is saved |
| Maintenance | Tickets with statuses New / Waiting for review / Assigned / In progress / Completed / Cancelled and priorities Low / Medium / High / Emergency, Kanban (drag & drop + menu) and table, photos, contractors, internal comments, costs, history, AI categorization suggestion |
| Payments | Monthly rent schedule from leases, manual receipts (partial payments), statuses Paid / Pending / Overdue / Partially paid, reminder drafts, **CSV bank import** (Erste, Raiffeisen, Sparkasse, N26 style columns, UTF-8/Windows-1252) with duplicate detection and match suggestions that the user confirms. No live bank connection is claimed |
| Documents | Private bucket, categories, upload PDF/images, search, filters, in-app preview, download (short-lived signed URLs), links to property/tenant, AI summary of invoices |
| Tasks | CRUD, grouped by overdue / upcoming / no date / done, AI-proposed tasks marked as such |
| AI assistant | Tool calling over the signed-in user's own data (RLS), read-only tools; tasks and messages are only **proposed** and created after a click |
| Communication | Conversations per tenant, drafts, AI reply drafts, inbound log, internal notes, categories (manual + keyword auto-categorization), e-mail via Resend **after explicit confirmation**. WhatsApp is marked as "in preparation"; nothing is simulated |
| Notifications | In-app center + bell; expiring leases, overdue rent, new / unassigned maintenance, due tasks; deduplicated; daily scheduled job |
| Billing | Starter €19 (3 apartments), Pro €49 (15), Business €99 (50), free tier (2). Stripe Checkout, Customer Portal, status display. Plans change **only** through signature-verified webhooks |
| Settings | Profile, language, organization, reply-to address, password, integration status, members |

---

## Architecture & security

- **Multi-tenancy:** every org-owned table has `organization_id`. Row Level Security is enabled on **every** table; policies use `is_org_member()` / `is_org_admin()`. Child tables use composite foreign keys `(ref_id, organization_id)` so a record can never point at another organization's data.
- **Storage:** private buckets `documents` and `property-images`; objects live under `<organization_id>/…` and storage policies check membership. Files are served through 5-minute signed URLs.
- **Server-side validation:** every server action re-validates input with the same Zod schema as the form (`src/lib/actions.ts`); the frontend is never trusted. Authorization is enforced by RLS in Postgres, not by UI checks.
- **Secrets:** API keys are only read on the server (`src/lib/env.ts`, `server-only` imports). The service-role key is used only by the Stripe webhook, the cron job and the demo seed.
- **Business rules in the database:** signup trigger (profile, org, owner membership, free subscription), apartment plan limit trigger, no overlapping active leases (exclusion constraint), apartment status sync, payment status computation, receipt totals, activity log, notification generation.
- **AI guardrails:** the assistant runs with the user's own Supabase client (RLS), has no write tools, verifies IDs it proposes, is instructed not to invent numbers or give legal decisions, and shows which tools were used. Contract extraction never creates or edits a lease without user confirmation. Model output is validated with Zod.
- **Billing integrity:** `subscriptions` is not writable by users. Checkout success pages show "pending" until the webhook confirms. Webhooks are signature-verified, idempotent (`stripe_events`) and ignore out-of-order events (`last_event_at`).

```
src/
  app/(marketing)       landing page
  app/(auth)            login, register, forgot password
  app/(app)/…           authenticated app pages
  app/api/ai/chat       AI assistant (tool loop)
  app/api/stripe/webhook  Stripe webhook
  app/api/cron/daily    scheduled job
  server/               server actions ("use server")
  lib/                  supabase clients, session, validation, AI, payments CSV/matching, plans
  i18n/                 de / en dictionaries
supabase/migrations/    schema, business logic, RLS + storage, notifications, billing
scripts/seed-demo.ts    demo account (separate, flagged)
e2e/                    Playwright end-to-end tests + API mocks used only by tests
tests/                  unit tests
```

---

## Local setup

Requirements: Node.js 20+, Docker (for local Supabase).

```bash
npm install
npm run db:start                 # starts local Supabase and applies all migrations
npx supabase status              # copy API URL, anon key, service_role key
cp .env.example .env.local       # fill NEXT_PUBLIC_SUPABASE_URL / ANON_KEY / SERVICE_ROLE_KEY, CRON_SECRET
npm run dev                      # http://localhost:3000
```

Local auth e-mails (password reset) are caught by Mailpit at http://127.0.0.1:54324.

Optional demo account with fictitious data (only on local Supabase unless `ALLOW_DEMO_SEED=true`):

```bash
npm run seed:demo                # prints login: demo@hauspilot.demo / DemoPasswort2026!
```

The demo organization is flagged `is_demo`: a banner is shown on every page, billing is disabled for it, and users cannot set this flag themselves.

Without API keys the app still works fully for manual workflows; AI buttons, e-mail sending and checkout are disabled with a clear message, and **Settings → Integrations** shows what is configured.

---

## Integrations that need credentials

| Integration | Env vars | Used for |
|---|---|---|
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Database, auth, storage (required) |
| Anthropic | `ANTHROPIC_API_KEY` (optional `ANTHROPIC_MODEL`) | Assistant, contract extraction, document analysis, AI drafts, insights, ticket categorization |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_STARTER/PRO/BUSINESS` | Subscriptions |
| Resend | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Sending tenant e-mails |
| Cron | `CRON_SECRET` | Protects `/api/cron/daily` |

### Supabase (production)
1. Create a project (EU region, e.g. Frankfurt, for GDPR).
2. `npx supabase link --project-ref <ref>` then `npx supabase db push` to apply `supabase/migrations`.
3. Auth → URL configuration: Site URL = your domain, redirect URL `https://<domain>/auth/callback`.
4. Auth → SMTP: configure an SMTP sender (Resend SMTP works) so reset e-mails are delivered.
5. Copy URL, anon key and service-role key into your hosting environment.

### Stripe
1. In test mode create one product per plan with a monthly EUR price: Starter €19, Pro €49, Business €99. Put the price IDs into `STRIPE_PRICE_*`.
2. Customer Portal (Settings → Billing → Customer portal): enable plan switching between the three prices, payment method update and cancellation.
3. Webhook endpoint `https://<domain>/api/stripe/webhook` with events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`. Put the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Local testing: `stripe listen --forward-to localhost:3000/api/stripe/webhook` and use the printed `whsec_…`; pay with card `4242 4242 4242 4242`.

### Resend
Verify your sending domain, set `RESEND_FROM_EMAIL` (e.g. `noreply@your-domain.at`) and `RESEND_API_KEY`. The organization's "reply-to address" in Settings receives tenant replies.

### Anthropic
Set `ANTHROPIC_API_KEY`. The default model is `claude-opus-5-5`; override with `ANTHROPIC_MODEL` if needed.

---

## Deployment (Vercel)

1. Push the repository to GitHub and import it in Vercel (framework: Next.js).
2. Add all environment variables from `.env.example` (Production + Preview). Set `NEXT_PUBLIC_APP_URL` to the public URL.
3. `vercel.json` registers the daily cron (`0 5 * * *` UTC → `/api/cron/daily`). Vercel sends `Authorization: Bearer $CRON_SECRET` automatically when `CRON_SECRET` is set.
4. Apply migrations to the production database (`npx supabase db push`) before the first deploy.
5. Configure the Stripe webhook and Supabase redirect URLs with the production domain.

Any Node host works too (`npm run build && npm start`); call `/api/cron/daily` once a day with the bearer header from your scheduler.

---

## Running the test suite

```bash
npm run typecheck && npm run lint && npm test     # types, lint, unit tests
```

End-to-end tests run against a real local Supabase and a running app. The AI and e-mail providers are replaced by a small local stand-in (`e2e/mock-anthropic.cjs`, test-only) so the tool loop and send flow can be exercised without real keys:

```bash
node e2e/mock-anthropic.cjs &          # port 4010
ANTHROPIC_API_KEY=sk-ant-mock ANTHROPIC_API_BASE_URL=http://127.0.0.1:4010 \
RESEND_API_KEY=re_mock RESEND_FROM_EMAIL=noreply@hauspilot.test RESEND_BASE_URL=http://127.0.0.1:4010 \
STRIPE_SECRET_KEY=sk_test_mock STRIPE_WEBHOOK_SECRET=whsec_test_secret \
STRIPE_PRICE_STARTER=price_starter STRIPE_PRICE_PRO=price_pro STRIPE_PRICE_BUSINESS=price_business \
npm run build && npx next start -p 3000 &
npm run test:e2e
```

See `TEST_RESULTS.md` for the latest run.

---

## Known limitations

- No live bank connection (by design): bank data comes from CSV exports. PSD2/open-banking would need a licensed provider.
- WhatsApp is not connected; the data model has a `whatsapp` channel reserved for a future WhatsApp Business API integration.
- Inviting additional team members is not implemented yet (the schema and RLS support multiple members and roles).
- Inbound e-mails are logged manually; there is no inbound mail parsing yet.
- Russian is prepared in the data model and locale type but has no dictionary yet.
- The AI features were tested against a local stand-in of the API (request/response shape and tool loop), not against the live Anthropic API, because no key was available in the build environment. The same applies to sending e-mails (Resend) and to creating Checkout/Portal sessions on Stripe's servers.
- Operating-cost settlement (Betriebskostenabrechnung), indexation (Indexanpassung) and accounting exports are not included.
