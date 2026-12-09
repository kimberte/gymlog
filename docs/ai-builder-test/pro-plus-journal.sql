-- Existing journal ownership, file-type and quota checks remain unchanged.
create table public.gl_ai_pro_plus_journal_grants (
 user_id uuid primary key references auth.users(id) on delete cascade,
 observed_at timestamptz not null,
 valid_until timestamptz not null,
 check(valid_until<=observed_at+interval '2 minutes')
);
alter table public.gl_ai_pro_plus_journal_grants enable row level security;
revoke all on public.gl_ai_pro_plus_journal_grants from public,anon,authenticated;
grant select,insert,update on public.gl_ai_pro_plus_journal_grants to service_role;
create function public.gl_ai_refresh_journal_grant(p_user uuid,p_observed timestamptz,p_paid_until timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare until_at timestamptz;
begin
 if p_user is null or p_observed is null or p_observed>now()+interval '5 seconds' or p_observed<now()-interval '2 minutes' then return false; end if;
 if p_paid_until is null or p_paid_until<=now() then
  update public.gl_ai_pro_plus_journal_grants set observed_at=p_observed,valid_until=p_observed where user_id=p_user and observed_at<=p_observed;
  return false;
 end if;
 if not exists(select 1 from public.gl_ai_live_billing where user_id=p_user and mode='individual' and customer_id is not null) then return false; end if;
 until_at:=least(p_paid_until,p_observed+interval '2 minutes');
 if until_at<=now() then return false; end if;
 insert into public.gl_ai_pro_plus_journal_grants(user_id,observed_at,valid_until) values(p_user,p_observed,until_at)
 on conflict(user_id) do update set observed_at=excluded.observed_at,valid_until=excluded.valid_until
 where public.gl_ai_pro_plus_journal_grants.observed_at<=excluded.observed_at;
 return exists(select 1 from public.gl_ai_pro_plus_journal_grants where user_id=p_user and valid_until>now());
end $$;
revoke all on function public.gl_ai_refresh_journal_grant(uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.gl_ai_refresh_journal_grant(uuid,timestamptz,timestamptz) to service_role;
CREATE OR REPLACE FUNCTION gym_log_media_private.can_add_journal_file(p_bucket text, p_name text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  uid uuid := auth.uid();
  limit_count integer;
  used_count bigint;
  confirmed timestamptz;
begin
  if uid is null or p_bucket not in ('fitness-journal-photos','fitness-journal-videos') or pg_catalog.split_part(p_name,'/',1) <> uid::text then return false; end if;
  if p_bucket='fitness-journal-photos' then
    limit_count:=500;
    if p_name !~ ('^'||uid::text||'/[0-9]{4}-[0-9]{2}-[0-9]{2}_(progress|physique|training)_[0-9a-f-]{36}\.webp$') then return false; end if;
  else
    limit_count:=20;
    if p_name !~ ('^'||uid::text||'/[0-9]{4}-[0-9]{2}-[0-9]{2}_(progress|physique|training)_[0-9a-f-]{36}\.(mp4|mov)$') then return false; end if;
  end if;
  select u.email_confirmed_at into confirmed from auth.users u where u.id=uid;
  if confirmed is null then return false; end if;
  if confirmed <= now()-interval '7 days' and not exists (
    select 1 from public.subscriptions s where s.user_id=uid and
    ((s.status='active' and (s.current_period_end is null or s.current_period_end>now())) or
     (s.status='trialing' and s.trial_end>now()))
  ) and not exists (
    select 1 from public.gl_ai_pro_plus_journal_grants g
    join public.gl_ai_live_billing b on b.user_id=g.user_id and b.mode='individual' and b.customer_id is not null
    where g.user_id=uid and g.valid_until>now()
  ) then return false; end if;
  -- Serialize quota decisions for this account/bucket. Count is bounded by bucket
  -- file size: 500*2MB + 20*50MB = 2GB at full capacity.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gym-log-journal:'||uid::text||':'||p_bucket,0));
  select count(*) into used_count from storage.objects o where o.bucket_id=p_bucket and pg_catalog.split_part(o.name,'/',1)=uid::text;
  return used_count<limit_count;
end;
$function$;
