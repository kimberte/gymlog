-- Additive, server-only Challenge schema. Apply before enabling the feature.
begin;
create table public.gl_challenge_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 level text not null check(level in ('beginner','intermediate','advanced','expert')),
 equipment text[] not null default '{}', limits text[] not null default '{}', excluded text[] not null default '{}',
 timezone text not null, alias text unique check(alias is null or alias ~ '^[a-z0-9_]{3,24}$'),
 public_rank boolean not null default false check(not public_rank or alias is not null),
 daily_email boolean not null default true, daily_push boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.gl_challenge_schedule (
 day date primary key, title text not null check(length(title) between 1 and 80),
 families text[] not null check(cardinality(families)=5),
 status text not null default 'draft' check(status in ('draft','approved')),
 revision integer not null default 0, approved_at timestamptz,
 updated_at timestamptz not null default now(),
 check((status='approved')=(approved_at is not null))
);
create table public.gl_challenge_days (
 user_id uuid not null references public.gl_challenge_profiles(user_id) on delete cascade,
 day date not null references public.gl_challenge_schedule(day), title text not null,
 tasks jsonb not null check(jsonb_typeof(tasks)='array' and jsonb_array_length(tasks)=5),
 mask integer not null default 0 check(mask between 0 and 31),
 completed_count integer generated always as (bit_count(mask::bit(5))::integer) stored,
 revision integer not null default 0, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 primary key(user_id,day)
);
create index gl_challenge_days_day_idx on public.gl_challenge_days(day);
create table public.gl_challenge_notice (
 user_id uuid not null references public.gl_challenge_profiles(user_id) on delete cascade,
 day date not null references public.gl_challenge_schedule(day), channel text not null check(channel in ('email','push')),
 state text not null default 'processing' check(state in ('processing','sent','failed','skipped')),
 lease timestamptz not null default now(), attempts integer not null default 1,
 primary key(user_id,day,channel)
);
create index gl_challenge_notice_day_idx on public.gl_challenge_notice(day);
-- No direct access from the browser, including future days and other profiles.
alter table public.gl_challenge_profiles enable row level security;
alter table public.gl_challenge_schedule enable row level security;
alter table public.gl_challenge_days enable row level security;
alter table public.gl_challenge_notice enable row level security;
revoke all on table public.gl_challenge_profiles,public.gl_challenge_schedule,public.gl_challenge_days,public.gl_challenge_notice from public,anon,authenticated;
grant select,insert,update,delete on table public.gl_challenge_profiles,public.gl_challenge_schedule,public.gl_challenge_days,public.gl_challenge_notice to service_role;

create function public.gl_challenge_mutate(p_user uuid,p_day date,p_slot integer,p_revision integer,p_done boolean,p_swap jsonb default null)
returns setof public.gl_challenge_days language plpgsql security invoker set search_path=public,pg_temp as $$
declare local_now timestamp; r public.gl_challenge_days; begin
 select now() at time zone timezone into local_now from public.gl_challenge_profiles where user_id=p_user;
 if local_now is null or local_now::date<>p_day or local_now::time<time '05:00' or p_slot not between 0 and 4 then return; end if;
 select * into r from public.gl_challenge_days where user_id=p_user and day=p_day for update;
 if not found or r.revision<>p_revision then return; end if;
 if (clock_timestamp() at time zone (select timezone from public.gl_challenge_profiles where user_id=p_user))::date<>p_day then return; end if;
 if p_swap is not null then
  if (r.mask & (1<<p_slot))<>0 or jsonb_typeof(p_swap)<>'object' then return; end if;
  return query update public.gl_challenge_days set tasks=jsonb_set(tasks,array[p_slot::text],p_swap,false),revision=revision+1,updated_at=now() where user_id=p_user and day=p_day returning *;
 else
  if p_done is null then return; end if;
  return query update public.gl_challenge_days set mask=case when p_done then mask | (1<<p_slot) else mask & ~(1<<p_slot) end,revision=revision+1,updated_at=now() where user_id=p_user and day=p_day returning *;
 end if;
