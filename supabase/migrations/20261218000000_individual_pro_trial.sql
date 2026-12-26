-- Requires existing Gym Log billing/AI tables and journal policies. Verify all prerequisites before applying.
-- Activate immediately before coordinated production release; the first insert is the immutable promotional start.
BEGIN;
CREATE TABLE IF NOT EXISTS gym_log_media_private.individual_trial_campaign (
  singleton boolean PRIMARY KEY CHECK (singleton),
  starts_at timestamptz NOT NULL
);
REVOKE ALL ON gym_log_media_private.individual_trial_campaign FROM PUBLIC, anon, authenticated;
INSERT INTO gym_log_media_private.individual_trial_campaign(singleton,starts_at) VALUES(true,now()) ON CONFLICT(singleton) DO NOTHING;
-- Persist the first grant: re-confirming or changing email cannot reset it.
CREATE TABLE IF NOT EXISTS gym_log_media_private.individual_trial_grants (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL
);
REVOKE ALL ON gym_log_media_private.individual_trial_grants FROM PUBLIC, anon, authenticated;


CREATE OR REPLACE FUNCTION gym_log_media_private.issue_individual_trial_grant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $fn$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND NEW.email_confirmed_at<=now()
     AND NOT coalesce(NEW.is_anonymous,false) THEN
    INSERT INTO gym_log_media_private.individual_trial_grants(user_id,started_at)
    SELECT NEW.id,greatest(NEW.email_confirmed_at,c.starts_at)
    FROM gym_log_media_private.individual_trial_campaign c WHERE c.singleton
    ON CONFLICT(user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION gym_log_media_private.issue_individual_trial_grant() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS gym_log_issue_individual_trial_grant ON auth.users;
CREATE TRIGGER gym_log_issue_individual_trial_grant
AFTER INSERT OR UPDATE OF email_confirmed_at,is_anonymous ON auth.users
FOR EACH ROW EXECUTE FUNCTION gym_log_media_private.issue_individual_trial_grant();

-- Install the trigger before backfilling so confirmations cannot fall between the two steps.
INSERT INTO gym_log_media_private.individual_trial_grants(user_id,started_at)
SELECT u.id,greatest(u.email_confirmed_at,c.starts_at)
FROM auth.users u CROSS JOIN gym_log_media_private.individual_trial_campaign c
WHERE c.singleton AND u.email_confirmed_at IS NOT NULL
  AND u.email_confirmed_at<=now() AND NOT coalesce(u.is_anonymous,false)
ON CONFLICT(user_id) DO NOTHING;

CREATE OR REPLACE FUNCTION gym_log_media_private.individual_trial_start(p_user uuid)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
  SELECT g.started_at
  FROM gym_log_media_private.individual_trial_grants g JOIN auth.users u ON u.id=g.user_id
  WHERE g.user_id=p_user AND g.started_at<=now()
    AND u.email_confirmed_at IS NOT NULL AND u.email_confirmed_at<=now()
    AND NOT coalesce(u.is_anonymous,false)
$fn$;
REVOKE ALL ON FUNCTION gym_log_media_private.individual_trial_start(uuid) FROM PUBLIC,anon,authenticated;
-- The service-only AI reservation is SECURITY INVOKER and needs schema usage as well as EXECUTE.
GRANT USAGE ON SCHEMA gym_log_media_private TO service_role;
GRANT EXECUTE ON FUNCTION gym_log_media_private.individual_trial_start(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.gl_individual_trial_window()
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$ SELECT gym_log_media_private.individual_trial_start(auth.uid()) WHERE auth.uid() IS NOT NULL $fn$;
REVOKE ALL ON FUNCTION public.gl_individual_trial_window() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.gl_individual_trial_window() TO authenticated;
CREATE OR REPLACE FUNCTION public.gl_individual_trial_window_for_user(p_user uuid)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$ SELECT gym_log_media_private.individual_trial_start(p_user) $fn$;
REVOKE ALL ON FUNCTION public.gl_individual_trial_window_for_user(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gl_individual_trial_window_for_user(uuid) TO service_role;

-- Service-only aggregate; no grant identities are returned to the dashboard.
CREATE OR REPLACE FUNCTION public.gl_individual_trial_owner_counts(
  p_from timestamptz, p_until timestamptz, p_excluded uuid[]
)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $fn$
  SELECT jsonb_build_object(
    'started', count(*) FILTER (WHERE g.started_at >= p_from AND g.started_at < p_until),
    'expired', count(*) FILTER (WHERE g.started_at + interval '720 hours' >= p_from
      AND g.started_at + interval '720 hours' < p_until
      AND g.started_at + interval '720 hours' <= now()),
    'open', count(*) FILTER (WHERE g.started_at + interval '720 hours' > now())
  )
  FROM gym_log_media_private.individual_trial_grants g
  JOIN auth.users u ON u.id=g.user_id
  WHERE g.started_at <= now() AND u.email_confirmed_at IS NOT NULL
    AND u.email_confirmed_at <= now() AND NOT coalesce(u.is_anonymous,false)
    AND NOT (g.user_id = ANY(coalesce(p_excluded, ARRAY[]::uuid[])))
$fn$;
REVOKE ALL ON FUNCTION public.gl_individual_trial_owner_counts(timestamptz,timestamptz,uuid[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gl_individual_trial_owner_counts(timestamptz,timestamptz,uuid[]) TO service_role;

CREATE OR REPLACE FUNCTION public.gl_ai_reserve_individual_trial(p_user uuid, p_id uuid, p_weeks integer, p_confirmed_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare b public.gl_ai_budget%rowtype; expiry timestamptz; trial_start timestamptz; c integer; lim integer; used integer; reason text;
begin
 if p_user is null or p_id is null or p_weeks is null or p_weeks not between 1 and 12 then return jsonb_build_object('ok',false,'reason','invalid'); end if;
 c:=case when p_weeks=1 then 1 when p_weeks<=4 then 2 when p_weeks<=8 then 3 else 4 end;
 lim:=10;
 select * into b from public.gl_ai_budget where id=true for update;
 if not found then return jsonb_build_object('ok',false,'reason','disabled'); end if;
 trial_start:=gym_log_media_private.individual_trial_start(p_user);
 expiry:=trial_start+interval '720 hours';
 if trial_start is null or trial_start>now() or expiry<=now() then return jsonb_build_object('ok',false,'reason','not_entitled'); end if;
 select coalesce(sum(credits),0)::integer into used from public.gl_ai_requests
 where support_recredited_at is null and user_id=p_user and mode='individual' and credit_source='individual_trial' and created_at>=trial_start and status not in ('invalid','failed');
 reason:=case
 when exists(select 1 from public.gl_ai_access where user_id=p_user and blocked) then 'not_entitled'
 when not b.enabled then 'disabled'
 when exists(select 1 from public.gl_ai_requests where id=p_id) then 'duplicate'
 when b.reserved_cents+c*5>b.funded_cents then 'global_cap'
 when (select coalesce(sum(reserved_cents),0) from public.gl_ai_requests where created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')+c*5>coalesce((select monthly_cap_cents from public.gl_ai_owner_settings where id=true),0) then 'monthly_budget'
 when used+c>lim then 'monthly_cap'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '60 seconds') then 'rate_limit'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and status='reserved' and created_at>now()-interval '5 minutes') then 'in_flight'
 when (select count(*) from public.gl_ai_requests where user_id=p_user and credit_source='individual_trial' and created_at>now()-interval '24 hours')>=5 then 'daily_cap'
 else null end;
 if reason is not null then
 insert into public.gl_ai_denials(user_id,day,reason) values(p_user,(now() at time zone 'UTC')::date,reason)
 on conflict on constraint gl_ai_denials_pkey do update set count=public.gl_ai_denials.count+1;
 return jsonb_build_object('ok',false,'reason',reason,'remaining',greatest(0,lim-used));
 end if;
 update public.gl_ai_budget set reserved_cents=reserved_cents+c*5 where id=true;
 insert into public.gl_ai_requests(id,user_id,mode,credits,reserved_cents,credit_source,paid_subscription,paid_period_start,paid_invoice) values(p_id,p_user,'individual',c,c*5,'individual_trial',null,null,null);
 return jsonb_build_object('ok',true,'credits',c,'remaining',lim-used-c);
end $function$;

-- Preserve existing service-only access and AI budget/rate controls.
REVOKE ALL ON FUNCTION public.gl_ai_reserve_individual_trial(uuid,uuid,integer,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.gl_ai_reserve_individual_trial(uuid,uuid,integer,timestamptz) TO service_role;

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
  -- Independently verify identity: paid users must not depend on a trial grant.
  if not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null
      and u.email_confirmed_at<=now() and not coalesce(u.is_anonymous,false)) then return false; end if;
  confirmed:=gym_log_media_private.individual_trial_start(uid);
  if (confirmed is null or confirmed <= now()-interval '720 hours') and not exists (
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

COMMIT;
