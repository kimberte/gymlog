-- Isolated AI billing reconciliation. Does not grant access or modify legacy subscriptions.
create table public.gl_ai_live_billing (
 user_id uuid not null references auth.users(id) on delete cascade,
 mode text not null check (mode in ('individual','trainer')),
 customer_id text unique,
 primary key(user_id,mode)
);
create table public.gl_ai_billing_state (
 environment text not null check(environment in ('sandbox','live')),
 user_id uuid not null references auth.users(id) on delete cascade,
 mode text not null check(mode in ('individual','trainer')),
 customer_id text not null,
 subscription_id text not null,
 status text not null,
 period_start timestamptz,
 period_end timestamptz,
 cancel_at timestamptz,
 cancel_at_period_end boolean not null,
 invoice_id text,
 invoice_status text,
 observed_at timestamptz not null,
 primary key(environment,user_id,mode)
);
create table public.gl_ai_billing_events (
 environment text not null check(environment in ('sandbox','live')),
 event_id text not null,
 event_type text not null,
 processed_at timestamptz not null default now(),
 primary key(environment,event_id)
);
alter table public.gl_ai_live_billing enable row level security;
alter table public.gl_ai_billing_state enable row level security;
alter table public.gl_ai_billing_events enable row level security;
revoke all on public.gl_ai_live_billing,public.gl_ai_billing_state,public.gl_ai_billing_events from public,anon,authenticated;
grant select,insert,update on public.gl_ai_live_billing,public.gl_ai_billing_state,public.gl_ai_billing_events to service_role;

create function public.gl_ai_record_billing_event(
 p_environment text,p_event text,p_type text,p_user uuid,p_mode text,p_customer text,p_subscription text,p_status text,p_start timestamptz,p_end timestamptz,p_cancel timestamptz,p_cancel_end boolean,p_invoice text,p_invoice_status text,p_observed timestamptz
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare current_customer text;
begin
 if p_environment='sandbox' then
  select customer_id into current_customer from public.gl_ai_sandbox_billing where user_id=p_user and mode=p_mode for update;
 elsif p_environment='live' then
  select customer_id into current_customer from public.gl_ai_live_billing where user_id=p_user and mode=p_mode for update;
 else raise exception 'invalid environment';
 end if;
 if current_customer is null or current_customer is distinct from p_customer then raise exception 'unmapped AI customer'; end if;
 insert into public.gl_ai_billing_events(environment,event_id,event_type) values(p_environment,p_event,p_type) on conflict do nothing;
 if not found then return jsonb_build_object('ok',true,'duplicate',true); end if;
 insert into public.gl_ai_billing_state(environment,user_id,mode,customer_id,subscription_id,status,period_start,period_end,cancel_at,cancel_at_period_end,invoice_id,invoice_status,observed_at)
 values(p_environment,p_user,p_mode,p_customer,p_subscription,p_status,p_start,p_end,p_cancel,p_cancel_end,p_invoice,p_invoice_status,p_observed)
 on conflict(environment,user_id,mode) do update set customer_id=excluded.customer_id,subscription_id=excluded.subscription_id,status=excluded.status,period_start=excluded.period_start,period_end=excluded.period_end,cancel_at=excluded.cancel_at,cancel_at_period_end=excluded.cancel_at_period_end,invoice_id=excluded.invoice_id,invoice_status=excluded.invoice_status,observed_at=excluded.observed_at
 where public.gl_ai_billing_state.observed_at<excluded.observed_at;
 return jsonb_build_object('ok',true,'duplicate',false);
end $$;
revoke all on function public.gl_ai_record_billing_event(text,text,text,uuid,text,text,text,text,timestamptz,timestamptz,timestamptz,boolean,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.gl_ai_record_billing_event(text,text,text,uuid,text,text,text,text,timestamptz,timestamptz,timestamptz,boolean,text,text,timestamptz) to service_role;
