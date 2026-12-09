-- Owner churn notifications: no deleted user's email or name is stored.
alter table public.gl_account_closures
 add column if not exists account_kind text check(account_kind in ('individual','trainer')),
 add column if not exists owner_email_status text check(owner_email_status in ('pending','sending','sent','failed','review')),
 add column if not exists owner_email_sent_at timestamptz,
 add column if not exists owner_email_attempt_at timestamptz,
 add column if not exists owner_email_message_id text;
