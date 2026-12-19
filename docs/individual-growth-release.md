# Individual growth release
Goal: low-cost verified individual signups, first workout activation, retention and voluntary Pro conversion. Keep trainer platform available organically. Price stays USD $3.99/month and paid AI allowance remains 50/month. No card to begin; no automatic charge. Free workout logging and existing data remain accessible after expiry. Do not delete any media or backups at expiry.

## Release gate
This branch is not a production release. Review supabase/migrations/20261218000000_individual_pro_trial.sql and validate it in an isolated Supabase project before launch. Confirm the prerequisite billing and AI tables and journal policies exist before applying; the repository migrations do not bootstrap every legacy production table. Do not apply to production simply to make the preview work. Confirm every entitlement path (backup, CSV, journal upload, settings, checkout, AI) and remaining copy. Apply the reviewed migration immediately before deploying the coordinated app build; record the campaign launch timestamp once and never reset it. Audit whether re-confirmation or email changes can extend email_confirmed_at and persist an immutable per-user start if necessary before release. Existing paying memberships take priority; confirm fallback behavior for former paying and trainer accounts. Trial allocation is not a Stripe subscription and must be excluded from paid counts and MRR.

## Local SQL regression test

From the repository root, install PGlite into a disposable prefix (for example, `npm install --prefix /tmp/gymlog-trial-test @electric-sql/pglite@0.6.3`), then run `PGLITE_MODULE=/tmp/gymlog-trial-test/node_modules/@electric-sql/pglite/dist/index.js node scripts/test-individual-trial-postgres.mjs`. This runs the checked-in SQL against in-memory PostgreSQL with synthetic users, billing and storage. It does not contact Supabase, send email, call Stripe, or replace the staging acceptance test.

## Acceptance cases
- Existing verified free user receives one 30-day window at launch; prior trial usage does not consume new grant; repeat sign-in does not reset it.
- New verified user starts on confirmation; anonymous/unconfirmed accounts have no premium trial.
- Day 30 exact boundary expires both API and storage access, existing journal reads/downloads/deletes and free workout logging remain accessible.
- 10 one-time credits; 50/month paid unchanged. Multi-week credits charged according to existing reservation policy. Verify concurrent requests, refund handling, global/monthly spend cap, and deny on expiry.
- Confirm user cannot read another user's trial start, bypass storage ownership, set trial dates on profile, forge auth claims or reset trial through email changes. Verify all legacy access paths and paid owner test subscription.
- Preview build and staging auth/Stripe test flows must pass before production release; no live charges in tests.

## Lifecycle sequence (not yet wired)
Use a daily idempotent worker and server-derived trial window. Record unique (user, trial start, message type) send receipt, exclude paid, deleted, suppressed, unsubscribed and unverified recipients, observe existing email preferences and applicable consent requirements. No duplicate sends on retries. Separate essential account notices from optional promotional messages. Never claim individual workouts or progress unless measured. Draft content:
- Day 1: Welcome to 30 days of Pro — log your first workout or try the AI builder.
- Day 7: Build consistency — review training calendar and progress, or choose your first program if inactive.
- Day 14: Get more from Pro — highlight one unused eligible feature.
- Day 23: Your training progress — actual workout count or a generic prompt if unavailable.
- Day 27: Your Pro trial ends soon — USD $3.99/month, no automatic charge, free logging and existing data remain available.
- Day 30: Your trial ended — upgrade if desired or continue free.
- Day 45: Optional win-back message, only with appropriate consent; no unapproved discount.

## Reporting
Track verified registration, first workout, 7-day and 30-day retention, trial start/expiry, unique paid conversion, paid CAC and MRR. The owner Billing tab reports no-card grant starts and expirations for the selected Toronto date range, plus currently open grant windows. Grants can overlap with paid access and do not measure usage or paid conversion. Keep Stripe trials separate and report unavailable if grant reporting has not been deployed. Maintain a weekly cohort view with matured trial denominators; do not count complimentary access, free trials or owner/test subscriptions as revenue. Initial Search target: under USD $3 per verified user, USD $5/day average. Use confirmed signup as primary bidding event after campaign-scoped verification; signup submitted/login are diagnostic signals. No account-wide changes affecting unrelated campaigns.
