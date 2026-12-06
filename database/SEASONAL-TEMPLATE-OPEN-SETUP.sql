-- Apply once in the Supabase SQL editor (as postgres), after SEASONAL-TEMPLATE-SETUP.sql.
-- Before: a shop's template had to be one of 5 fixed names, so every new template needed SQL.
-- After:  any normal template name is allowed (lowercase letters, digits and _, up to 40
--         characters). Digits are needed for names such as glass_3d.
--         The apps decide which templates exist (admin-dashboard lib/seasonal-templates.ts) and
--         which ones each shop's plan includes, and check both before saving.
-- Only this one rule changes: no table, column or saved data is touched. Safe to run more than once.
begin;

alter table public.platform_restaurants
  drop constraint if exists platform_restaurants_public_template_key_check;
alter table public.platform_restaurants
  add constraint platform_restaurants_public_template_key_check
  check (public_template_key is null or public_template_key ~ '^[a-z0-9_]{1,40}$');

commit;
