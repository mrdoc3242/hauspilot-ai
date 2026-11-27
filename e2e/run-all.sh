#!/usr/bin/env bash
# Runs every automated test. Expects: local Supabase running, app on :3000 started with the
# mock env from README ("Running the test suite"), and e2e/mock-anthropic.cjs on :4010.
set -u
cd "$(dirname "$0")/.."
pass=0; fail=0; failed=()
run() { echo "=== $1"; if eval "$2"; then pass=$((pass+1)); else fail=$((fail+1)); failed+=("$1"); fi; }
run "unit (CSV parser + matching)" "npx tsx --test tests/*.test.ts"
run "multi-tenant isolation (RLS + storage)" "node e2e/rls.cjs"
run "smoke (register → property → tenant → dashboard)" "node e2e/smoke.cjs"
run "core flows (plan limit, maintenance, contracts, i18n, search)" "node e2e/core-flows.cjs"
run "password reset (Mailpit)" "node e2e/password-reset.cjs"
run "payments + CSV import" "node e2e/payments.cjs"
run "documents + tasks" "node e2e/docs-tasks.cjs"
run "AI assistant (mock API)" "node e2e/ai.cjs"
run "communication (mock email API)" "node e2e/messages.cjs"
run "notifications + daily job" "node e2e/notifications.cjs"
run "Stripe webhooks + billing" "node e2e/stripe-webhook.cjs"
echo; echo "Suites passed: $pass, failed: $fail"; for f in "${failed[@]:-}"; do [ -n "$f" ] && echo "  FAILED: $f"; done
[ "$fail" -eq 0 ]
