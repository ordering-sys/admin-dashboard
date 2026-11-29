-- Apply in the Supabase SQL editor (as postgres) AFTER PLAN-PRICING-SETUP.sql.
-- Lets the platform owner choose how each plan card looks on the public Plans page:
--   card_style  'standard' | 'popular' (highlighted, "Most popular" badge) | 'premium' (dark card)
--   accent      one colour from a fixed palette (no free-form CSS reaches the public site)
--
-- Same pattern as PLAN-PRICING-SETUP.sql: platform_save_priced_plan passes the style through a
-- transaction-local setting to a BEFORE trigger, so platform_write and its audit log are unchanged.
-- Safe to run more than once. The apps keep working before it is applied (style is skipped).
begin;

alter table public.platform_plans
  add column if not exists card_style text not null default 'standard',
  add column if not exists accent text not null default 'amber';

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_plans'::regclass and conname = 'platform_plan_card_style_valid') then
    alter table public.platform_plans add constraint platform_plan_card_style_valid check (card_style in ('standard', 'popular', 'premium'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_plans'::regclass and conname = 'platform_plan_accent_valid') then
    alter table public.platform_plans add constraint platform_plan_accent_valid check (accent in ('amber', 'teal', 'rose', 'violet', 'sky', 'slate'));
  end if;
end $$;

create or replace function public.platform_apply_plan_style()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_style jsonb;
begin
  v_style := nullif(current_setting('ordering.plan_style', true), '')::jsonb;
  if v_style is not null then
    new.card_style := v_style->>'card_style';
    new.accent := v_style->>'accent';
  end if;
  return new;
end $$;

drop trigger if exists platform_plan_style_before_write on public.platform_plans;
create trigger platform_plan_style_before_write
before insert or update on public.platform_plans
for each row execute function public.platform_apply_plan_style();

-- Same as PLAN-PRICING-SETUP.sql, plus: validates card_style/accent, hands them to the trigger,
-- and keeps them out of the data passed to platform_write.
create or replace function public.platform_save_priced_plan(p_id uuid, p_data jsonb, p_actor uuid)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_price numeric;
  v_interval text := p_data->>'billing_interval';
  v_type text := p_data->>'offering_type';
  v_card_style text := coalesce(p_data->>'card_style', 'standard');
  v_accent text := coalesce(p_data->>'accent', 'amber');
  v_previous text := current_setting('ordering.plan_pricing', true);
  v_previous_style text := current_setting('ordering.plan_style', true);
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
  if v_card_style not in ('standard', 'popular', 'premium') or v_accent not in ('amber', 'teal', 'rose', 'violet', 'sky', 'slate') then
    raise exception 'Invalid card style or colour';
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
  perform set_config('ordering.plan_style', jsonb_build_object('card_style', v_card_style, 'accent', v_accent)::text, true);
  v_legacy := (p_data - 'price' - 'billing_interval' - 'offering_type' - 'card_style' - 'accent') || jsonb_build_object('monthly_price',
    case when v_type <> 'system' then 0 when v_interval = 'monthly' then v_price when v_interval = 'yearly' then round(v_price / 12, 2) else 0 end);
  perform public.platform_write(p_entity := 'plans', p_id := p_id, p_data := v_legacy, p_actor := p_actor);
  perform set_config('ordering.plan_pricing', coalesce(v_previous, ''), true);
  perform set_config('ordering.plan_style', coalesce(v_previous_style, ''), true);
end $$;

revoke all on function public.platform_apply_plan_style() from public, anon, authenticated;
revoke all on function public.platform_save_priced_plan(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.platform_apply_plan_style() to service_role;
grant execute on function public.platform_save_priced_plan(uuid, jsonb, uuid) to service_role;

commit;
