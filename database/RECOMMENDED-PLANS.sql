-- Creates the Starter / Standard / Pro monthly plans.
-- Run once in the Supabase SQL editor, after PLAN-PRICING-SETUP.sql.
-- Uses the same save function as /platform/plans, so the audit log records it.
-- Plans are published (status = active) right away. Edit or archive them later
-- in /platform/plans.
do $$
declare
  v_owner uuid;
begin
  select id into v_owner from public.admin_users
  where role = 'super_admin' and active is distinct from false
  order by created_at limit 1;
  if v_owner is null then
    raise exception 'No active super_admin account found.';
  end if;

  if exists (select 1 from public.platform_plans where name in ('Starter', 'Standard', 'Pro')) then
    raise exception 'A plan named Starter, Standard or Pro already exists. Edit it in /platform/plans instead.';
  end if;

  perform public.platform_save_priced_plan(null, jsonb_build_object(
    'name', 'Starter',
    'offering_type', 'system',
    'billing_interval', 'monthly',
    'price', 15,
    'table_limit', 10,
    'staff_limit', 3,
    'status', 'active',
    'features', concat_ws(E'\n',
      'For small cafés and street-side shops',
      'QR table ordering with live order tracking',
      'Menu management (photos, options, sugar level)',
      'Kitchen display screen',
      'Telegram order alerts',
      'Khmer and English',
      'GPS check stops fake orders from outside the shop',
      'Sales reports',
      'Telegram support, reply within 24 hours',
      'Online staff training')
  ), v_owner);

  perform public.platform_save_priced_plan(null, jsonb_build_object(
    'name', 'Standard',
    'offering_type', 'system',
    'billing_interval', 'monthly',
    'price', 29,
    'table_limit', 25,
    'staff_limit', 8,
    'status', 'active',
    'features', concat_ws(E'\n',
      'Most popular: for most cafés and restaurants',
      'Everything in Starter',
      'Your payment QR (e.g. KHQR) printed on receipts',
      'Guest Wi-Fi via QR',
      'Shop page with about, map, hours and contact',
      '1 menu update done by us every month',
      'Telegram support, same-day reply',
      'Online staff training')
  ), v_owner);

  perform public.platform_save_priced_plan(null, jsonb_build_object(
    'name', 'Pro',
    'offering_type', 'system',
    'billing_interval', 'monthly',
    'price', 49,
    'table_limit', 60,
    'staff_limit', 20,
    'status', 'active',
    'features', concat_ws(E'\n',
      'For busy and large restaurants',
      'Everything in Standard',
      'Unlimited menu updates done by us',
      'Priority support by Telegram and phone',
      'On-site help when needed',
      'On-site staff training')
  ), v_owner);
end $$;

-- Check the result:
select name, price, billing_interval, table_limit, staff_limit, status
from public.platform_plans
where name in ('Starter', 'Standard', 'Pro')
order by price;
