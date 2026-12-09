-- Billing evidence retained only for account closure reconciliation.
alter table public.gl_account_closures add column if not exists last_failure text;
alter table public.gl_account_closures add column if not exists last_attempt_at timestamptz;
create table public.gl_account_closure_subscriptions (
 user_id uuid not null references public.gl_account_closures(user_id),
 subscription_id text not null,
 plan_kind text not null check(plan_kind in ('pro','pro_plus','trainer','trainer_ai')),
 status text not null,
 observed_at timestamptz not null default now(),
 primary key(user_id,subscription_id)
);
alter table public.gl_account_closure_subscriptions enable row level security;
revoke all on public.gl_account_closure_subscriptions from public,anon,authenticated;
grant select,insert,update on public.gl_account_closure_subscriptions to service_role;
