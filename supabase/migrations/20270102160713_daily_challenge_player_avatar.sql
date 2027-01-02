alter table public.gl_challenge_profiles add column avatar smallint check (avatar between 0 and 15);
comment on column public.gl_challenge_profiles.avatar is 'Optional illustrated Challenge avatar index (0–15).';