end $$;
create function public.gl_challenge_stats(p_user uuid,p_today date) returns jsonb language sql stable security invoker set search_path=public,pg_temp as $$
 with rows as (select day,completed_count from public.gl_challenge_days where user_id=p_user and day<=p_today),
 runs as (select day,day-row_number() over(order by day)::integer grp from rows where completed_count=5),
 streaks as (select count(*)::integer n,max(day) last_day from runs group by grp),
 totals as (select coalesce(sum(completed_count),0)::integer activities,count(*) filter(where completed_count=5)::integer full_days,count(*) filter(where completed_count>0)::integer active_days from rows)
 select jsonb_build_object('activities',activities,'xp',activities*20,'fullDays',full_days,'activeDays',active_days,'currentStreak',coalesce((select n from streaks where last_day>=p_today-1),0),'bestStreak',coalesce((select max(n) from streaks),0),'perfectWeeks',(select count(*) from (select date_trunc('week',day) from rows where completed_count=5 group by date_trunc('week',day) having count(*)=7) w)) from totals;
$$;
create function public.gl_challenge_leaderboard(p_period text) returns table(alias text,xp bigint,full_days bigint,best_streak bigint,rank bigint) language sql stable security invoker set search_path=public,pg_temp as $$
 with eligible as (select p.alias,d.user_id,d.day,d.completed_count,p.timezone from public.gl_challenge_profiles p join public.gl_challenge_days d on p.user_id=d.user_id where p.public_rank and p.alias is not null and d.completed_count>0),
 scores as (select e.alias,sum(e.completed_count)*20 xp,count(*) filter(where e.completed_count=5) full_days from eligible e where p_period in ('all','streak') or (p_period='week' and e.day>=date_trunc('week',now() at time zone e.timezone)::date) or (p_period='month' and e.day>=date_trunc('month',now() at time zone e.timezone)::date) group by e.alias),
 runs as (select e.alias,e.day,e.day-row_number() over(partition by e.alias order by e.day)::integer grp from eligible e where e.completed_count=5),
 streaks as (select runs.alias,count(*) n from runs group by runs.alias,grp),
 best as (select streaks.alias,max(n) best_streak from streaks group by streaks.alias),
 scored as (select scores.*,coalesce(best.best_streak,0) best_streak from scores left join best on best.alias=scores.alias),
 ranked as (select *,dense_rank() over(order by case when p_period='streak' then best_streak else xp end desc,full_days desc) rank from scored where p_period<>'streak' or best_streak>0)
 select alias,xp,full_days,best_streak,rank from ranked order by rank,alias limit 50;
$$;
create function public.gl_challenge_metrics(p_from date,p_to date) returns table(day date,participants bigint,full_days bigint,activities bigint) language sql stable security invoker set search_path=public,pg_temp as $$
 select d.day,count(*) filter(where d.completed_count>0),count(*) filter(where d.completed_count=5),coalesce(sum(d.completed_count),0) from public.gl_challenge_days d where d.day between p_from and p_to group by d.day order by d.day desc;
$$;
create function public.gl_challenge_claim_notice(p_channel text,p_limit integer default 5) returns table(user_id uuid,day date) language sql volatile security invoker set search_path=public,pg_temp as $$
 with due as (select p.user_id,s.day from public.gl_challenge_profiles p join public.gl_challenge_schedule s on s.day=(now() at time zone p.timezone)::date and s.status='approved'
 left join public.gl_challenge_notice n on n.user_id=p.user_id and n.day=s.day and n.channel=p_channel
 where (now() at time zone p.timezone)::time>=time '05:00' and (now() at time zone p.timezone)::time<time '09:00'
 and ((p_channel='email' and p.daily_email) or (p_channel='push' and p.daily_push))
 and (n.user_id is null or (n.state in ('processing','failed') and n.attempts<3 and n.lease<now()-interval '3 minutes'))
 order by s.day,p.user_id limit greatest(0,least(p_limit,10)))
 insert into public.gl_challenge_notice as n(user_id,day,channel) select due.user_id,due.day,p_channel from due
 on conflict on constraint gl_challenge_notice_pkey do update set state='processing',lease=now(),attempts=n.attempts+1 where n.state in ('processing','failed') and n.attempts<3 and n.lease<now()-interval '3 minutes'
 returning n.user_id,n.day;
$$;
revoke all on function public.gl_challenge_mutate(uuid,date,integer,integer,boolean,jsonb),public.gl_challenge_stats(uuid,date),public.gl_challenge_leaderboard(text),public.gl_challenge_metrics(date,date),public.gl_challenge_claim_notice(text,integer) from public,anon,authenticated;
grant execute on function public.gl_challenge_mutate(uuid,date,integer,integer,boolean,jsonb),public.gl_challenge_stats(uuid,date),public.gl_challenge_leaderboard(text),public.gl_challenge_metrics(date,date),public.gl_challenge_claim_notice(text,integer) to service_role;
commit;
