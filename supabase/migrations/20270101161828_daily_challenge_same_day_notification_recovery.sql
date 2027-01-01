-- Recover missed same-day notices for members enrolled before the original 09:00 cutoff.
-- New days still release at 05:00 in each member's chosen time zone.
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
