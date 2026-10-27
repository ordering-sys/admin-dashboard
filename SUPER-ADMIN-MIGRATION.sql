-- Apply before deploying the super-admin application changes.
-- Existing accounts retain their current roles.
ALTER TABLE public.admin_users DROP CONSTRAINT IF EXISTS admin_users_role_check;
ALTER TABLE public.admin_users ADD CONSTRAINT admin_users_role_check
  CHECK (role IN ('super_admin', 'admin', 'cashier', 'chef'));

-- After applying the migration and deploying, promote one existing trusted account:
-- UPDATE public.admin_users SET role = 'super_admin' WHERE email = 'your-admin@example.com';
-- Sign out and sign in again after promotion. Super admins are provisioned manually.
