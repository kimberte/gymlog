-- Owner-only support tickets, user-reviewed diagnostics, and idempotent request-linked credit restoration.
create table public.gl_support_tickets (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in ('Issue','Feature suggestion','Trainer coaching','Billing','Other','AI Builder')),
 message text not null check(length(trim(message)) between 10 and 4000),
 request_id uuid,
 mode text check(mode in ('individual','trainer')),
 diagnostics jsonb not null default '{}'::jsonb check(octet_length(diagnostics::text)<=12000),
 status text not null default 'open' check(status in ('open','in_review','resolved')),
 reply text check(length(reply)<=10000),
 replacement jsonb check(octet_length(replacement::text)<=65000),
 reply_email_status text not null default 'none' check(reply_email_status in ('none','sending','sent','failed')),
 reply_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index gl_support_tickets_user_created on public.gl_support_tickets(user_id,created_at desc);
create index gl_support_tickets_created on public.gl_support_tickets(created_at desc);
alter table public.gl_support_tickets enable row level security;
revoke all on public.gl_support_tickets from public,anon,authenticated;
grant all on public.gl_support_tickets to service_role;
alter table public.gl_ai_requests add column support_recredited_at timestamptz,add column support_recredited_ticket uuid,add column support_recredited_by uuid;
alter table public.gl_ai_requests add constraint gl_ai_support_restore_check check ((support_recredited_at is null and support_recredited_ticket is null and support_recredited_by is null) or (support_recredited_at is not null and support_recredited_ticket is not null and support_recredited_by is not null and (status in ('succeeded','unknown') or (credit_source='owner_test' and status in ('invalid','failed')))));
create function public.gl_submit_support(p_user uuid,p_id uuid,p_category text,p_message text,p_request uuid,p_mode text,p_diagnostics jsonb) returns jsonb language plpgsql set search_path='' as $f$
declare address text; req public.gl_ai_requests%rowtype; linked uuid; diag jsonb;
begin
 select email into address from auth.users where id=p_user and email_confirmed_at is not null;
 if address is null or p_id is null or p_category not in ('Issue','Feature suggestion','Trainer coaching','Billing','Other','AI Builder') or length(trim(coalesce(p_message,''))) not between 10 and 4000 or octet_length(coalesce(p_diagnostics,'{}')::text)>8000 then return jsonb_build_object('ok',false,'reason','invalid');end if;
 if exists(select 1 from public.gl_account_closures where user_id=p_user) then return jsonb_build_object('ok',false,'reason','closed');end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user::text,527));
 if exists(select 1 from public.gl_support_tickets where id=p_id and user_id=p_user) then return jsonb_build_object('ok',true,'id',p_id);end if;
 if (select count(*) from public.gl_support_tickets where user_id=p_user and created_at>now()-interval '1 hour')>=3 then return jsonb_build_object('ok',false,'reason','rate_limit');end if;
 diag:=coalesce(p_diagnostics,'{}');
 if p_category='AI Builder' and p_request is not null then
 select * into req from public.gl_ai_requests where id=p_request and user_id=p_user and mode=p_mode;
 if found then linked:=req.id;diag:=diag||jsonb_build_object('ledger',jsonb_build_object('request_id',req.id,'mode',req.mode,'created_at',req.created_at,'finished_at',req.finished_at,'status',req.status,'credits',req.credits,'credit_source',req.credit_source,'estimated_microusd',req.estimated_microusd,'input_tokens',req.input_tokens,'output_tokens',req.output_tokens));end if;
 end if;
 insert into public.gl_support_tickets(id,user_id,category,message,request_id,mode,diagnostics) values(p_id,p_user,p_category,trim(p_message),linked,case when p_category='AI Builder' then p_mode else null end,diag);
 insert into public.gym_log_owner_alerts(event_key,kind,subject,body) values('feedback:'||p_user::text||':'||p_id::text,'feedback','Gym Log support: '||p_category,'New support ticket '||p_id::text||E'\nReview in the private owner dashboard: https://www.gymlogapp.com/owner');
 return jsonb_build_object('ok',true,'id',p_id);
end $f$;
revoke all on function public.gl_submit_support(uuid,uuid,text,text,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.gl_submit_support(uuid,uuid,text,text,uuid,text,jsonb) to service_role;
create function public.gl_restore_support_credit(p_actor uuid,p_ticket uuid) returns jsonb language plpgsql set search_path='' as $f$
declare t public.gl_support_tickets%rowtype; r public.gl_ai_requests%rowtype;
begin
 if p_actor is distinct from '47906155-d195-4cb5-bc98-aa890e607c2a'::uuid or not exists(select 1 from public.gl_ai_access where user_id=p_actor and admin and not blocked) then return jsonb_build_object('ok',false,'reason','forbidden');end if;
 perform 1 from public.gl_ai_budget where id for update;
 select * into t from public.gl_support_tickets where id=p_ticket for update;
 if not found or t.request_id is null then return jsonb_build_object('ok',false,'reason','no_linked_request');end if;
 select * into r from public.gl_ai_requests where id=t.request_id and user_id=t.user_id and mode=t.mode for update;
 if not found or r.credit_source not in ('live_paid','owner_test') or not (r.status in ('succeeded','unknown') or (r.credit_source='owner_test' and r.status in ('invalid','failed'))) then return jsonb_build_object('ok',false,'reason','not_charged_or_unfinished');end if;
 if r.support_recredited_at is not null then return jsonb_build_object('ok',true,'already',true,'credits',r.credits);end if;
 update public.gl_ai_requests set support_recredited_at=now(),support_recredited_ticket=t.id,support_recredited_by=p_actor where id=r.id;
 return jsonb_build_object('ok',true,'credits',r.credits);
end $f$;
revoke all on function public.gl_restore_support_credit(uuid,uuid) from public,anon,authenticated;
grant execute on function public.gl_restore_support_credit(uuid,uuid) to service_role;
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
 where support_recredited_at is null and user_id=p_user and mode=p_mode and credit_source='owner_test' and created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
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
 where support_recredited_at is null and user_id=p_user and mode=p_mode and credit_source='live_paid' and paid_subscription=p_subscription and paid_period_start=p_period_start and status not in ('invalid','failed');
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
