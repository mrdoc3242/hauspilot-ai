# Test results

Run on 2026-11-27 against a **production build** (`next build && next start`) and a local Supabase stack (Postgres, Auth, Storage, Mailpit).

| Check | Result |
|---|---|
| TypeScript (`tsc --noEmit`) | ✅ no errors |
| ESLint (`next/core-web-vitals`, `next/typescript`) | ✅ no warnings |
| `next build` | ✅ 25 routes compiled |
| Unit tests (CSV parsing, amount/date formats, payment matching) | ✅ 8 / 8 |
| End-to-end suites (Playwright + REST) | ✅ 11 / 11 suites, 104 checks (see note) |

## End-to-end suites

| Suite | What it proves |
|---|---|
| Multi-tenant isolation (`e2e/rls.cjs`) | With user B's own token, B cannot read A's rows in 17 tables, cannot update/delete/insert into A's org, cannot attach records to A's property via composite FKs, cannot join A's org, cannot run admin functions, cannot read A's member list, cannot set `is_demo`, cannot download/sign/upload files in A's storage folder; anonymous users read nothing |
| Smoke | Register → property → apartment → tenant with lease → dashboard |
| Core flows | Free-plan limit blocks the 3rd apartment; apartment edit from row menu; contractor + ticket; Kanban move; internal comment + history; table view; lease termination; dashboard reflects records; DE ↔ EN switch; global search; logged-out users are redirected |
| Password reset | Reset mail delivered (Mailpit), link sets a new password, login with it works; no account enumeration |
| Payments + CSV | Rent schedule generation, overdue status, partial payment, CSV import with suggestion, duplicate import skipped, confirmed match marks month paid, receipts, status filter, reminder draft |
| Documents + tasks | Upload PDF to private bucket, in-app preview via signed URL, edit category/links, filters, public URL denied, delete; task create/validate/complete/edit/delete, grouping |
| AI assistant* | Unauthenticated API rejected; tool loop reads real data (unpaid rent); task proposal is **not** created until confirmed; message draft saved only after click; second account sees none of the first account's data |
| Communication* | Draft create/edit, send requires confirmation naming the recipient, provider receives the stored tenant address and org sender name, inbound log, internal note, auto-categorization, category filter, reminder from payments, mobile layout |
| Notifications + daily job | Trigger on new ticket, cron rejects missing/wrong secret, creates lease/overdue/unassigned/task notifications, second run creates no duplicates, bell + page, mark all read |
| Stripe webhooks + billing | Unsigned/invalid signatures rejected; `incomplete` does not unlock a plan; verified `active` event sets Pro (limit 15); duplicate event ignored; older event cannot overwrite newer state; `deleted` falls back to free; users cannot write their subscription via the API; checkout without reachable Stripe shows an error and changes nothing; success page says "pending" until the webhook confirms |

\* The Anthropic and Resend APIs were replaced by a local stand-in (`e2e/mock-anthropic.cjs`) because no API keys were available in the build environment. This verifies the request/response handling, the tool loop, confirmation gates and data isolation, **not** the behavior of the live services.

**Note:** in the full run, one step ("confirm match" in the payments suite) hit a 15-second timeout while 11 suites were running back to back; the suite passed when re-run on its own. No code was changed between the two runs.

## Not verified (needs real credentials or network)
- Live Claude responses (quality of extraction, analysis and answers).
- Actual e-mail delivery through Resend.
- Creating Stripe Checkout / Customer Portal sessions on Stripe's servers (api.stripe.com was not reachable from the build environment); webhook handling was verified with correctly signed test events.
- Deployment on Vercel and Vercel Cron invocation.
