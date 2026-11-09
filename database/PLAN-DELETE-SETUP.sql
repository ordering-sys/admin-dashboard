-- Apply in the Supabase SQL editor after PLAN-PRICING-SETUP.sql.
-- Lets the platform owner permanently delete a plan or add-on from /platform/plans.
--
-- Rules:
-- * Only an active super_admin can delete, and must give a reason.
-- * A plan with ANY subscription record (current or past) cannot be deleted,
--   so billing history stays correct. Archive it instead.
-- * The deleted plan is written to platform_audit_logs first. If the audit row
--   cannot be written, nothing is deleted.
begin;

create or replace function public.platform_delete_plan(p_id uuid, p_actor uuid, p_reason text)
returns void language plpgsql set search_path = public, pg_temp as $$
declare
  v_actor public.admin_users%rowtype;
  v_plan public.platform_plans%rowtype;
  v_entry jsonb;
  v_columns text;
begin
  select * into v_actor from public.admin_users
  where id = p_actor and role = 'super_admin' and active is distinct from false;
  if not found then raise exception 'Platform owner required'; end if;

  if p_reason is null or length(btrim(p_reason)) = 0 or length(p_reason) > 200 then
    raise exception 'Enter a deletion reason (up to 200 characters)';
  end if;

  select * into v_plan from public.platform_plans where id = p_id for update;
  if not found then raise exception 'PLAN_NOT_FOUND'; end if;

  if exists (select 1 from public.platform_subscriptions where plan_id = p_id) then
    raise exception 'PLAN_IN_USE';
  end if;

  -- Audit entry. Only the columns this database's audit table has are written;
  -- id and created_at keep their defaults.
  v_entry := jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_actor.email,
    'entity', 'plans', 'action', 'delete', 'record_id', p_id,
    'reason', btrim(p_reason), 'before_data', to_jsonb(v_plan), 'after_data', null
  );
  select string_agg(quote_ident(column_name::text), ', ') into v_columns
  from information_schema.columns
  where table_schema = 'public' and table_name = 'platform_audit_logs'
    and column_name::text in (select jsonb_object_keys(v_entry));
  if v_columns is null then raise exception 'Audit log table not found'; end if;
  execute format(
    'insert into public.platform_audit_logs (%1$s) select %1$s from jsonb_populate_record(null::public.platform_audit_logs, $1)',
    v_columns
  ) using v_entry;

  delete from public.platform_plans where id = p_id;
end $$;

revoke all on function public.platform_delete_plan(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.platform_delete_plan(uuid, uuid, text) to service_role;

commit;
