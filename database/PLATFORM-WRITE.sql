-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- platform_write(): the one function the super admin pages use to create and update
-- restaurants, plans, subscriptions, support tickets, settings and client admin accounts.
-- It checks the actor is an active super admin, accepts only the listed fields for each
-- entity, and writes the change and a platform_audit_logs entry in one transaction
-- (password_hash is never copied into the audit log).
--
-- This file is a copy of the live definition, taken from the database on 2026-12-05
-- (pg_get_functiondef), so the database can be rebuilt from this folder.
-- It was created before this folder existed; nothing here changes how it works.
-- Plan fields beyond this list (price, billing_interval, card_style, accent, perks) are
-- handled by the PLAN-*-SETUP.sql files, which call this function.
--
-- If you change this function in Supabase, update this file too.
begin;

CREATE OR REPLACE FUNCTION public.platform_write(p_entity text, p_id uuid, p_data jsonb, p_actor uuid, p_reason text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  target_table text; allowed text[]; fields text; projections text; assignments text;
  result_id uuid; before_row jsonb; after_row jsonb; actor_email text;
begin
  select email into actor_email from public.admin_users where id = p_actor and role = 'super_admin' and active = true for share;
  if actor_email is null then raise exception 'Forbidden'; end if;
  case p_entity
    when 'clients' then target_table := 'platform_restaurants'; allowed := array['name','contact_email','status'];
    when 'plans' then target_table := 'platform_plans'; allowed := array['name','monthly_price','staff_limit','table_limit','features','status'];
    when 'subscriptions' then target_table := 'platform_subscriptions'; allowed := array['restaurant_id','plan_id','status','period_end','billing_reference'];
    when 'support' then target_table := 'platform_support_tickets'; allowed := array['restaurant_id','subject','priority','status','notes'];
    when 'settings' then target_table := 'platform_settings'; allowed := array['name','support_email','trial_days','onboarding'];
    when 'accounts' then
      target_table := 'admin_users';
      if p_id is null then
        allowed := array['name','email','password_hash','role','restaurant_id','active'];
        if p_data->>'role' is distinct from 'admin' or p_data->>'restaurant_id' is null then raise exception 'Client admin required'; end if;
      else
        allowed := array['active'];
        if length(trim(p_reason)) = 0 then raise exception 'Reason required'; end if;
      end if;
    else raise exception 'Unknown entity';
  end case;
  if jsonb_typeof(p_data) <> 'object' or p_data = '{}'::jsonb then raise exception 'Invalid payload'; end if;
  if exists (select 1 from jsonb_object_keys(p_data) as keys(key) where not (key = any(allowed))) then raise exception 'Invalid field'; end if;
  if p_entity = 'clients' and p_id is null and exists(select 1 from public.platform_settings where onboarding = 'paused') then raise exception 'Onboarding paused'; end if;
  if p_id is not null then
    execute format('select to_jsonb(t) from public.%I t where id = $1 for update', target_table) into before_row using p_id;
    if before_row is null then raise exception 'Record not found'; end if;
    if p_entity = 'accounts' and before_row->>'role' is distinct from 'admin' then raise exception 'Client admin required'; end if;
  end if;
  select string_agg(format('%I', key), ', '), string_agg(format('r.%I', key), ', '), string_agg(format('%I = r.%I', key, key), ', ')
    into fields, projections, assignments from jsonb_object_keys(p_data) as keys(key);
  if p_id is null then
    execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) r returning id', target_table, fields, projections, target_table)
      into result_id using p_data;
  else
    execute format('update public.%I t set %s%s from jsonb_populate_record(null::public.%I, $1) r where t.id = $2 returning t.id', target_table, assignments, case when p_entity = 'accounts' then '' else ', updated_at = now()' end, target_table)
      into result_id using p_data, p_id;
  end if;
  execute format('select to_jsonb(t) - ''password_hash'' from public.%I t where id = $1', target_table) into after_row using result_id;
  insert into public.platform_audit_logs(actor_id, actor_email, entity, record_id, action, reason, before_data, after_data)
    values (p_actor, actor_email, p_entity, result_id, case when p_id is null then 'created' else 'updated' end, p_reason, before_row - 'password_hash', after_row);
  return result_id;
end;
$function$;

-- Server-only, like the other platform functions: the apps call it with the service role.
revoke all on function public.platform_write(text, uuid, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.platform_write(text, uuid, jsonb, uuid, text) to service_role;

commit;
