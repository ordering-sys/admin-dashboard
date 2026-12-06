-- Apply in the Supabase SQL editor (as postgres). Safe to run more than once.
--
-- Notices from the super admin to shop owners and staff (Platform -> Notices). They show as a
-- banner at the top of the shop's admin dashboard. Guests never see them.
--   title_en / title_km   short headline, both languages required
--   body_en / body_km     optional details; both or neither
--   tone                  info | warning | urgent  (owners can hide info and warning, not urgent)
--   audience              all = every shop; chosen = only the shops in platform_notice_restaurants
--   starts_at / ends_at   shown from starts_at until ends_at (no end = until ended or deleted)
--
-- Browsers have no access (RLS on, no policies); the app uses the server-side service role.
-- Creating and editing goes through platform_save_notice(), which checks the super admin, saves the
-- notice and its shop list together, and writes the audit log in the same transaction.
begin;

create table if not exists public.platform_notices (
  id uuid primary key default gen_random_uuid(),
  title_en text not null check (length(btrim(title_en)) between 1 and 100),
  title_km text not null check (length(btrim(title_km)) between 1 and 100),
  body_en text not null default '' check (length(body_en) <= 600),
  body_km text not null default '' check (length(body_km) <= 600),
  tone text not null default 'info' check (tone in ('info', 'warning', 'urgent')),
  audience text not null default 'all' check (audience in ('all', 'chosen')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references public.admin_users(id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id) on delete set null,
  check ((btrim(body_en) = '') = (btrim(body_km) = '')),
  check (ends_at is null or ends_at > starts_at)
);

create table if not exists public.platform_notice_restaurants (
  notice_id uuid not null references public.platform_notices(id) on delete cascade,
  restaurant_id uuid not null references public.platform_restaurants(id) on delete cascade,
  primary key (notice_id, restaurant_id)
);
create index if not exists platform_notice_restaurants_restaurant on public.platform_notice_restaurants (restaurant_id);
create index if not exists platform_notices_window on public.platform_notices (starts_at, ends_at);

alter table public.platform_notices enable row level security;
alter table public.platform_notice_restaurants enable row level security;
revoke all on public.platform_notices from public, anon, authenticated;
revoke all on public.platform_notice_restaurants from public, anon, authenticated;
grant select, insert, update, delete on public.platform_notices to service_role;
grant select, insert, update, delete on public.platform_notice_restaurants to service_role;

-- Create (p_id null) or update a notice and replace its shop list, atomically, with an audit entry.
-- p_data keys: title_en, title_km, body_en, body_km, tone, audience, starts_at, ends_at.
-- Errors: PLATFORM_OWNER_REQUIRED, NOTICE_NOT_FOUND, SHOPS_REQUIRED, UNKNOWN_SHOP (+ the table checks).
create or replace function public.platform_save_notice(p_actor uuid, p_id uuid, p_data jsonb, p_restaurants uuid[])
returns uuid language plpgsql set search_path = public, pg_temp as $$
declare
  v_email text;
  v_id uuid;
  v_before jsonb;
  v_after jsonb;
  v_shops uuid[] := coalesce((select array_agg(distinct x) from unnest(p_restaurants) as x where x is not null), '{}');
begin
  select email into v_email from public.admin_users
  where id = p_actor and role = 'super_admin' and active is distinct from false;
  if not found then raise exception 'PLATFORM_OWNER_REQUIRED'; end if;

  if p_data->>'audience' = 'chosen' then
    if cardinality(v_shops) = 0 then raise exception 'SHOPS_REQUIRED'; end if;
    if exists (select 1 from unnest(v_shops) as x where not exists (select 1 from public.platform_restaurants r where r.id = x)) then
      raise exception 'UNKNOWN_SHOP';
    end if;
  else
    v_shops := '{}';
  end if;

  if p_id is null then
    insert into public.platform_notices (title_en, title_km, body_en, body_km, tone, audience, starts_at, ends_at, created_by, updated_by)
    values (btrim(p_data->>'title_en'), btrim(p_data->>'title_km'), btrim(coalesce(p_data->>'body_en', '')), btrim(coalesce(p_data->>'body_km', '')),
            p_data->>'tone', p_data->>'audience', coalesce((p_data->>'starts_at')::timestamptz, now()), (p_data->>'ends_at')::timestamptz, p_actor, p_actor)
    returning id into v_id;
  else
    select to_jsonb(n) || jsonb_build_object('shops', coalesce((select jsonb_agg(restaurant_id) from public.platform_notice_restaurants where notice_id = n.id), '[]'::jsonb))
      into v_before from public.platform_notices n where n.id = p_id for update;
    if v_before is null then raise exception 'NOTICE_NOT_FOUND'; end if;
    update public.platform_notices set
      title_en = btrim(p_data->>'title_en'), title_km = btrim(p_data->>'title_km'),
      body_en = btrim(coalesce(p_data->>'body_en', '')), body_km = btrim(coalesce(p_data->>'body_km', '')),
      tone = p_data->>'tone', audience = p_data->>'audience',
      starts_at = coalesce((p_data->>'starts_at')::timestamptz, starts_at), ends_at = (p_data->>'ends_at')::timestamptz,
      updated_at = now(), updated_by = p_actor
    where id = p_id returning id into v_id;
    delete from public.platform_notice_restaurants where notice_id = v_id;
  end if;

  insert into public.platform_notice_restaurants (notice_id, restaurant_id) select v_id, x from unnest(v_shops) as x;

  select to_jsonb(n) || jsonb_build_object('shops', to_jsonb(v_shops)) into v_after from public.platform_notices n where n.id = v_id;
  insert into public.platform_audit_logs (actor_id, actor_email, entity, record_id, action, reason, before_data, after_data)
  values (p_actor, v_email, 'notices', v_id, case when p_id is null then 'created' else 'updated' end,
          case when p_id is null then 'Created notice' else 'Edited notice' end,
          jsonb_build_object('name', v_before->>'title_en') || coalesce(v_before - 'title_en', '{}'::jsonb) - 'created_by' - 'updated_by' - 'created_at' - 'updated_at' - 'id',
          jsonb_build_object('name', v_after->>'title_en') || (v_after - 'title_en') - 'created_by' - 'updated_by' - 'created_at' - 'updated_at' - 'id');
  return v_id;
end $$;

revoke all on function public.platform_save_notice(uuid, uuid, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.platform_save_notice(uuid, uuid, jsonb, uuid[]) to service_role;

commit;
