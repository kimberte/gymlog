-- Personal program library: user-owned, independent of AI subscription.
create table public.personal_programs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 name text not null check(char_length(trim(name)) between 1 and 100),
 weeks integer not null check(weeks between 1 and 12),
 sessions jsonb not null check(case when jsonb_typeof(sessions)='array' then jsonb_array_length(sessions) between 1 and 84 and octet_length(sessions::text)<=65000 else false end),
 created_at timestamptz not null default now()
);
create index personal_programs_user_created_idx on public.personal_programs(user_id,created_at desc);
alter table public.personal_programs enable row level security;
revoke all on public.personal_programs from public,anon,authenticated;
grant select,delete on public.personal_programs to authenticated;
grant insert(name,weeks,sessions) on public.personal_programs to authenticated;
grant update(name,weeks,sessions) on public.personal_programs to authenticated;
grant all on public.personal_programs to service_role;
create policy personal_programs_read on public.personal_programs for select to authenticated using ((select auth.uid())=user_id);
create policy personal_programs_insert on public.personal_programs for insert to authenticated with check ((select auth.uid())=user_id);
create policy personal_programs_update on public.personal_programs for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy personal_programs_delete on public.personal_programs for delete to authenticated using ((select auth.uid())=user_id);
create function public.personal_programs_limit() returns trigger language plpgsql set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text,0));
 if (select count(*) from public.personal_programs where user_id=new.user_id)>=100 then raise exception 'Personal program library is full (100 programs)';end if;
 return new;
end $$;
revoke execute on function public.personal_programs_limit() from public,anon,authenticated;
grant execute on function public.personal_programs_limit() to service_role;
create trigger personal_programs_limit before insert on public.personal_programs for each row execute function public.personal_programs_limit();
