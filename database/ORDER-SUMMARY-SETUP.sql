-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- One-query order summary for the shop Overview page, so it no longer downloads every order of
-- the last 30 days (1,000 rows per request) on each visit. Same rules as summarizeOrders() in
-- lib/reports.ts; keep the two in step:
--   - days are Cambodia (Asia/Phnom_Penh) calendar days;
--   - every order counts in its day's "orders" and in its status;
--   - only completed orders add to value, average and the top items;
--   - an item counts when quantity > 0 and price is a number; it is keyed by item id, else name.
-- Reports still loads orders itself, because it lists and exports each one.
--
-- Server-only (service role), like the other platform functions. Changes nothing; reads orders.
begin;

-- Number from a JSON value, read the way JavaScript's Number() reads it in summarizeOrders():
-- a number or numeric text; JSON null or blank text is 0; a missing value or other text is null.
create or replace function public.platform_json_number(p_value jsonb)
returns numeric language sql immutable set search_path = public, pg_temp as $$
  select case
    when p_value is null then null
    when jsonb_typeof(p_value) = 'null' then 0
    when jsonb_typeof(p_value) = 'number' then (p_value #>> '{}')::numeric
    when jsonb_typeof(p_value) = 'string' and btrim(p_value #>> '{}') = '' then 0
    when jsonb_typeof(p_value) = 'string' and btrim(p_value #>> '{}') ~ '^-?[0-9]+(\.[0-9]+)?$' then btrim(p_value #>> '{}')::numeric
    else null end
$$;

-- p_from / p_to: the period as instants (p_to exclusive). p_days: number of days to return in "daily".
create or replace function public.platform_order_summary(p_restaurant_id uuid, p_from timestamptz, p_to timestamptz, p_days integer)
returns jsonb language sql stable set search_path = public, pg_temp as $$
  with period as (
    select o.id, o.status::text as status, o.created_at, o.items,
           (o.created_at at time zone 'Asia/Phnom_Penh')::date as day,
           case when o.total is not null then o.total::numeric end as total
    from public.orders o
    where o.restaurant_id = p_restaurant_id and o.created_at >= p_from and o.created_at < p_to
  ),
  days as (
    select ((p_from at time zone 'Asia/Phnom_Penh')::date + i) as day
    from generate_series(0, greatest(p_days, 1) - 1) as i
  ),
  daily as (
    select d.day,
           count(p.id) as orders,
           coalesce(sum(p.total) filter (where p.status = 'completed'), 0) as value
    from days d left join period p on p.day = d.day
    group by d.day
  ),
  lines as (
    select coalesce(nullif(item->>'id', ''), nullif(item->>'name_en', ''), nullif(item->>'name_km', ''), 'Unnamed item · មុខម្ហូបគ្មានឈ្មោះ') as key,
           coalesce(nullif(item->>'name_en', ''), nullif(item->>'name_km', ''), 'Unnamed item · មុខម្ហូបគ្មានឈ្មោះ') as name,
           public.platform_json_number(item->'quantity') as quantity,
           public.platform_json_number(item->'price') as price,
           p.created_at
    from period p, jsonb_array_elements(case when jsonb_typeof(p.items) = 'array' then p.items else '[]'::jsonb end) as item
    where p.status = 'completed'
  ),
  top as (
    select (array_agg(name order by created_at))[1] as name, sum(quantity) as quantity, sum(quantity * price) as value, min(created_at) as first_seen
    from lines where quantity > 0 and price is not null
    group by key
    order by sum(quantity) desc, min(created_at)
    limit 8
  )
  select jsonb_build_object(
    'total_orders', (select count(*) from period),
    'completed_value', (select coalesce(sum(total), 0) from period where status = 'completed'),
    'statuses', jsonb_build_object(
      'pending', (select count(*) from period where status = 'pending'),
      'preparing', (select count(*) from period where status = 'preparing'),
      'ready', (select count(*) from period where status = 'ready'),
      'completed', (select count(*) from period where status = 'completed'),
      'cancelled', (select count(*) from period where status = 'cancelled')),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('date', to_char(day, 'YYYY-MM-DD'), 'orders', orders, 'value', value) order by day), '[]'::jsonb) from daily),
    'top_items', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'quantity', quantity, 'value', value) order by quantity desc, first_seen), '[]'::jsonb) from top)
  )
$$;

revoke all on function public.platform_json_number(jsonb) from public, anon, authenticated;
revoke all on function public.platform_order_summary(uuid, timestamptz, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.platform_json_number(jsonb) to service_role;
grant execute on function public.platform_order_summary(uuid, timestamptz, timestamptz, integer) to service_role;

commit;
