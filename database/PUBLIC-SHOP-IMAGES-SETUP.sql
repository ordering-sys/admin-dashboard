-- Apply in the Supabase project shared by admin-dashboard and owner-website.
-- Each restaurant may replace the photos on its guest website with its own.
-- The files live in Cloudflare R2 (admin uploads them); these columns store
-- only the public HTTPS link. NULL means "use the built-in default image".
--
--   public_hero_image_url        home hero, main drink (transparent PNG/WebP)
--   public_hero_second_image_url home hero, optional second drink; the hero
--                                switches between the two every few seconds
--   public_story_image_url       "about us" photo on Home and the About page
begin;
alter table public.platform_restaurants
add column if not exists public_hero_image_url text,
add column if not exists public_hero_second_image_url text,
add column if not exists public_story_image_url text;

do $$
declare
col text;
begin
foreach col in array array['public_hero_image_url', 'public_hero_second_image_url', 'public_story_image_url'] loop
if not exists (select 1 from pg_constraint where conrelid = 'public.platform_restaurants'::regclass and conname = 'platform_restaurants_' || col || '_check') then
execute format(
'alter table public.platform_restaurants add constraint %I check (%I is null or (%I ~ ''^https://'' and char_length(%I) <= 2048))',
'platform_restaurants_' || col || '_check', col, col, col);
end if;
end loop;
end $$;
commit;
