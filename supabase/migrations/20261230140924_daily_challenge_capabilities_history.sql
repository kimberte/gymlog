begin;
alter table public.gl_challenge_profiles add column capabilities jsonb not null default '{}'::jsonb check (jsonb_typeof(capabilities)='object');
alter table public.gl_challenge_days add column original_tasks jsonb;
update public.gl_challenge_days set original_tasks=tasks where original_tasks is null;
alter table public.gl_challenge_days alter column original_tasks set not null;
alter table public.gl_challenge_days add constraint gl_challenge_days_original_tasks_shape check(jsonb_typeof(original_tasks)='array' and jsonb_array_length(original_tasks)=5);
-- Snapshot the original assignment even for an older preview client.
-- Swaps and check-offs must never alter that original snapshot.
create function public.gl_challenge_preserve_original() returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 if tg_op='INSERT' then new.original_tasks:=new.tasks;
 else new.original_tasks:=old.original_tasks;
 end if;
 return new;
end $$;
create trigger gl_challenge_original_snapshot before insert or update on public.gl_challenge_days for each row execute function public.gl_challenge_preserve_original();
revoke all on function public.gl_challenge_preserve_original() from public,anon,authenticated;
grant execute on function public.gl_challenge_preserve_original() to service_role;
commit;
