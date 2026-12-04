alter table public.trainer_notification_preferences add column if not exists message_preview_enabled boolean not null default false;
