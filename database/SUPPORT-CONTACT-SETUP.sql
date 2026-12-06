-- Support contact for restaurant owners: phone and Telegram, next to the existing support_email.
-- Shown in the "Upgrade / Renew plan" box in the restaurant admin. Safe to run more than once.
-- Run in the Supabase SQL Editor as postgres.

alter table public.platform_settings
  add column if not exists support_phone text,
  add column if not exists support_telegram text;

-- Keep values short and in a known shape (the app validates too).
alter table public.platform_settings drop constraint if exists platform_settings_support_phone_check;
alter table public.platform_settings add constraint platform_settings_support_phone_check
  check (support_phone is null or support_phone ~ '^\+?[0-9 ()-]{6,20}$');

alter table public.platform_settings drop constraint if exists platform_settings_support_telegram_check;
alter table public.platform_settings add constraint platform_settings_support_telegram_check
  check (support_telegram is null or support_telegram ~ '^[A-Za-z0-9_]{5,32}$');

comment on column public.platform_settings.support_phone is 'Support phone shown to restaurant owners, e.g. +855 12 345 678.';
comment on column public.platform_settings.support_telegram is 'Support Telegram username without @, opened as https://t.me/<username>.';
