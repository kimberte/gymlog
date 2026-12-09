alter table public.gl_ai_owner_settings drop constraint gl_ai_owner_settings_monthly_cap_cents_check;
alter table public.gl_ai_owner_settings add constraint gl_ai_owner_settings_monthly_cap_cents_check check (monthly_cap_cents between 0 and 10000);
CREATE OR REPLACE FUNCTION public.gl_ai_owner_controls(p_actor uuid, p_action text, p_amount integer, p_mode text, p_reason text, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if p_actor is distinct from '47906155-d195-4cb5-bc98-aa890e607c2a'::uuid or not exists(select 1 from public.gl_ai_access where user_id=p_actor and admin and not blocked) then return jsonb_build_object('ok',false); end if;
 perform 1 from public.gl_ai_budget where id=true for update;
 if p_action='monthly_cap' and p_amount between 0 and 10000 then
 update public.gl_ai_owner_settings set monthly_cap_cents=p_amount,updated_at=now() where id=true;
 insert into public.gl_ai_admin_events(user_id,action,amount_cents) values(p_actor,'monthly_cap',p_amount);
 elsif p_action='grant' and p_amount between 1 and 100 and p_mode in ('trainer','individual') and length(trim(p_reason)) between 3 and 240 and p_request is not null then
 -- Private preview grants apply ONLY to the authorized test owner; no other customer entitlements change.
 if (select coalesce(sum(credits),0) from public.gl_ai_credit_adjustments where user_id=p_actor and mode=p_mode and created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC')+p_amount>100 then return jsonb_build_object('ok',false,'reason','test_grant_cap'); end if;
 insert into public.gl_ai_credit_adjustments(id,user_id,mode,credits,reason,actor) values(p_request,p_actor,p_mode,p_amount,trim(p_reason),p_actor) on conflict(id) do nothing;
 else return jsonb_build_object('ok',false); end if;
 return jsonb_build_object('ok',true);
end $function$
;
do $budget$ declare actor uuid; result jsonb; begin
select user_id into strict actor from public.gl_ai_access where admin and not blocked;
update public.gl_ai_budget set funded_cents=10000 where id and funded_cents=500;
if not found then raise exception 'Unexpected existing funding';end if;
result:=public.gl_ai_owner_controls(actor,'monthly_cap',10000,null,null,null);
if result->>'ok'<>'true' then raise exception 'Monthly budget update failed';end if;
end $budget$;