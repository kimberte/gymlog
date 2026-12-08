-- Dedicated AI test tables, owner-approved shared database. No existing tables modified.
begin;
create table public.gl_ai_budget (
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 funded_cents bigint not null default 0 check(funded_cents>=0),
 reserved_cents bigint not null default 0 check(reserved_cents>=0 and reserved_cents<=funded_cents)
);
insert into public.gl_ai_budget(id) values(true);
create table public.gl_ai_access (
 user_id uuid primary key references auth.users(id) on delete cascade,
 trainer boolean not null default false,
 individual boolean not null default false,
 admin boolean not null default false,
 blocked boolean not null default false
);
create table public.gl_ai_requests (
 id uuid primary key,
 user_id uuid not null,
 mode text not null check(mode in ('trainer','individual')),
 credits integer not null check(credits between 1 and 4),
 reserved_cents integer not null check(reserved_cents=credits*5),
 status text not null default 'reserved' check(status in ('reserved','succeeded','failed','invalid','unknown')),
 input_tokens integer, output_tokens integer, estimated_microusd bigint,
 created_at timestamptz not null default now(), finished_at timestamptz
);
create index gl_ai_requests_user_time on public.gl_ai_requests(user_id,created_at desc);
create index gl_ai_requests_time on public.gl_ai_requests(created_at desc);
create table public.gl_ai_denials (
 user_id uuid not null, day date not null, reason text not null, count bigint not null default 1,
 primary key(user_id,day,reason)
);
create table public.gl_ai_admin_events (
 id bigint generated always as identity primary key, user_id uuid not null, action text not null,
 amount_cents integer not null default 0, created_at timestamptz not null default now()
);
alter table public.gl_ai_budget enable row level security;
alter table public.gl_ai_access enable row level security;
alter table public.gl_ai_requests enable row level security;
alter table public.gl_ai_denials enable row level security;
alter table public.gl_ai_admin_events enable row level security;
revoke all on public.gl_ai_budget,public.gl_ai_access,public.gl_ai_requests,public.gl_ai_denials,public.gl_ai_admin_events from public,anon,authenticated;
grant select,insert,update on public.gl_ai_budget,public.gl_ai_access,public.gl_ai_requests,public.gl_ai_denials,public.gl_ai_admin_events to service_role;
grant usage,select on sequence public.gl_ai_admin_events_id_seq to service_role;

-- A single global row lock serializes every reservation across all server instances.
-- Charges are deliberately conservative: never refund uncertain or failed requests.
create function public.gl_ai_reserve(p_user uuid,p_mode text,p_id uuid,p_weeks integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.gl_ai_budget%rowtype; a public.gl_ai_access%rowtype; c integer; lim integer; used integer; reason text;
begin
 if p_mode is null or p_weeks is null or p_mode not in ('trainer','individual') or p_weeks not between 1 and 12 or p_id is null or p_user is null then return jsonb_build_object('ok',false,'reason','invalid'); end if;
 c:=case when p_weeks=1 then 1 when p_weeks<=4 then 2 when p_weeks<=8 then 3 else 4 end;
 lim:=case when p_mode='trainer' then 50 else 20 end;
 select * into b from public.gl_ai_budget where id=true for update;
 if not found then return jsonb_build_object('ok',false,'reason','disabled'); end if;
 select * into a from public.gl_ai_access where user_id=p_user for update;
 if not found then return jsonb_build_object('ok',false,'reason','not_entitled'); end if;
 select coalesce(sum(credits),0)::integer into used from public.gl_ai_requests
 where user_id=p_user and mode=p_mode and created_at>=date_trunc('month',now() at time zone 'UTC') at time zone 'UTC';
 reason:=case
 when a.blocked or (p_mode='trainer' and not a.trainer) or (p_mode='individual' and not a.individual) then 'not_entitled'
 when not b.enabled then 'disabled'
 when exists(select 1 from public.gl_ai_requests where id=p_id) then 'duplicate'
 when b.reserved_cents+c*5>b.funded_cents then 'global_cap'
 when used+c>lim then 'monthly_cap'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '60 seconds') then 'rate_limit'
 when exists(select 1 from public.gl_ai_requests where user_id=p_user and status='reserved' and created_at>now()-interval '5 minutes') then 'in_flight'
 when (select count(*) from public.gl_ai_requests where user_id=p_user and created_at>now()-interval '24 hours')>=10 then 'daily_cap'
 else null end;
 if reason is not null then
 insert into public.gl_ai_denials(user_id,day,reason) values(p_user,(now() at time zone 'UTC')::date,reason)
 on conflict on constraint gl_ai_denials_pkey do update set count=public.gl_ai_denials.count+1;
 return jsonb_build_object('ok',false,'reason',reason,'remaining',greatest(0,lim-used));
 end if;
 update public.gl_ai_budget set reserved_cents=reserved_cents+c*5 where id=true;
 insert into public.gl_ai_requests(id,user_id,mode,credits,reserved_cents) values(p_id,p_user,p_mode,c,c*5);
 return jsonb_build_object('ok',true,'credits',c,'remaining',lim-used-c);
end $$;
create function public.gl_ai_admin_action(p_user uuid,p_action text,p_amount integer default 0,p_target uuid default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.gl_ai_budget%rowtype;
begin
 select * into b from public.gl_ai_budget where id=true for update;
 if not found or not exists(select 1 from public.gl_ai_access where user_id=p_user and admin and not blocked) then return jsonb_build_object('ok',false); end if;
 if p_action='pause' then update public.gl_ai_budget set enabled=false where id=true;
 elsif p_action='resume' and b.funded_cents>b.reserved_cents then update public.gl_ai_budget set enabled=true where id=true;
 elsif p_action='topup' and p_amount between 100 and 2500 and b.funded_cents+p_amount<=500 then update public.gl_ai_budget set funded_cents=funded_cents+p_amount where id=true;
 elsif p_action='block' and p_target is not null and p_target<>p_user then update public.gl_ai_access set blocked=true where user_id=p_target;
 else return jsonb_build_object('ok',false); end if;
 insert into public.gl_ai_admin_events(user_id,action,amount_cents) values(p_user,p_action,case when p_action='topup' then p_amount else 0 end);
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.gl_ai_reserve(uuid,text,uuid,integer),public.gl_ai_admin_action(uuid,text,integer,uuid) from public,anon,authenticated;
grant execute on function public.gl_ai_reserve(uuid,text,uuid,integer),public.gl_ai_admin_action(uuid,text,integer,uuid) to service_role;
commit;
