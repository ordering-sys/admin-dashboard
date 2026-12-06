-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- Two-step sign-in for super admins (authenticator app + 10 one-time backup codes).
-- Optional for each super admin: turn it on or off at Platform -> My account -> Two-step sign-in.
-- With it on, sign-in needs the password plus a 6-digit code from the phone.
-- Shop owners and staff are not affected.
-- Until this runs, the code leaves two-step sign-in off; nothing else changes.
--
-- Needs NEXTAUTH_SECRET to stay the same: the authenticator secret is encrypted with a key derived
-- from it. If it ever changes, reset two-step sign-in with ADD-SUPER-ADMIN.sql, section 4.
begin;

alter table public.admin_users add column if not exists totp_secret text;          -- AES-256-GCM sealed, never plain
alter table public.admin_users add column if not exists totp_enabled_at timestamptz; -- null = not set up yet
alter table public.admin_users add column if not exists totp_last_step bigint;       -- last code used; stops replay
alter table public.admin_users add column if not exists totp_backup_codes text[];    -- SHA-256 of unused backup codes

comment on column public.admin_users.totp_secret is 'Authenticator secret, encrypted by the app (lib/totp.ts). Super admins only.';
comment on column public.admin_users.totp_enabled_at is 'When two-step sign-in was turned on; null means it is off.';
comment on column public.admin_users.totp_last_step is 'Time step of the last accepted code, so a code works only once.';
comment on column public.admin_users.totp_backup_codes is 'SHA-256 hashes of unused backup codes; each is removed when used.';

-- Uses up one backup code. Done in one statement, so two sign-ins racing with the same code
-- can't both succeed and one can't bring back a code the other removed.
create or replace function public.admin_use_backup_code(p_user uuid, p_hash text)
returns boolean
language sql volatile set search_path = public, pg_temp as $$
  with used as (
    update public.admin_users
       set totp_backup_codes = array_remove(totp_backup_codes, p_hash)
     where id = p_user
       and role = 'super_admin'
       and totp_enabled_at is not null
       and p_hash = any(totp_backup_codes)
    returning id
  )
  select exists (select 1 from used);
$$;

revoke all on function public.admin_use_backup_code(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_use_backup_code(uuid, text) to service_role;

commit;
