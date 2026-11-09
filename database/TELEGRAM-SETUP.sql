-- Run once in Supabase SQL Editor. Bot credentials are server-only.
begin;
create table if not exists public.restaurant_telegram_settings (
  restaurant_id uuid primary key references public.platform_restaurants(id) on delete cascade,
  token_encrypted text not null,
  bot_username text not null,
  chat_id text not null,
  chat_title text not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.restaurant_telegram_settings enable row level security;
revoke all on public.restaurant_telegram_settings from public, anon, authenticated;
grant select, insert, update, delete on public.restaurant_telegram_settings to service_role;
commit;
