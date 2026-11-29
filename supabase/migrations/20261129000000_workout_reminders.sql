-- Separate reminder metadata from personal workout backups.
create table if not exists public.workout_reminder_calendars (
 user_id uuid primary key references auth.users(id) on delete cascade,
 device_id uuid not null,
 client_version bigint not null,
 items jsonb not null default '[]'::jsonb check (jsonb_typeof(items)='array' and jsonb_array_length(items)<=1000),
 updated_at timestamptz not null default now()
);
create table if not exists public.workout_reminder_receipts (
 user_id uuid not null references auth.users(id) on delete cascade,
 workout_key text not null,
 starts_at timestamptz not null,
 due_at timestamptz not null,
 claimed_at timestamptz not null default now(),
 primary key(user_id,workout_key,starts_at,due_at)
);
alter table public.workout_reminder_calendars enable row level security;
alter table public.workout_reminder_receipts enable row level security;
revoke all on public.workout_reminder_calendars,public.workout_reminder_receipts from public,anon,authenticated;
grant select,insert,update,delete on public.workout_reminder_calendars,public.workout_reminder_receipts to service_role;
create or replace function public.claim_due_workout_reminders(p_limit integer default 5)
returns table(user_id uuid,workout_key text,item jsonb)
language sql security invoker set search_path='' as $$
 with due as (
  select c.user_id, i.value as item,(i.value->>'startsAt')::timestamptz as starts_at,(i.value->>'dueAt')::timestamptz as due_at
  from public.workout_reminder_calendars c cross join lateral jsonb_array_elements(c.items) i
  where (i.value->>'dueAt')::timestamptz between now()-interval '5 minutes' and now()
   and not exists(select 1 from public.workout_reminder_receipts r where r.user_id=c.user_id and r.workout_key=i.value->>'key' and r.starts_at=(i.value->>'startsAt')::timestamptz and r.due_at=(i.value->>'dueAt')::timestamptz)
  order by (i.value->>'dueAt')::timestamptz limit greatest(1,least(p_limit,20))
 ), inserted as (
  insert into public.workout_reminder_receipts(user_id,workout_key,starts_at,due_at)
  select d.user_id,d.item->>'key',d.starts_at,d.due_at from due d
  on conflict do nothing returning workout_reminder_receipts.user_id,workout_reminder_receipts.workout_key,workout_reminder_receipts.starts_at,workout_reminder_receipts.due_at
 )
 select d.user_id,d.item->>'key',d.item from due d join inserted r on r.user_id=d.user_id and r.workout_key=d.item->>'key' and r.starts_at=d.starts_at and r.due_at=d.due_at;
$$;
revoke all on function public.claim_due_workout_reminders(integer) from public,anon,authenticated;
grant execute on function public.claim_due_workout_reminders(integer) to service_role;
