-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- Per-restaurant admin dashboard address, set by the super admin in /platform/clients:
--   a free name like kopihouse.admin.joubknea.com, or the restaurant's own domain like admin.kopihouse.com.
-- On that address only the restaurant's own staff can sign in (super admins use admin.joubknea.com).
-- Each change is written to platform_audit_logs.
begin;

alter table public.platform_restaurants add column if not exists admin_custom_domain text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'platform_restaurants_admin_custom_domain_format') then
    alter table public.platform_restaurants add constraint platform_restaurants_admin_custom_domain_format
      check (admin_custom_domain is null or admin_custom_domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$');
  end if;
end $$;

create unique index if not exists platform_restaurants_admin_custom_domain_key
  on public.platform_restaurants (admin_custom_domain) where admin_custom_domain is not null;

create or replace function public.platform_set_admin_domain(p_restaurant uuid, p_domain text, p_actor uuid)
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

  select admin_custom_domain into v_before from public.platform_restaurants where id = p_restaurant for update;
  if not found then raise exception 'Restaurant not found'; end if;
  update public.platform_restaurants set admin_custom_domain = p_domain where id = p_restaurant;

  v_entry := jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_actor.email,
    'entity', 'admin_domain', 'action', 'update', 'record_id', p_restaurant,
    'before_data', jsonb_build_object('admin_custom_domain', v_before),
    'after_data', jsonb_build_object('admin_custom_domain', p_domain)
  );
  select string_agg(quote_ident(column_name::text), ', ') into v_columns
  from information_schema.columns
  where table_schema = 'public' and table_name = 'platform_audit_logs'
    and column_name::text in (select jsonb_object_keys(v_entry));
  if v_columns is not null then
    begin
      execute format(
        'insert into public.platform_audit_logs (%1$s) select %1$s from jsonb_populate_record(null::public.platform_audit_logs, $1)',
        v_columns
      ) using v_entry;
    exception when others then
      raise warning 'Admin domain audit skipped: %', sqlerrm;
    end;
  end if;
end $$;

revoke all on function public.platform_set_admin_domain(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.platform_set_admin_domain(uuid, text, uuid) to service_role;

commit;
