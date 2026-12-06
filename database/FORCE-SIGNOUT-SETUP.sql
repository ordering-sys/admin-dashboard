-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- Force sign-out (Platform -> Clients). The super admin can end every session of one account, or of
-- every account in a shop, without changing passwords or disabling anyone. Each session remembers
-- when it signed in; a session that started before sessions_revoked_at is treated as signed out on its
-- next request (lib/current-user.ts). Signing in again works at once.
-- Until this runs, the Force sign-out buttons report that setup is needed; nothing else changes.
begin;

alter table public.admin_users add column if not exists sessions_revoked_at timestamptz;

comment on column public.admin_users.sessions_revoked_at is
  'Sessions that signed in before this time are signed out (Platform -> Clients -> Force sign-out).';

commit;
