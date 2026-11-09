-- Apply after PLATFORM-SETUP.sql.
-- Adds receipt_qr_url to platform_restaurants so each restaurant can attach
-- a custom QR code image that prints on kitchen tickets.
-- Run once in the Supabase SQL Editor.
begin;

alter table public.platform_restaurants
  add column if not exists receipt_qr_url text check (
    receipt_qr_url is null or (
      length(receipt_qr_url) <= 2048 and
      receipt_qr_url like 'https://%'
    )
  );

commit;
