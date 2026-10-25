-- Run once in the shared Supabase SQL Editor before deploying either app.
BEGIN;
ALTER TABLE public.tables
  ADD COLUMN IF NOT EXISTS latitude double precision,
  ADD COLUMN IF NOT EXISTS longitude double precision,
  ADD COLUMN IF NOT EXISTS radius_meters integer NOT NULL DEFAULT 100;
ALTER TABLE public.tables DROP CONSTRAINT IF EXISTS tables_location_check;
ALTER TABLE public.tables ADD CONSTRAINT tables_location_check CHECK (
  (latitude IS NULL AND longitude IS NULL) OR
  (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
);
ALTER TABLE public.tables DROP CONSTRAINT IF EXISTS tables_radius_check;
ALTER TABLE public.tables ADD CONSTRAINT tables_radius_check CHECK (radius_meters BETWEEN 10 AND 1000);

-- Orders must go through the server action, which checks QR token and location.
-- RLS policies cannot override this table-level privilege restriction.
REVOKE INSERT ON public.orders FROM PUBLIC, anon, authenticated;
GRANT INSERT, SELECT ON public.orders TO service_role;
COMMIT;
