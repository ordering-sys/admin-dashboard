-- Run in the same Supabase project used by admin-dashboard and owner-website.
-- Each restaurant may point one custom domain (e.g. kopihouse.com) at its guest website.
alter table public.platform_restaurants
  add column if not exists public_custom_domain text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'platform_restaurants_public_custom_domain_format') then
    alter table public.platform_restaurants add constraint platform_restaurants_public_custom_domain_format
      check (public_custom_domain is null or public_custom_domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$');
  end if;
end $$;

create unique index if not exists platform_restaurants_public_custom_domain_key
  on public.platform_restaurants (public_custom_domain) where public_custom_domain is not null;

-- Free default address on the platform root (e.g. kopihouse.shop.joubknea.com when SHOP_SUBDOMAIN_ROOT=shop.joubknea.com).
-- A shop uses either this subdomain or public_custom_domain, never both.
alter table public.platform_restaurants
  add column if not exists public_subdomain text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'platform_restaurants_public_subdomain_format') then
    alter table public.platform_restaurants add constraint platform_restaurants_public_subdomain_format
      check (public_subdomain is null or public_subdomain ~ '^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])$');
  end if;
end $$;

create unique index if not exists platform_restaurants_public_subdomain_key
  on public.platform_restaurants (public_subdomain) where public_subdomain is not null;
