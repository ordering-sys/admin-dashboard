-- Apply in the Supabase SQL editor (as postgres), after the tenant menu setup.
-- Adds a Khmer name for each menu item's category, so the guest website shows
-- "Coffee" in English and "កាហ្វេ" in Khmer as ONE tab.
--
-- * category     stays the English name (required, unchanged).
-- * category_km  is the Khmer name (optional; English is shown when it is empty).
-- Safe to run more than once. The apps keep working before it is applied,
-- but the Khmer category field cannot be saved until it is.
begin;

alter table public.menu_items
  add column if not exists category_km text;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.menu_items'::regclass and conname = 'menu_items_category_km_length') then
    alter table public.menu_items add constraint menu_items_category_km_length
      check (category_km is null or char_length(category_km) between 1 and 100);
  end if;
end $$;

-- Prefill Khmer names for common English categories (only where none is set).
update public.menu_items m
set category_km = v.km
from (values
  ('coffee', 'កាហ្វេ'),
  ('drink', 'ភេសជ្ជៈ'), ('drinks', 'ភេសជ្ជៈ'),
  ('tea', 'តែ'),
  ('juice', 'ទឹកផ្លែឈើ'),
  ('smoothie', 'ទឹកក្រឡុក'), ('smoothies', 'ទឹកក្រឡុក'),
  ('food', 'អាហារ'),
  ('dessert', 'បង្អែម'), ('desserts', 'បង្អែម'),
  ('bakery', 'នំ'), ('cake', 'នំខេក'), ('cakes', 'នំខេក'),
  ('snack', 'អាហារសម្រន់'), ('snacks', 'អាហារសម្រន់')
) as v(en, km)
where m.category_km is null
  and lower(trim(m.category)) = v.en;

commit;
