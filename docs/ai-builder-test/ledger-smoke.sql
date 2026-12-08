-- Run only in isolated test DB. Tests roll back all changes.
-- Replace the placeholder UUID with a confirmed TEST auth user ID before executing.
begin;
do $$
declare u uuid:='00000000-0000-0000-0000-000000000000'; r jsonb; n bigint;
begin
 if not exists(select 1 from auth.users where id=u) then raise exception 'Provide test user ID'; end if;
 insert into public.gl_ai_access(user_id,trainer,individual,admin) values(u,true,true,true) on conflict(user_id) do update set trainer=true,individual=true,admin=true,blocked=false;
 update public.gl_ai_budget set enabled=false,funded_cents=reserved_cents where id=true;
 r:=public.gl_ai_reserve(u,'trainer',gen_random_uuid(),1);
 if r->>'reason'<>'disabled' then raise exception 'Disabled gate failed: %',r; end if;
 update public.gl_ai_budget set enabled=true where id=true;
 r:=public.gl_ai_reserve(u,'trainer',gen_random_uuid(),1);
 if r->>'reason'<>'global_cap' then raise exception 'Zero budget gate failed: %',r; end if;
 update public.gl_ai_budget set funded_cents=reserved_cents+5 where id=true;
 r:=public.gl_ai_reserve(u,'trainer',gen_random_uuid(),1);
 if not (r->>'ok')::boolean then raise exception 'Reservation failed: %',r; end if;
 select funded_cents-reserved_cents into n from public.gl_ai_budget where id=true;
 if n<>0 then raise exception 'Reservation not atomic'; end if;
 r:=public.gl_ai_reserve(u,'individual',gen_random_uuid(),1);
 if r->>'reason'<>'global_cap' then raise exception 'Shared global cap failed: %',r; end if;
end $$;
rollback;
-- Also test concurrent independent transactions against one remaining credit and provider
-- timeout/duplicate request IDs before enabling. Never run against production.
