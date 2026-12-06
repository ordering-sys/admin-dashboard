-- Apply in the Supabase SQL editor (as postgres) after BAKONG-PAYMENT-SETUP.sql and
-- SUBSCRIPTION-UPKEEP-SETUP.sql. Safe to run more than once.
--
-- Three platform tools, each optional until this runs (the app hides or explains them before then):
--   1. Health page (Platform -> Health): Telegram messages that could not be delivered are kept
--      for 30 days, and platform_health() reports the pg_cron backup run.
--   2. Super admin roles (Platform -> My account): admin_users.platform_role. Empty or 'owner' = full
--      control (every existing super admin stays an owner); 'support' = a helper who can look at
--      everything, view a shop and sign people out, but changes nothing about money, plans or settings.
--   3. Shop data delete (Clients -> Delete shop data): platform_delete_restaurant() erases a
--      suspended shop's menu, tables, orders, accounts and settings in one transaction. Payments and
--      subscriptions are kept as billing records, under a "Deleted shop" name, and the audit log
--      keeps who did it and why. Export the data first (Clients -> Export data).
-- Server-only (service role).
begin;

do $$ begin
  if to_regprocedure('public.platform_audit_best_effort(jsonb)') is null then
    raise exception 'Run BAKONG-PAYMENT-SETUP.sql first (platform_audit_best_effort is missing).';
  end if;
end $$;

-- 1. Health ------------------------------------------------------------------------------------

create table if not exists public.platform_delivery_failures (
  id            bigint generated always as identity primary key,
  restaurant_id uuid references public.platform_restaurants(id) on delete cascade,
  channel       text not null default 'telegram' check (channel in ('telegram')),
  source        text not null check (length(source) between 1 and 40),
  detail        text check (detail is null or length(detail) <= 300),
  created_at    timestamptz not null default now()
);
create index if not exists platform_delivery_failures_created_idx on public.platform_delivery_failures (created_at desc);
alter table public.platform_delivery_failures enable row level security;
revoke all on table public.platform_delivery_failures from public, anon, authenticated;
grant select, insert, delete on table public.platform_delivery_failures to service_role;

-- {"cron": {"scheduled": bool, "last_run_at", "last_status", "last_message"} | null, "pruned": n}.
-- Also removes delivery failures older than 30 days, so the table stays small.
create or replace function public.platform_health()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_cron jsonb := null;
  v_pruned integer;
begin
  delete from public.platform_delivery_failures where created_at < now() - interval '30 days';
  get diagnostics v_pruned = row_count;
  begin
    execute $q$
      select jsonb_build_object(
        'scheduled', exists (select 1 from cron.job where jobname = 'platform-subscription-upkeep'),
        'last_run_at', r.start_time, 'last_status', r.status, 'last_message', left(r.return_message, 200))
      from (select 1) one
      left join lateral (
        select d.start_time, d.status, d.return_message
        from cron.job_run_details d join cron.job j on j.jobid = d.jobid
        where j.jobname = 'platform-subscription-upkeep'
        order by d.start_time desc limit 1) r on true
    $q$ into v_cron;
  exception when others then
    v_cron := null; -- pg_cron not installed here
  end;
  return jsonb_build_object('cron', v_cron, 'pruned', v_pruned);
end $$;
revoke all on function public.platform_health() from public, anon, authenticated;
grant execute on function public.platform_health() to service_role;

-- 2. Super admin roles -------------------------------------------------------------------------

alter table public.admin_users add column if not exists platform_role text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'admin_users_platform_role_check') then
    alter table public.admin_users add constraint admin_users_platform_role_check
      check (platform_role is null or platform_role in ('owner', 'support'));
  end if;
end $$;
comment on column public.admin_users.platform_role is
  'Super admins only: null or owner = full control; support = helper (view, view as shop, sign out).';

-- 3. Shop data delete --------------------------------------------------------------------------

alter table public.platform_restaurants add column if not exists deleted_at timestamptz;

