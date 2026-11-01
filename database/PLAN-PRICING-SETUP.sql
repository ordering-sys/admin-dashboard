-- Apply in the Supabase SQL editor after the existing platform database setup.
-- Existing offers remain monthly system plans. No sample prices are inserted.
begin;

alter table public.platform_plans
  add column if not exists price numeric(12,2),
  add column if not exists billing_interval text not null default 'monthly',
  add column if not exists offering_type text not null default 'system';

update public.platform_plans set price = monthly_price where price is null;
alter table public.platform_plans alter column price set not null;
alter table public.platform_plans alter column price set default 0;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_plans'::regclass and conname = 'platform_plan_price_valid') then
    alter table public.platform_plans add constraint platform_plan_price_valid
      check (price >= 0 and price <= 1000000 and price <> 'NaN'::numeric);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_plans'::regclass and conname = 'platform_plan_interval_valid') then
    alter table public.platform_plans add constraint platform_plan_interval_valid check (billing_interval in ('one_time', 'monthly', 'yearly'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_plans'::regclass and conname = 'platform_plan_type_valid') then
    alter table public.platform_plans add constraint platform_plan_type_valid check (offering_type in ('system', 'addon'));
  end if;
end $$;

-- Feed pricing into the existing atomic platform_write transaction. A BEFORE
-- trigger enriches the original row, preserving its ID and existing audit logic.
-- monthly_price stays a monthly equivalent for recurring system plan metrics;
-- a one-time build or optional service never becomes monthly system revenue.
create or replace function public.platform_apply_plan_pricing()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_pricing jsonb;
begin
  v_pricing := nullif(current_setting('ordering.plan_pricing', true), '')::jsonb;
  if v_pricing is not null then
    new.price := (v_pricing->>'price')::numeric;
    new.billing_interval := v_pricing->>'billing_interval';
    new.offering_type := v_pricing->>'offering_type';
  elsif tg_op = 'INSERT' then
    new.price := new.monthly_price;
    new.billing_interval := 'monthly';
    new.offering_type := 'system';
  elsif new.monthly_price is distinct from old.monthly_price then
    if old.billing_interval <> 'monthly' or old.offering_type <> 'system' then
      raise exception 'Use platform_save_priced_plan to edit non-monthly offers';
    end if;
    new.price := new.monthly_price;
  end if;
  new.monthly_price := case
    when new.offering_type <> 'system' then 0
    when new.billing_interval = 'monthly' then new.price
    when new.billing_interval = 'yearly' then round(new.price / 12, 2)
    else 0
  end;
  return new;
end $$;

drop trigger if exists platform_plan_pricing_before_write on public.platform_plans;
create trigger platform_plan_pricing_before_write
before insert or update on public.platform_plans
for each row execute function public.platform_apply_plan_pricing();

create or replace function public.platform_save_priced_plan(p_id uuid, p_data jsonb, p_actor uuid)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_price numeric;
  v_interval text := p_data->>'billing_interval';
  v_type text := p_data->>'offering_type';
  v_previous text := current_setting('ordering.plan_pricing', true);
  v_legacy jsonb;
  v_existing public.platform_plans%rowtype;
begin
  if not exists (select 1 from public.admin_users where id = p_actor and role = 'super_admin' and active is distinct from false) then
    raise exception 'Platform owner required';
  end if;
  if v_interval is null or v_interval not in ('one_time', 'monthly', 'yearly')
     or v_type is null or v_type not in ('system', 'addon') then
    raise exception 'Invalid offer type or payment frequency';
  end if;
  v_price := (p_data->>'price')::numeric;
  if v_price is null or v_price = 'NaN'::numeric or v_price < 0 or v_price > 1000000 or round(v_price, 2) <> v_price then
    raise exception 'Enter a valid USD price with at most two decimal places';
  end if;
  if p_id is not null then
    select * into v_existing from public.platform_plans where id = p_id for update;
    if not found then raise exception 'Plan not found'; end if;
    if (v_existing.billing_interval <> v_interval or v_existing.offering_type <> v_type)
       and exists (select 1 from public.platform_subscriptions where plan_id = p_id) then
      raise exception 'Create a separate offer instead of changing the billing type of an assigned plan';
    end if;
  end if;
  perform set_config('ordering.plan_pricing', jsonb_build_object('price', v_price, 'billing_interval', v_interval, 'offering_type', v_type)::text, true);
  v_legacy := (p_data - 'price' - 'billing_interval' - 'offering_type') || jsonb_build_object('monthly_price',
    case when v_type <> 'system' then 0 when v_interval = 'monthly' then v_price when v_interval = 'yearly' then round(v_price / 12, 2) else 0 end);
  perform public.platform_write(p_entity := 'plans', p_id := p_id, p_data := v_legacy, p_actor := p_actor);
  perform set_config('ordering.plan_pricing', coalesce(v_previous, ''), true);
end $$;

-- These functions are server-only; existing plan RLS policies are unchanged.
revoke all on function public.platform_apply_plan_pricing() from public, anon, authenticated;
revoke all on function public.platform_save_priced_plan(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.platform_apply_plan_pricing() to service_role;
grant execute on function public.platform_save_priced_plan(uuid, jsonb, uuid) to service_role;

commit;
