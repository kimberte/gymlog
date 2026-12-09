-- Reconcile known usage conservatively, not as an exact provider invoice.
-- The original reservation is credits * 5 cents; unknown attempts keep it.
alter table public.gl_ai_requests add column if not exists cost_reconciled_at timestamptz;
alter table public.gl_ai_requests drop constraint gl_ai_requests_check;
alter table public.gl_ai_requests add constraint gl_ai_requests_check check (
 (cost_reconciled_at is null and reserved_cents=credits*5)
 or (cost_reconciled_at is not null and status in ('succeeded','invalid') and reserved_cents between 1 and credits*5)
);
create or replace function public.gl_ai_reconcile_cost() returns trigger
language plpgsql set search_path='' as $fn$
declare charge integer; estimated numeric; release_cents integer;
begin
 if new.reserved_cents<>old.reserved_cents or new.cost_reconciled_at is distinct from old.cost_reconciled_at then
   raise exception 'Cost accounting fields cannot be changed directly';
 end if;
 if old.status='reserved' and new.status in ('succeeded','invalid') and old.cost_reconciled_at is null and
    new.input_tokens>0 and new.output_tokens>0 and new.estimated_microusd is not null and new.estimated_microusd>0 then
   -- Four times the reported estimate, rounded up with a one-cent minimum.
   -- This covers the historical promotional-price estimates and leaves headroom for price variance.
   estimated:=greatest(new.estimated_microusd,new.input_tokens*0.2+new.output_tokens*0.7)*4;
   if estimated>old.reserved_cents*10000::numeric then
     -- Unexpected cost: retain maximum and pause new work for manual review.
     update public.gl_ai_budget set enabled=false where id;
     return new;
   end if;
   charge:=greatest(1,ceil(estimated/10000)::integer);
   release_cents:=old.reserved_cents-charge;
   new.reserved_cents:=charge;
   new.cost_reconciled_at:=now();
   update public.gl_ai_budget set reserved_cents=reserved_cents-release_cents where id and reserved_cents>=release_cents;
   if not found then raise exception 'AI budget reconciliation failed';end if;
 end if;
 return new;
end $fn$;
revoke execute on function public.gl_ai_reconcile_cost() from public,anon,authenticated;
grant execute on function public.gl_ai_reconcile_cost() to service_role;
-- Backfill only known completed usage, under the same conservative rule.
-- Migrations run in a transaction; lock to avoid races with generation.
lock table public.gl_ai_requests in share row exclusive mode;
lock table public.gl_ai_budget in row exclusive mode;
do $backfill$
declare delta integer; total integer;
begin
 select reserved_cents into total from public.gl_ai_budget where id for update;
 if total is distinct from (select coalesce(sum(reserved_cents),0)::integer from public.gl_ai_requests) then raise exception 'Ledger and budget do not match';end if;
 if exists(select 1 from public.gl_ai_requests where status='reserved') then raise exception 'Generation in progress; retry migration after completion';end if;
 with settled as (
  update public.gl_ai_requests set reserved_cents=greatest(1,ceil(greatest(estimated_microusd,input_tokens*0.2+output_tokens*0.7)*4/10000)::integer),cost_reconciled_at=now()
  where cost_reconciled_at is null and status in ('succeeded','invalid') and input_tokens>0 and output_tokens>0 and estimated_microusd>0
   and greatest(estimated_microusd,input_tokens*0.2+output_tokens*0.7)*4<=reserved_cents*10000::numeric
  returning credits*5-reserved_cents as released
 ) select coalesce(sum(released),0)::integer into delta from settled;
 update public.gl_ai_budget set reserved_cents=reserved_cents-delta where id;
 if (select reserved_cents from public.gl_ai_budget where id) is distinct from (select coalesce(sum(reserved_cents),0)::integer from public.gl_ai_requests) then raise exception 'Reconciled ledger mismatch';end if;
end $backfill$;
create trigger gl_ai_reconcile_completed_cost before update on public.gl_ai_requests for each row execute function public.gl_ai_reconcile_cost();
