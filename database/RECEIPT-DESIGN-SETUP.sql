-- Apply after RECEIPT-QR-SETUP.sql. Run once in the Supabase SQL Editor (as postgres).
-- Lets each restaurant owner design the customer receipt printed from the kitchen display:
--
--   receipt_settings  style, paper width, language, header and footer text, and which parts
--                     show (see lib/receipt.ts). NULL means "use the built-in design".
--   receipt_logo_url  logo printed at the top of the receipt (public HTTPS link in R2).
--
-- The admin server validates every field before saving; these checks are a backstop.
begin;

alter table public.platform_restaurants
  add column if not exists receipt_settings jsonb,
  add column if not exists receipt_logo_url text;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_restaurants'::regclass and conname = 'platform_restaurants_receipt_settings_check') then
    alter table public.platform_restaurants add constraint platform_restaurants_receipt_settings_check
      check (receipt_settings is null or (jsonb_typeof(receipt_settings) = 'object' and pg_column_size(receipt_settings) <= 8192));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_restaurants'::regclass and conname = 'platform_restaurants_receipt_logo_url_check') then
    alter table public.platform_restaurants add constraint platform_restaurants_receipt_logo_url_check
      check (receipt_logo_url is null or (receipt_logo_url ~ '^https://' and char_length(receipt_logo_url) <= 2048));
  end if;
end $$;

commit;
