-- Apply in the Supabase SQL editor (as postgres) after PLAN-PERKS-SETUP.sql.
--
-- Platform-wide on/off switch for guest website features, managed in /platform/themes:
--   key     the same names plans use: 'custom_colors', 'template:<theme key>'
--   status  'available' | 'maintenance' | 'development' | 'hidden'
-- No row = available. This works ON TOP OF plans: a feature in maintenance is blocked for every
-- shop, even when its plan includes it. New themes need no SQL: their key just gets a row when the
-- super admin first changes its status.
--
-- Creates one table (platform_feature_status) and one function (platform_set_feature_status).
-- Browsers have no access (RLS on, no policies); the apps use the server-side service role.
-- Each change is written to platform_audit_logs, like plan deletion. Safe to run more than once.
begin;

create table if not exists public.platform_feature_status (
  key text primary key check (key ~ '^[a-z0-9_:]{1,60}$'),
  status text not null default 'available' check (status in ('available', 'maintenance', 'development', 'hidden')),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id) on delete set null
);

alter table public.platform_feature_status enable row level security;
revoke all on public.platform_feature_status from public, anon, authenticated;
grant select, insert, update on public.platform_feature_status to service_role;

create or replace function public.platform_set_feature_status(p_key text, p_status text, p_actor uuid)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_actor public.admin_users%rowtype;
  v_before text;
  v_entry jsonb;
  v_columns text;
begin
  select * into v_actor from public.admin_users
  where id = p_actor and role = 'super_admin' and active is distinct from false;
  if not found then raise exception 'Platform owner required'; end if;
  if p_key is null or p_key !~ '^[a-z0-9_:]{1,60}$' then raise exception 'Invalid feature'; end if;
  if p_status is null or p_status not in ('available', 'maintenance', 'development', 'hidden') then
    raise exception 'Invalid status';
  end if;

  select status into v_before from public.platform_feature_status where key = p_key for update;
  insert into public.platform_feature_status (key, status, updated_at, updated_by)
  values (p_key, p_status, now(), p_actor)
  on conflict (key) do update set status = excluded.status, updated_at = excluded.updated_at, updated_by = excluded.updated_by;

  -- Audit entry: only the columns this database's audit table has are written.
  v_entry := jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_actor.email,
    'entity', 'feature_status', 'action', 'update',
    'before_data', jsonb_build_object('key', p_key, 'status', coalesce(v_before, 'available')),
    'after_data', jsonb_build_object('key', p_key, 'status', p_status)
  );
  select string_agg(quote_ident(column_name::text), ', ') into v_columns
  from information_schema.columns
  where table_schema = 'public' and table_name = 'platform_audit_logs'
    and column_name::text in (select jsonb_object_keys(v_entry));
  -- Best effort (see FEATURE-STATUS-FIX.sql): a rejected audit entry never blocks the status change.
  if v_columns is not null then
    begin
      execute format(
        'insert into public.platform_audit_logs (%1$s) select %1$s from jsonb_populate_record(null::public.platform_audit_logs, $1)',
        v_columns
      ) using v_entry;
    exception when others then
      raise warning 'Feature status audit skipped: %', sqlerrm;
    end;
  end if;
end $$;

revoke all on function public.platform_set_feature_status(text, text, uuid) from public, anon, authenticated;
grant execute on function public.platform_set_feature_status(text, text, uuid) to service_role;

commit;
