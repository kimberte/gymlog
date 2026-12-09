-- Increase monthly AI credits, preserve spending caps and all entitlement checks.
CREATE OR REPLACE FUNCTION public.gl_ai_reserve(p_user uuid, p_mode text, p_id uuid, p_weeks integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare b public.gl_ai_budget%rowtype; a public.gl_ai_access%rowtype; c integer; lim integer; used integer; reason text;
begin
 if p_mode is null or p_weeks is null or p_mode not in ('trainer','individual') or p_weeks not between 1 and 12 or p_id is null or p_user is null then return jsonb_build_object('ok',false,'reason','invalid'); end if;
 c:=case when p_weeks=1 then 1 when p_weeks<=4 then 2 when p_weeks<=8 then 3 else 4 end;
 lim:=case when p_mode='trainer' then 300 else 100 end;
 select * into b from public.gl_ai_budget where id=true for update;
 if not found then return jsonb_build_object('ok',false,'reason','disabled'); end if;
 select * into a from public.gl_ai_access where user_id=p_user for update;
 if not found then return jsonb_build_object('ok',false,'reason','not_entitled'); end if;
 select coalesce(sum(credits),0)::integer into used from public.gl_ai_requests
 where user_id=p_user and mode=p_mode and credit_source='owner_test' and created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
 lim:=lim+(select coalesce(sum(credits),0)::integer from public.gl_ai_credit_adjustments where user_id=p_user and mode=p_mode and created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC');
 reason:=case
 when a.blocked or (p_mode='trainer' and not a.trainer) or (p_mode='individual' and not a.individual) then 'not_entitled'
 when not b.enabled then 'disabled'
 when exists(select 1 from public.gl_ai_requests where id=p_id) then 'duplicate'
 when b.reserved_cents+c*5>b.funded_cents then 'global_cap'
 when (select coalesce(sum(reserved_cents),0) from public.gl_ai_requests where created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')+c*5>coalesce((select monthly_cap_cents from public.gl_ai_owner_settings where id=true),0) then 'monthly_budget'
 when used+c>lim then 'monthly_cap'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '60 seconds') then 'rate_limit'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and status='reserved' and created_at>now()-interval '5 minutes') then 'in_flight'
 when (select count(*) from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '24 hours') >= (case when p_user='47906155-d195-4cb5-bc98-aa890e607c2a'::uuid and a.admin and now() < '2026-12-16 00:00:00+00'::timestamptz then (case when p_mode='individual' then 30 else 25 end) else 10 end) then 'daily_cap'
 else null end;
 if reason is not null then
 insert into public.gl_ai_denials(user_id,day,reason) values(p_user,(now() at time zone 'UTC')::date,reason)
 on conflict on constraint gl_ai_denials_pkey do update set count=public.gl_ai_denials.count+1;
 return jsonb_build_object('ok',false,'reason',reason,'remaining',greatest(0,lim-used));
 end if;
 update public.gl_ai_budget set reserved_cents=reserved_cents+c*5 where id=true;
 insert into public.gl_ai_requests(id,user_id,mode,credits,reserved_cents) values(p_id,p_user,p_mode,c,c*5);
 return jsonb_build_object('ok',true,'credits',c,'remaining',lim-used-c);
end $function$;

CREATE OR REPLACE FUNCTION public.gl_ai_reserve_live_paid(p_user uuid, p_mode text, p_id uuid, p_weeks integer, p_subscription text, p_period_start timestamp with time zone, p_period_end timestamp with time zone, p_invoice text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare b public.gl_ai_budget%rowtype; c integer; lim integer; used integer; reason text;
begin
 if p_mode is null or p_weeks is null or p_mode not in ('trainer','individual') or p_weeks not between 1 and 12 or p_id is null or p_user is null or p_subscription is null or p_subscription !~ '^sub_' or p_invoice is null or p_invoice !~ '^in_' or p_period_start is null or p_period_end is null or p_period_start>now() or p_period_end<=now() or p_period_end>p_period_start+interval '32 days' then return jsonb_build_object('ok',false,'reason','invalid'); end if;
 c:=case when p_weeks=1 then 1 when p_weeks<=4 then 2 when p_weeks<=8 then 3 else 4 end;
 lim:=case when p_mode='trainer' then 300 else 100 end;
 select * into b from public.gl_ai_budget where id=true for update;
 if not found then return jsonb_build_object('ok',false,'reason','disabled'); end if;
 if not exists(select 1 from public.gl_ai_live_billing where user_id=p_user and mode=p_mode and customer_id is not null) then return jsonb_build_object('ok',false,'reason','not_entitled'); end if;
 select coalesce(sum(credits),0)::integer into used from public.gl_ai_requests
 where user_id=p_user and mode=p_mode and credit_source='live_paid' and paid_subscription=p_subscription and paid_period_start=p_period_start and status not in ('invalid','failed');
 reason:=case
 when exists(select 1 from public.gl_ai_access where user_id=p_user and blocked) then 'not_entitled'
 when not b.enabled then 'disabled'
 when exists(select 1 from public.gl_ai_requests where id=p_id) then 'duplicate'
 when b.reserved_cents+c*5>b.funded_cents then 'global_cap'
 when (select coalesce(sum(reserved_cents),0) from public.gl_ai_requests where created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')+c*5>coalesce((select monthly_cap_cents from public.gl_ai_owner_settings where id=true),0) then 'monthly_budget'
 when used+c>lim then 'monthly_cap'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '60 seconds') then 'rate_limit'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and status='reserved' and created_at>now()-interval '5 minutes') then 'in_flight'
 when (select count(*) from public.gl_ai_requests where user_id=p_user and credit_source='live_paid' and created_at>now()-interval '24 hours') >=30 or (p_mode='individual' and (select count(*) from public.gl_ai_requests where user_id=p_user and mode='individual' and credit_source='live_paid' and created_at>now()-interval '24 hours') >=10) then 'daily_cap'
 else null end;
 if reason is not null then
 insert into public.gl_ai_denials(user_id,day,reason) values(p_user,(now() at time zone 'UTC')::date,reason)
 on conflict on constraint gl_ai_denials_pkey do update set count=public.gl_ai_denials.count+1;
 return jsonb_build_object('ok',false,'reason',reason,'remaining',greatest(0,lim-used));
 end if;
 update public.gl_ai_budget set reserved_cents=reserved_cents+c*5 where id=true;
 insert into public.gl_ai_requests(id,user_id,mode,credits,reserved_cents,credit_source,paid_subscription,paid_period_start,paid_invoice) values(p_id,p_user,p_mode,c,c*5,'live_paid',p_subscription,p_period_start,p_invoice);
 return jsonb_build_object('ok',true,'credits',c,'remaining',lim-used-c);
end $function$;

CREATE OR REPLACE FUNCTION public.gl_ai_reserve_sandbox_paid(p_user uuid, p_mode text, p_id uuid, p_weeks integer, p_subscription text, p_period_start timestamp with time zone, p_period_end timestamp with time zone, p_invoice text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare b public.gl_ai_budget%rowtype; a public.gl_ai_access%rowtype; c integer; lim integer; used integer; reason text;
begin
 if p_mode is null or p_weeks is null or p_mode not in ('trainer','individual') or p_weeks not between 1 and 12 or p_id is null or p_user is null or p_subscription is null or p_subscription !~ '^sub_' or p_invoice is null or p_invoice !~ '^in_' or p_period_start is null or p_period_end is null or p_period_start>now() or p_period_end<=now() or p_period_end>p_period_start+interval '32 days' then return jsonb_build_object('ok',false,'reason','invalid'); end if;
 c:=case when p_weeks=1 then 1 when p_weeks<=4 then 2 when p_weeks<=8 then 3 else 4 end;
 lim:=case when p_mode='trainer' then 300 else 100 end;
 select * into b from public.gl_ai_budget where id=true for update;
 if not found then return jsonb_build_object('ok',false,'reason','disabled'); end if;
 select * into a from public.gl_ai_access where user_id=p_user for update;
 if not found then return jsonb_build_object('ok',false,'reason','not_entitled'); end if;
 select coalesce(sum(credits),0)::integer into used from public.gl_ai_requests
 where user_id=p_user and mode=p_mode and credit_source='sandbox_paid' and paid_subscription=p_subscription and paid_period_start=p_period_start and status not in ('invalid','failed');
 reason:=case
 when a.blocked or (p_mode='trainer' and not a.trainer) or (p_mode='individual' and not a.individual) then 'not_entitled'
 when not b.enabled then 'disabled'
 when exists(select 1 from public.gl_ai_requests where id=p_id) then 'duplicate'
 when b.reserved_cents+c*5>b.funded_cents then 'global_cap'
 when (select coalesce(sum(reserved_cents),0) from public.gl_ai_requests where created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')+c*5>coalesce((select monthly_cap_cents from public.gl_ai_owner_settings where id=true),0) then 'monthly_budget'
 when used+c>lim then 'monthly_cap'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '60 seconds') then 'rate_limit'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and status='reserved' and created_at>now()-interval '5 minutes') then 'in_flight'
 when (select count(*) from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '24 hours') >= (case when p_user='47906155-d195-4cb5-bc98-aa890e607c2a'::uuid and a.admin and now() < '2026-12-16 00:00:00+00'::timestamptz then (case when p_mode='individual' then 30 else 25 end) else 10 end) then 'daily_cap'
 else null end;
 if reason is not null then
 insert into public.gl_ai_denials(user_id,day,reason) values(p_user,(now() at time zone 'UTC')::date,reason)
 on conflict on constraint gl_ai_denials_pkey do update set count=public.gl_ai_denials.count+1;
 return jsonb_build_object('ok',false,'reason',reason,'remaining',greatest(0,lim-used));
 end if;
 update public.gl_ai_budget set reserved_cents=reserved_cents+c*5 where id=true;
 insert into public.gl_ai_requests(id,user_id,mode,credits,reserved_cents,credit_source,paid_subscription,paid_period_start,paid_invoice) values(p_id,p_user,p_mode,c,c*5,'sandbox_paid',p_subscription,p_period_start,p_invoice);
 return jsonb_build_object('ok',true,'credits',c,'remaining',lim-used-c);
end $function$;

