-- Run in the shared Supabase SQL Editor before deploying the sugar-level feature.
BEGIN;
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS sugar_levels integer[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS default_sugar_level integer;
ALTER TABLE public.menu_items DROP CONSTRAINT IF EXISTS menu_items_sugar_check;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_sugar_check CHECK (
  array_ndims(sugar_levels) IS NULL OR array_ndims(sugar_levels) = 1
);
ALTER TABLE public.menu_items DROP CONSTRAINT IF EXISTS menu_items_sugar_values_check;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_sugar_values_check CHECK (
  array_position(sugar_levels, NULL) IS NULL
  AND sugar_levels <@ ARRAY[0,25,50,75,100]
  AND ((cardinality(sugar_levels) = 0 AND default_sugar_level IS NULL)
    OR (cardinality(sugar_levels) > 0 AND default_sugar_level IS NOT NULL AND default_sugar_level = ANY(sugar_levels)))
);
COMMIT;
-- Existing drinks stay unchanged. Edit a Coffee item, enable sugar selection,
-- choose its supported levels and default, then save. No order-table change is
-- needed: each orders.items JSON snapshot stores its own sugar_level.
