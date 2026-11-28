-- Applied to Gym Log production as private_fitness_journal_storage, version 20261128193559.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('fitness-journal-photos','fitness-journal-photos',false,2000000,array['image/webp']),
       ('fitness-journal-videos','fitness-journal-videos',false,50000000,array['video/mp4','video/quicktime']);
create schema if not exists gym_log_media_private;
revoke all on schema gym_log_media_private from public, anon, authenticated;
grant usage on schema gym_log_media_private to authenticated;
create function gym_log_media_private.can_add_journal_file(p_bucket text,p_name text)
returns boolean language plpgsql volatile security definer set search_path = ''
as $$
declare uid uuid := auth.uid(); limit_count integer; used_count bigint; confirmed timestamptz;
begin
  if uid is null or p_bucket not in ('fitness-journal-photos','fitness-journal-videos') or pg_catalog.split_part(p_name,'/',1) <> uid::text then return false; end if;
  if p_bucket='fitness-journal-photos' then
    limit_count:=500;
    if p_name !~ ('^'||uid::text||'/[0-9]{4}-[0-9]{2}-[0-9]{2}_(progress|physique|training)_[0-9a-f-]{36}\.webp$') then return false; end if;
  else
    limit_count:=20;
    if p_name !~ ('^'||uid::text||'/[0-9]{4}-[0-9]{2}-[0-9]{2}_(progress|physique|training)_[0-9a-f-]{36}\.(mp4|mov)$') then return false; end if;
  end if;
  select u.email_confirmed_at into confirmed from auth.users u where u.id=uid;
  if confirmed is null then return false; end if;
  if confirmed <= now()-interval '7 days' and not exists (
    select 1 from public.subscriptions s where s.user_id=uid and
    ((s.status='active' and (s.current_period_end is null or s.current_period_end>now())) or
     (s.status='trialing' and s.trial_end>now()))
  ) then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gym-log-journal:'||uid::text||':'||p_bucket,0));
  select count(*) into used_count from storage.objects o where o.bucket_id=p_bucket and pg_catalog.split_part(o.name,'/',1)=uid::text;
  return used_count<limit_count;
end;
$$;
revoke all on function gym_log_media_private.can_add_journal_file(text,text) from public, anon, authenticated;
grant execute on function gym_log_media_private.can_add_journal_file(text,text) to authenticated;
create policy "journal read own" on storage.objects for select to authenticated
using (bucket_id in ('fitness-journal-photos','fitness-journal-videos') and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "journal delete own" on storage.objects for delete to authenticated
using (bucket_id in ('fitness-journal-photos','fitness-journal-videos') and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "journal add entitled within allowance" on storage.objects for insert to authenticated
with check (bucket_id in ('fitness-journal-photos','fitness-journal-videos') and gym_log_media_private.can_add_journal_file(bucket_id,name));
