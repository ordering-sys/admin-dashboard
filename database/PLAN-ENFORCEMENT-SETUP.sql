-- Apply in the Supabase SQL editor after PLAN-PRICING-SETUP.sql.
-- IMPORTANT: apply this BEFORE deploying the matching app code. Without this
-- function, the apps cannot verify subscriptions and every shop is locked.
--
-- Returns the restaurant's current system plan, or no row when the
-- subscription has ended. A subscription keeps working for 3 days after
-- period_end (grace period) so a late payment does not stop a shop overnight.
begin;

create or replace function public.platform_restaurant_plan(p_restaurant_id uuid)
returns table (
  plan_id uuid,
  plan_name text,
  staff_limit integer,
  table_limit integer,
  period_end date,
  status text,
  days_left integer
)
language sql stable set search_path = public, pg_temp as $$
  select p.id,
         p.name::text,
         p.staff_limit::integer,
         p.table_limit::integer,
         s.period_end,
         s.status::text,
         (s.period_end - (now() at time zone 'Asia/Phnom_Penh')::date)::integer
  from public.platform_subscriptions s
  join public.platform_plans p on p.id = s.plan_id
  where s.restaurant_id = p_restaurant_id
    and s.status in ('trial', 'active')
    and p.offering_type = 'system'
    and s.period_end >= (now() at time zone 'Asia/Phnom_Penh')::date - 3
  order by s.period_end desc
  limit 1
$$;

-- Server-only, like the other platform functions.
revoke all on function public.platform_restaurant_plan(uuid) from public, anon, authenticated;
grant execute on function public.platform_restaurant_plan(uuid) to service_role;

commit;
