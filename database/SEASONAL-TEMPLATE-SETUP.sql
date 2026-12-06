-- Apply in the Supabase project shared by admin-dashboard and owner-website.
-- NULL key means the restaurant's normal appearance. NULL dates mean the
-- chosen template stays on until its admin changes or resets it.
begin;
alter table public.platform_restaurants
  add column if not exists public_template_key text,
  add column if not exists public_template_starts_at timestamptz,
  add column if not exists public_template_ends_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_restaurants'::regclass and conname = 'platform_restaurants_public_template_key_check') then
    alter table public.platform_restaurants add constraint platform_restaurants_public_template_key_check
      -- Any template name; the apps decide which templates exist (lib/seasonal-templates.ts).
      check (public_template_key is null or public_template_key ~ '^[a-z0-9_]{1,40}$');
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_restaurants'::regclass and conname = 'platform_restaurants_public_template_window_check') then
    alter table public.platform_restaurants add constraint platform_restaurants_public_template_window_check
      check ((public_template_starts_at is null and public_template_ends_at is null)
        or (public_template_key is not null and public_template_starts_at is not null
          and public_template_ends_at is not null and public_template_starts_at < public_template_ends_at));
  end if;
end $$;
commit;
