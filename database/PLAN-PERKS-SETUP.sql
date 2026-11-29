-- Apply in the Supabase SQL editor (as postgres) AFTER PLAN-PRICING-SETUP.sql and PLAN-STYLE-SETUP.sql.
--
-- Plan permissions ("perks"): what each plan unlocks for its shops, as ONE list of names:
--   custom_colors        the shop may set its own guest website colours (Colors tab)
--   template:<key>       the shop may switch on that seasonal template, e.g. template:christmas
-- New permissions later need NO database change: the apps just use a new name.
--
-- Changes: adds one column (platform_plans.perks), one trigger, and replaces
-- platform_save_priced_plan (same as PLAN-STYLE-SETUP.sql plus perks). No table is created or dropped.
-- Existing plans get every current permission the first time this runs, so no shop loses a feature.
-- Safe to run more than once.
begin;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'platform_plans' and column_name = 'perks') then
    alter table public.platform_plans add column perks text[] not null default '{}';
    -- One-time grant for plans that existed before permissions.
    update public.platform_plans set perks = array[
      'custom_colors',
      'template:christmas', 'template:khmer_new_year', 'template:chinese_new_year', 'template:new_year', 'template:water_festival'
    ];
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_plans'::regclass and conname = 'platform_plan_perks_valid') then
    alter table public.platform_plans add constraint platform_plan_perks_valid check (
      cardinality(perks) <= 100 and array_to_string(perks, ',') ~ '^([a-z0-9_:]{1,60}(,|$))*$'
    );
  end if;
end $$;

create or replace function public.platform_apply_plan_perks()
returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_perks jsonb;
begin
  v_perks := nullif(current_setting('ordering.plan_perks', true), '')::jsonb;
  if v_perks is not null then
    new.perks := array(select jsonb_array_elements_text(v_perks));
  end if;
  return new;
end $$;

drop trigger if exists platform_plan_perks_before_write on public.platform_plans;
create trigger platform_plan_perks_before_write
before insert or update on public.platform_plans
for each row execute function public.platform_apply_plan_perks();

-- Same as PLAN-STYLE-SETUP.sql, plus `perks` (sent as a comma-separated list). Add-ons unlock nothing.
create or replace function public.platform_save_priced_plan(p_id uuid, p_data jsonb, p_actor uuid)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_price numeric;
  v_interval text := p_data->>'billing_interval';
  v_type text := p_data->>'offering_type';
  v_card_style text := coalesce(p_data->>'card_style', 'standard');
  v_accent text := coalesce(p_data->>'accent', 'amber');
  v_perks text[] := array(select distinct trim(value) from unnest(string_to_array(coalesce(p_data->>'perks', ''), ',')) as value where trim(value) <> '' order by 1);
  v_previous text := current_setting('ordering.plan_pricing', true);
  v_previous_style text := current_setting('ordering.plan_style', true);
  v_previous_perks text := current_setting('ordering.plan_perks', true);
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
  if cardinality(v_perks) > 100 or exists (select 1 from unnest(v_perks) as perk where perk !~ '^[a-z0-9_:]{1,60}$') then
    raise exception 'Invalid plan permissions';
  end if;
  if v_type <> 'system' then v_perks := '{}'; end if;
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
  perform set_config('ordering.plan_perks', to_jsonb(v_perks)::text, true);
  v_legacy := (p_data - 'price' - 'billing_interval' - 'offering_type' - 'card_style' - 'accent' - 'perks') || jsonb_build_object('monthly_price',
    case when v_type <> 'system' then 0 when v_interval = 'monthly' then v_price when v_interval = 'yearly' then round(v_price / 12, 2) else 0 end);
  perform public.platform_write(p_entity := 'plans', p_id := p_id, p_data := v_legacy, p_actor := p_actor);
  perform set_config('ordering.plan_pricing', coalesce(v_previous, ''), true);
  perform set_config('ordering.plan_style', coalesce(v_previous_style, ''), true);
  perform set_config('ordering.plan_perks', coalesce(v_previous_perks, ''), true);
end $$;

revoke all on function public.platform_apply_plan_perks() from public, anon, authenticated;
revoke all on function public.platform_save_priced_plan(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.platform_apply_plan_perks() to service_role;
grant execute on function public.platform_save_priced_plan(uuid, jsonb, uuid) to service_role;

commit;
