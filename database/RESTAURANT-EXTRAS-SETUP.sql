-- Apply in the Supabase SQL editor (as postgres), AFTER BAKONG-PAYMENT-SETUP.sql.
-- Safe to run more than once.
--
-- Extra allowance for one restaurant: tables and staff places on top of its plan,
-- set by the super admin in Clients → Usage (for example a shop that needs 25 tables
-- on a 20-table plan, without making a new plan for it).
--   extra_tables / extra_staff  added to the plan's allowance (0 = none)
--   expires_on                  last day it counts (Cambodia date); null = no end date
--   reason                      why it was given, shown to the super admin
-- No row = no extras. "Remove" deletes the row.
--
-- Extras only add to a CURRENT plan: a shop with no plan, or past its grace period,
-- stays locked whatever its extras are.
--
-- BAKONG-PAYMENT-SETUP.sql creates the same table and function, so the two files can be
-- run in any order, and again, without undoing each other. Keep the two copies identical.
--
-- Also replaces platform_restaurant_plan() with the same signature and output, so the
-- admin app and the guest website pick the extras up with no code change there.
-- The only difference: staff_limit and table_limit now include extras that haven't ended.
-- Browsers have no access (RLS on, no policies). Changes are audited by the app.
begin;

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'platform_subscriptions' and column_name = 'scheduled_plan_id'
  ) then
    raise exception 'Run BAKONG-PAYMENT-SETUP.sql first: this script keeps its version of platform_restaurant_plan().';
  end if;
end $$;

create table if not exists public.platform_restaurant_extras (
  restaurant_id uuid primary key references public.platform_restaurants(id) on delete cascade,
  extra_tables integer not null default 0 check (extra_tables between 0 and 1000),
  extra_staff integer not null default 0 check (extra_staff between 0 and 500),
  expires_on date,
  reason text not null check (length(btrim(reason)) between 1 and 200),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id) on delete set null,
  check (extra_tables > 0 or extra_staff > 0)
);

alter table public.platform_restaurant_extras enable row level security;
revoke all on public.platform_restaurant_extras from public, anon, authenticated;
grant select, insert, update, delete on public.platform_restaurant_extras to service_role;

-- Identical to the copy in BAKONG-PAYMENT-SETUP.sql.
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
         (p.staff_limit + coalesce(x.extra_staff, 0))::integer,
         (p.table_limit + coalesce(x.extra_tables, 0))::integer,
         s.period_end,
         s.status::text,
         (s.period_end - (now() at time zone 'Asia/Phnom_Penh')::date)::integer
  from public.platform_subscriptions s
  join public.platform_plans p on p.id = case
    when s.scheduled_plan_id is not null and s.scheduled_from <= (now() at time zone 'Asia/Phnom_Penh')::date
    then s.scheduled_plan_id else s.plan_id end
  left join public.platform_restaurant_extras x
    on x.restaurant_id = s.restaurant_id
   and (x.expires_on is null or x.expires_on >= (now() at time zone 'Asia/Phnom_Penh')::date)
  where s.restaurant_id = p_restaurant_id
    and s.status in ('trial', 'active')
    and p.offering_type = 'system'
    and s.period_end >= (now() at time zone 'Asia/Phnom_Penh')::date - 3
  order by s.period_end desc
  limit 1
$$;

revoke all on function public.platform_restaurant_plan(uuid) from public, anon, authenticated;
grant execute on function public.platform_restaurant_plan(uuid) to service_role;

commit;
