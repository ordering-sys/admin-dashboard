-- Run in the same Supabase project used by admin-dashboard and owner-website.
-- Each active restaurant may set the colors shown on its QR guest website.
alter table public.platform_restaurants
  add column if not exists public_accent_color text,
  add column if not exists public_glass_color text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'platform_restaurants_public_accent_color_hex') then
    alter table public.platform_restaurants add constraint platform_restaurants_public_accent_color_hex
      check (public_accent_color is null or public_accent_color ~ '^#[0-9A-Fa-f]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'platform_restaurants_public_glass_color_hex') then
    alter table public.platform_restaurants add constraint platform_restaurants_public_glass_color_hex
      check (public_glass_color is null or public_glass_color ~ '^#[0-9A-Fa-f]{6}$');
  end if;
end $$;
