-- A separate opt-out and receipt per reminder/channel; leave original morning receipts intact.
alter table public.gl_challenge_profiles add column if not exists evening_reminder boolean not null default true;
alter table public.gl_challenge_notice drop constraint gl_challenge_notice_channel_check;
alter table public.gl_challenge_notice add constraint gl_challenge_notice_channel_check
 check (channel in ('email','push','reminder_email','reminder_push'));

-- After 17:00 the evening notice replaces missed drop notices for reminder-enabled members,
-- rather than sending two notifications together. Users who opt out keep morning recovery.
create or replace function public.gl_challenge_claim_notice(p_channel text,p_limit integer default 5)
returns table(user_id uuid,day date)
language sql set search_path to 'public','pg_temp'
as $function$
 with due as (
  select p.user_id,s.day from public.gl_challenge_profiles p
  join public.gl_challenge_schedule s on s.day=(now() at time zone p.timezone)::date and s.status='approved'
  left join public.gl_challenge_notice n on n.user_id=p.user_id and n.day=s.day and n.channel=p_channel
  where (now() at time zone p.timezone)::time>=time '05:00'
   and p.created_at < ((s.day + time '09:00') at time zone p.timezone)
   and ((now() at time zone p.timezone)::time < time '17:00' or not p.evening_reminder)
   and ((p_channel='email' and p.daily_email) or (p_channel='push' and p.daily_push))
   and (n.user_id is null or (n.state in ('processing','failed') and n.attempts<3 and n.lease<now()-interval '3 minutes'))
  order by s.day,p.user_id limit greatest(0,least(p_limit,10))
 )
 insert into public.gl_challenge_notice as n(user_id,day,channel)
 select due.user_id,due.day,p_channel from due
 on conflict on constraint gl_challenge_notice_pkey do update set state='processing',lease=now(),attempts=n.attempts+1
 where n.state in ('processing','failed') and n.attempts<3 and n.lease<now()-interval '3 minutes'
 returning n.user_id,n.day;
$function$;
revoke execute on function public.gl_challenge_claim_notice(text,integer) from public,anon,authenticated;
grant execute on function public.gl_challenge_claim_notice(text,integer) to service_role;


-- The worker is the only caller. A supplied instant allows rollback-only timezone testing.
create or replace function public.gl_challenge_claim_reminder(p_channel text,p_limit integer default 5,p_at timestamptz default now())
returns table(user_id uuid,day date)
language sql volatile security invoker set search_path to 'public','pg_temp'
as $function$
 with due as (
  select p.user_id,s.day from public.gl_challenge_profiles p
  join public.gl_challenge_schedule s on s.day=(p_at at time zone p.timezone)::date and s.status='approved'
  left join public.gl_challenge_days d on d.user_id=p.user_id and d.day=s.day
  left join public.gl_challenge_notice n on n.user_id=p.user_id and n.day=s.day and n.channel='reminder_'||p_channel
  where (p_at at time zone p.timezone)::time>=time '17:00'
   and (p_at at time zone p.timezone)::time<time '21:00'
   and p.created_at < ((s.day + time '17:00') at time zone p.timezone)
   and p.evening_reminder and coalesce(d.completed_count,0)<5
   and ((p_channel='email' and p.daily_email) or (p_channel='push' and p.daily_push))
   -- Give a member at least an hour after a delayed morning notice.
   and not exists (select 1 from public.gl_challenge_notice m
    where m.user_id=p.user_id and m.day=s.day and m.channel=p_channel
     and m.state in ('processing','sent') and m.lease>p_at-interval '1 hour')
   and (n.user_id is null or (n.state in ('processing','failed') and n.attempts<3 and n.lease<p_at-interval '3 minutes'))
  order by s.day,p.user_id limit greatest(0,least(p_limit,10))
 )
 insert into public.gl_challenge_notice as n(user_id,day,channel,lease)
 select due.user_id,due.day,'reminder_'||p_channel,p_at from due
 on conflict on constraint gl_challenge_notice_pkey do update set state='processing',lease=p_at,attempts=n.attempts+1
 where n.state in ('processing','failed') and n.attempts<3 and n.lease<p_at-interval '3 minutes'
 returning n.user_id,n.day;
$function$;
revoke execute on function public.gl_challenge_claim_reminder(text,integer,timestamptz) from public,anon,authenticated;
grant execute on function public.gl_challenge_claim_reminder(text,integer,timestamptz) to service_role;