-- Returns {"rows_deleted": n, "accounts_deleted": n}. Refuses unless the actor is an active owner
-- (not support), the shop is suspended and not yet deleted, and p_confirm_name is its exact name.
create or replace function public.platform_delete_restaurant(p_restaurant_id uuid, p_actor uuid, p_confirm_name text, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_actor  record;
  v_shop   record;
  v_users  uuid[];
  v_fk     record;
  v_table  text;
  v_left   text[];
  v_next   text[];
  v_rows   bigint := 0;
  v_count  bigint;
  v_pass   integer := 0;
  v_set    text;
begin
  select id, email into v_actor from public.admin_users
   where id = p_actor and role = 'super_admin' and active is distinct from false
     and coalesce(platform_role, 'owner') = 'owner';
  if not found then raise exception 'Only a platform owner can delete shop data.' using errcode = '42501'; end if;
  if length(coalesce(trim(p_reason), '')) not between 1 and 200 then raise exception 'A reason is required.' using errcode = '22023'; end if;

  select id, name, status, deleted_at into v_shop from public.platform_restaurants where id = p_restaurant_id for update;
  if not found then raise exception 'Restaurant not found.' using errcode = 'P0002'; end if;
  if v_shop.deleted_at is not null then raise exception 'This shop''s data was already deleted.' using errcode = '22023'; end if;
  if v_shop.status <> 'suspended' then raise exception 'Suspend the shop before deleting its data.' using errcode = '22023'; end if;
  if trim(coalesce(p_confirm_name, '')) <> trim(v_shop.name) then raise exception 'The name typed does not match the shop.' using errcode = '22023'; end if;

  select coalesce(array_agg(id), '{}') into v_users from public.admin_users
   where restaurant_id = p_restaurant_id and role <> 'super_admin';

  -- Keep billing records that point at the shop's accounts: clear the link instead.
  for v_fk in
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.admin_users'::regclass and array_length(c.conkey, 1) = 1
      and not a.attnotnull and c.conrelid <> 'public.admin_users'::regclass
  loop
    execute format('update %s set %I = null where %I = any($1)', v_fk.tbl, v_fk.col, v_fk.col) using v_users;
  end loop;

  -- Every other table with this shop's rows, except the billing records kept on purpose. Tables
  -- that depend on each other (orders -> tables) are retried until nothing is left.
  select array_agg(format('%I.%I', c.table_schema, c.table_name)) into v_left
  from information_schema.columns c
  join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
  where c.table_schema = 'public' and c.column_name = 'restaurant_id'
    and c.table_name not in ('platform_restaurants', 'platform_payments', 'platform_subscriptions', 'admin_users');
  while coalesce(array_length(v_left, 1), 0) > 0 and v_pass < 6 loop
    v_pass := v_pass + 1;
    v_next := '{}';
    foreach v_table in array v_left loop
      begin
        execute format('delete from %s where restaurant_id = $1', v_table) using p_restaurant_id;
        get diagnostics v_count = row_count;
        v_rows := v_rows + v_count;
      exception when foreign_key_violation then
        v_next := v_next || v_table;
      end;
    end loop;
    v_left := v_next;
  end loop;
  if coalesce(array_length(v_left, 1), 0) > 0 then
    raise exception 'Could not delete rows in: %', array_to_string(v_left, ', ');
  end if;

  delete from public.admin_users where id = any(v_users);

  update public.platform_subscriptions set status = 'cancelled', scheduled_plan_id = null, scheduled_from = null
   where restaurant_id = p_restaurant_id and status in ('trial', 'active', 'past_due');

  -- Clear every optional text detail on the shop (address, phone, images, domains, chat ids...).
  select string_agg(format('%I = null', column_name), ', ') into v_set
  from information_schema.columns
  where table_schema = 'public' and table_name = 'platform_restaurants' and is_nullable = 'YES'
    and column_name not in ('deleted_at') and data_type in ('text', 'character varying', 'jsonb', 'json', 'ARRAY');
  if v_set is not null then
    execute format('update public.platform_restaurants set %s where id = $1', v_set) using p_restaurant_id;
  end if;
  update public.platform_restaurants
     set name = 'Deleted shop ' || left(id::text, 8), status = 'suspended', operations_enabled = false, deleted_at = now()
   where id = p_restaurant_id;
  begin
    update public.platform_restaurants set contact_email = 'deleted-' || left(id::text, 8) || '@deleted.invalid' where id = p_restaurant_id;
  exception when others then null; -- a stricter email rule: leave the address as it is
  end;

  perform public.platform_audit_best_effort(jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_actor.email, 'entity', 'clients', 'record_id', p_restaurant_id,
    'action', 'deleted', 'reason', trim(p_reason),
    'before_data', jsonb_build_object('name', v_shop.name, 'status', v_shop.status),
    'after_data', jsonb_build_object('data_deleted', true, 'rows_deleted', v_rows, 'accounts_deleted', coalesce(array_length(v_users, 1), 0))));

  return jsonb_build_object('rows_deleted', v_rows, 'accounts_deleted', coalesce(array_length(v_users, 1), 0));
end $$;
revoke all on function public.platform_delete_restaurant(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.platform_delete_restaurant(uuid, uuid, text, text) to service_role;

commit;
