-- Super admins are managed here, in the database only (not on the website), so a stolen browser
-- session can never create or revive an admin account. Run in the Supabase SQL editor as postgres,
-- ONE section at a time: select the section's lines, then Run. Run SUPER-ADMIN-2FA-SETUP.sql and PLATFORM-OPS-SETUP.sql first.
--
-- The website (Platform -> My account) lets each super admin change their own name, email,
-- password and two-step sign-in, and lets them turn another super admin OFF in an emergency.
--
-- Roles (PLATFORM-OPS-SETUP.sql): 'owner' = full control. 'support' = a helper who can look at
-- everything, view a shop read-only and sign people out, but can't change money, plans, shops or
-- settings. An owner can lower someone to support on the website; raising to owner is done here only.


-- 0. See every super admin -------------------------------------------------------------------
select email, name, coalesce(platform_role, 'owner') as role, active, totp_enabled_at is not null as two_step_on, created_at
  from public.admin_users where role = 'super_admin' order by created_at;


-- 1. Add a super admin -----------------------------------------------------------------------
--    Change the 4 values marked <-, then run from begin; to commit;. A helper should be 'support'.
--    Send the temporary password privately (not in a group chat); they change it at
--    Platform -> My account. Clear the password from the SQL editor afterwards.
begin;

with new_admin as (
  select lower(trim('second.admin@example.com')) as email,   -- <- their email
         trim('Second Admin')                    as name,    -- <- their name
         'CHANGE-ME-temp-password'::text         as password, -- <- temporary password, 8-72 characters
         'support'::text                         as platform_role -- <- 'support' (helper) or 'owner' (full control)
)
insert into public.admin_users (id, email, name, role, password_hash, active, platform_role)
select gen_random_uuid(), email, name, 'super_admin', extensions.crypt(password, extensions.gen_salt('bf', 10)), true, platform_role
  from new_admin
 where length(password) between 8 and 72
   and platform_role in ('support', 'owner')
   and email like '%_@_%._%'
   and not exists (select 1 from public.admin_users a where a.email = new_admin.email);
-- "INSERT 0 0" means nothing was added: the email is already used, or the password/email is invalid.

commit;


-- 2. Turn a super admin back on (after "Turn off" on the website) ----------------------------
-- update public.admin_users set active = true
--  where role = 'super_admin' and email = 'someone@example.com';


-- 3. Turn a super admin off (same as the website button) ------------------------------------
--    Never turn off the last active one.
-- update public.admin_users set active = false, sessions_revoked_at = now()
--  where role = 'super_admin' and email = 'someone@example.com';


-- 4. Reset two-step sign-in (lost phone and no backup codes, or NEXTAUTH_SECRET changed) -----
--    Confirm it is really them asking first: this is the one way around the second step.
--    They sign in with just their password, then can turn two-step on again in My account.
-- update public.admin_users
--    set totp_secret = null, totp_enabled_at = null, totp_last_step = null, totp_backup_codes = null,
--        sessions_revoked_at = now()
--  where role = 'super_admin' and email = 'someone@example.com';


-- 5. Reset a forgotten password ---------------------------------------------------------------
--    Signs out all their sessions too. Send the new password privately.
-- update public.admin_users
--    set password_hash = extensions.crypt('NEW-temp-password', extensions.gen_salt('bf', 10))
--  where role = 'super_admin' and email = 'someone@example.com';


-- 6. Change a super admin's role ------------------------------------------------------------
--    'owner' = full control, 'support' = helper. Signs them out so the new role applies at once.
--    Keep at least one active owner.
-- update public.admin_users set platform_role = 'owner', sessions_revoked_at = now()
--  where role = 'super_admin' and email = 'someone@example.com';
