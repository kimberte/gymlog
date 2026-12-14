-- Pending production approval. Not applied to shared Supabase by preview.
-- Only server service role may access this table. User data is deleted via FK cascade.
begin;
create table if not exists public.gl_engagement_daily (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 stage text not null check(stage in ('active','workout_saved','workout_completed','program_imported','ai_opened')),
 first_seen_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 primary key(user_id,day,stage)
);
alter table public.gl_engagement_daily enable row level security;
revoke all on public.gl_engagement_daily from public,anon,authenticated;
grant select,insert on public.gl_engagement_daily to service_role;
create index if not exists gl_engagement_daily_day_stage_idx on public.gl_engagement_daily(day,stage);
commit;
-- Release requires GYMLOG_ENGAGEMENT_TRACKING_ENABLED=true and
-- GYMLOG_ENGAGEMENT_TRACKING_START=YYYY-MM-DD (actual Toronto launch date).
-- Confirm privacy disclosure, test on isolated database, verify RLS and retention.
