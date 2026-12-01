create table public.shared_workout_links (
 token uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 source_date date not null,
 source_entry text not null check (char_length(source_entry) between 1 and 180),
 snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=300000),
 created_at timestamptz not null default now()
);
create index shared_workout_links_owner_idx on public.shared_workout_links(owner_id,created_at desc);
alter table public.shared_workout_links enable row level security;
revoke all on public.shared_workout_links from public, anon, authenticated;
grant select,insert,delete on public.shared_workout_links to service_role;
