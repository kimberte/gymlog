-- Durable account closure marker. Retain only a UUID and timestamps to stop late billing events.
create table public.gl_account_closures (
 user_id uuid primary key,
 requested_at timestamptz not null default now(),
 billing_stopped_at timestamptz,
 deleted_at timestamptz
);
alter table public.gl_account_closures enable row level security;
revoke all on public.gl_account_closures from public,anon,authenticated;
grant select,insert,update on public.gl_account_closures to service_role;
