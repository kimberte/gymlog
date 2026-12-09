CREATE OR REPLACE FUNCTION public.gl_submit_support(p_user uuid, p_id uuid, p_category text, p_message text, p_request uuid, p_mode text, p_diagnostics jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare req public.gl_ai_requests%rowtype; linked uuid; diag jsonb;
begin
 -- Caller is the service-only API; verified Auth user is obtained with auth.getUser before invoking.
 if p_user is null or p_id is null or p_category not in ('Issue','Feature suggestion','Trainer coaching','Billing','Other','AI Builder') or length(trim(coalesce(p_message,''))) not between 10 and 4000 or octet_length(coalesce(p_diagnostics,'{}')::text)>8000 then return jsonb_build_object('ok',false,'reason','invalid');end if;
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
end $function$
;
notify pgrst, 'reload schema';