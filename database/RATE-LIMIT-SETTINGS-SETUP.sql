-- Apply in the Supabase SQL editor (as postgres), AFTER owner-website/database/RATE-LIMIT-SETUP.sql.
--
-- Rate limits the super admin can change in /platform/rate-limits:
--   key             one rule, named in admin-dashboard lib/rate-limit-rules.ts
--                   (e.g. login_email_device, guest_menu)
--   max_attempts    how many tries are allowed in the window
--   window_seconds  how long the window lasts (10 seconds to 24 hours)
--   enabled         false turns the rule off
-- No row = the rule uses its default from the code. "Reset to default" deletes the row.
--
-- Creates one table (platform_rate_limits). Nothing else is changed.
-- Browsers have no access (RLS on, no policies); both apps read it with the server-side
-- service role. Changes are written to platform_audit_logs by the app. Safe to run more than once.
begin;

do $$
begin
  if to_regclass('public.guest_rate_limits') is null then
    raise exception 'Run owner-website/database/RATE-LIMIT-SETUP.sql first: it creates the shared counters these limits use.';
  end if;
end $$;

create table if not exists public.platform_rate_limits (
  key text primary key check (key ~ '^[a-z_]{1,40}$'),
  max_attempts integer not null check (max_attempts between 1 and 100000),
  window_seconds integer not null check (window_seconds between 10 and 86400),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id) on delete set null
);

alter table public.platform_rate_limits enable row level security;
revoke all on public.platform_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on public.platform_rate_limits to service_role;

commit;
