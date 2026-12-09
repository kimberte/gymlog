# AI billing release checklist

## State
- Sandbox checkout, both subscriptions, portal and scheduled cancellation verified with Stripe.
- Preview paid credits require a fresh Stripe subscription and matching paid invoice for the current billing period. Owner test credits are separate; the global spend reservation is retained even when invalid paid output restores customer credits.
- New webhook is observational only. It records current Stripe state using a mapped customer, does not grant entitlements, and is disabled until the environment-specific secret is set. Event insertion and snapshot update are atomic. Legacy Pro and trainer handlers ignore AI metadata in the preview branch.
- Live customer mapping is separate and currently empty. No live Checkout, public AI access or production entitlement activation is implemented by this change.

## Stripe setup
- Existing live Tax Settings are active; Canada standard registration is active. Stripe Tax collects only where configured registrations apply. No registration or account-wide tax changes made.
- Proposed product codes, pending owner confirmation: Individual web SaaS personal use txcd_10103000; Trainer web SaaS business use txcd_10103001 (same as existing trainer plans).
- Monthly USD prices 599 and 999 cents, exclusive tax, automatic tax enabled in future live Checkout. Use dedicated customers and exact price IDs. Do not expose checkout before legacy webhook guards are deployed and verified.

## Webhook configuration
Path: /api/ai-billing/webhook
Sandbox only on preview/ai-builder-v1: GYMLOG_AI_SANDBOX_WEBHOOK_SECRET (whsec_...). Requires existing preview sandbox Stripe key and test enable flag. Confirm webhook destination is reachable by Stripe without interactive deployment authentication; do not publish bypass secrets.
Production only: GYMLOG_AI_LIVE_WEBHOOK_SECRET (whsec_...), GYMLOG_AI_LIVE_WEBHOOK_ENABLED=true, GYMLOG_AI_LIVE_INDIVIDUAL_PRICE_ID, GYMLOG_AI_LIVE_TRAINER_PRICE_ID. Reuses existing server-only STRIPE_SECRET_KEY. Never set sandbox key or secret for production. Leave live webhook flag unset until deployment and endpoint configuration are verified.
Events: checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, customer.subscription.paused, customer.subscription.resumed, invoice.paid, invoice.payment_failed, invoice.payment_action_required, invoice.finalization_failed.
Do not modify or remove legacy endpoints. Test webhook signatures, wrong mode, duplicate delivery, delayed delivery, and retry on transient failure. The webhook does not replace a fresh paid invoice check.

## Before exposing live checkout or AI
- Implement live checkout/portal with stable operation idempotency and exact price and customer metadata checks; verify separate customer mapping and legacy event guards.
- Implement live consumer Pro+ benefit checks and trainer membership eligibility, fresh current paid invoice and refund/dispute/risk handling, live-only credit reservations, and owner controlled spending and release flags. Never mix sandbox and paid live credits.
- Verify real tax calculation, signed delivery and end-to-end renewal/payment failure, cancellation, concurrent credit/spend enforcement and paid preview generation. Keep legacy trainer and Pro subscriptions unchanged.
- Verify owner dashboard authorization in production and ensure public marketing reflects actual availability. Publish only after tests pass.
