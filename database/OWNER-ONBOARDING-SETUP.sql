-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- Owner onboarding: a password the platform owner gave someone (new client admin, or a reset)
-- is temporary. While must_change_password is true, that owner is sent to the Welcome step and
-- must choose their own password before the dashboard opens. Until this runs the app skips the
-- step (the column is missing), so nothing breaks.
begin;

alter table public.admin_users add column if not exists must_change_password boolean not null default false;
comment on column public.admin_users.must_change_password is
  'True after the platform owner set this password (new account or reset); the owner must change it on first sign-in.';

commit;
