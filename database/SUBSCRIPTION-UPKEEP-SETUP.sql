-- Apply in the Supabase SQL editor (as postgres) after BAKONG-PAYMENT-SETUP.sql. Safe to run more than once.
--
-- Daily subscription upkeep. It runs by itself once a day, the first time anyone opens the admin that
-- day (no secret needed), at 08:05 by pg_cron as a backup (end of file), and whenever the super admin
-- opens Platform -> Revenue:
--   1. A booked cheaper plan whose start date has come becomes the subscription's plan (the shop
--      already gets its limits on that date through platform_restaurant_plan(); this makes the
--      record say so too, and the booking is cleared).
--   2. A trial or active subscription whose grace period is over (period end + 3 days, the same
--      3 days as platform_restaurant_plan()) is marked past_due. The shop is already locked by then;
--      this only makes the status true. Paying again works as before (it is quoted as "new").
-- Each change is written to the audit log. Reminders (7, 3, 1 days before the end, and once after it)
-- are claimed in platform_subscription_reminders so each one is sent once per billing period.
-- Server-only (service role).
begin;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public'
                 and table_name = 'platform_subscriptions' and column_name = 'scheduled_plan_id') then
    raise exception 'Run BAKONG-PAYMENT-SETUP.sql first (platform_subscriptions.scheduled_plan_id is missing).';
  end if;
end $$;

create table if not exists public.platform_subscription_reminders (
  subscription_id uuid not null references public.platform_subscriptions(id) on delete cascade,
  period_end      date not null,
  stage           text not null check (stage in ('7d', '3d', '1d', 'ended')),
  sent_at         timestamptz not null default now(),
  primary key (subscription_id, period_end, stage)
);
alter table public.platform_subscription_reminders enable row level security;
revoke all on table public.platform_subscription_reminders from public, anon, authenticated;
grant select, insert, delete on table public.platform_subscription_reminders to service_role;

-- Returns {"plans_switched": n, "marked_past_due": n}. p_actor: the super admin who triggered it, or null (daily job).
create or replace function public.platform_subscription_upkeep(p_actor uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
  v_email text;
  v_row   record;
  v_switched integer := 0;
  v_ended integer := 0;
begin
  -- One run at a time; a second caller waits and then finds nothing left to do.
  perform pg_advisory_xact_lock(hashtext('platform_subscription_upkeep'));
  if p_actor is not null then select email into v_email from public.admin_users where id = p_actor; end if;

  for v_row in
    select s.id, s.plan_id, s.scheduled_plan_id, s.scheduled_from, s.status, s.period_end
    from public.platform_subscriptions s
    where s.scheduled_plan_id is not null and s.scheduled_from <= v_today and s.status in ('trial', 'active')
    for update
  loop
    update public.platform_subscriptions set plan_id = v_row.scheduled_plan_id, scheduled_plan_id = null, scheduled_from = null
     where id = v_row.id;
    v_switched := v_switched + 1;
    perform public.platform_audit_best_effort(jsonb_build_object(
      'actor_id', p_actor, 'actor_email', coalesce(v_email, 'system (daily upkeep)'), 'entity', 'subscriptions', 'record_id', v_row.id,
      'action', 'updated', 'reason', 'Booked plan started on ' || v_row.scheduled_from,
      'before_data', jsonb_build_object('plan_id', v_row.plan_id, 'scheduled_plan_id', v_row.scheduled_plan_id, 'scheduled_from', v_row.scheduled_from),
      'after_data', jsonb_build_object('plan_id', v_row.scheduled_plan_id, 'scheduled_plan_id', null, 'scheduled_from', null)));
  end loop;

  for v_row in
    select s.id, s.status, s.period_end
    from public.platform_subscriptions s
    where s.status in ('trial', 'active') and s.period_end < v_today - 3
    for update
  loop
    update public.platform_subscriptions set status = 'past_due' where id = v_row.id;
    v_ended := v_ended + 1;
    perform public.platform_audit_best_effort(jsonb_build_object(
      'actor_id', p_actor, 'actor_email', coalesce(v_email, 'system (daily upkeep)'), 'entity', 'subscriptions', 'record_id', v_row.id,
      'action', 'updated', 'reason', 'Ended ' || v_row.period_end || '; 3-day grace period over',
      'before_data', jsonb_build_object('status', v_row.status, 'period_end', v_row.period_end),
      'after_data', jsonb_build_object('status', 'past_due', 'period_end', v_row.period_end)));
  end loop;

  return jsonb_build_object('plans_switched', v_switched, 'marked_past_due', v_ended);
end $$;

-- Reminders due today, one per shop: the most urgent stage not yet sent for this billing period.
-- Only system plans; a shop that already has a later subscription is skipped.
create or replace function public.platform_due_reminders()
returns table (subscription_id uuid, restaurant_id uuid, restaurant_name text, plan_name text, period_end date, days_left integer, stage text)
language sql stable security definer set search_path = public, pg_temp as $$
  with today as (select (now() at time zone 'Asia/Phnom_Penh')::date as d),
  current_subs as (
    select distinct on (s.restaurant_id) s.id, s.restaurant_id, s.plan_id, s.scheduled_plan_id, s.scheduled_from, s.period_end
    from public.platform_subscriptions s
    join public.platform_plans p on p.id = s.plan_id and p.offering_type = 'system'
    where s.status in ('trial', 'active')
    order by s.restaurant_id, s.period_end desc
  ),
  staged as (
    select c.*, (c.period_end - t.d)::integer as days_left,
           case when c.period_end < t.d then 'ended'
                when c.period_end - t.d <= 1 then '1d'
                when c.period_end - t.d <= 3 then '3d'
                else '7d' end as stage
    from current_subs c, today t
    where c.period_end - t.d <= 7 and c.period_end >= t.d - 3
  )
  select st.id, st.restaurant_id, r.name::text, p.name::text, st.period_end, st.days_left, st.stage
  from staged st
  join public.platform_restaurants r on r.id = st.restaurant_id
  join public.platform_plans p on p.id = coalesce(st.scheduled_plan_id, st.plan_id)
  where r.status = 'active'
    and not exists (select 1 from public.platform_subscription_reminders m
                    where m.subscription_id = st.id and m.period_end = st.period_end
                      and (m.stage = st.stage
                           -- an earlier, more urgent stage already went out (e.g. a missed day)
                           or array_position(array['7d','3d','1d','ended'], m.stage) > array_position(array['7d','3d','1d','ended'], st.stage)))
  order by st.period_end
$$;

-- Claim a reminder before sending it. False when another run already claimed it.
create or replace function public.platform_claim_reminder(p_subscription_id uuid, p_period_end date, p_stage text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.platform_subscription_reminders (subscription_id, period_end, stage)
  values (p_subscription_id, p_period_end, p_stage) on conflict do nothing;
  return found;
end $$;

-- Give a claim back when Telegram could not deliver, so the next run tries again.
create or replace function public.platform_release_reminder(p_subscription_id uuid, p_period_end date, p_stage text)
returns void language sql security definer set search_path = public, pg_temp as $$
  delete from public.platform_subscription_reminders
   where subscription_id = p_subscription_id and period_end = p_period_end and stage = p_stage
$$;
revoke all on function public.platform_release_reminder(uuid, date, text) from public, anon, authenticated;
grant execute on function public.platform_release_reminder(uuid, date, text) to service_role;

-- The daily run needs no scheduler: the app calls this when someone opens the admin, and only the
-- first caller of each Cambodia day gets true and does the work.
create table if not exists public.platform_daily_jobs (
  job    text not null check (length(job) between 1 and 60),
  run_on date not null,
  ran_at timestamptz not null default now(),
  primary key (job, run_on)
);
alter table public.platform_daily_jobs enable row level security;
revoke all on table public.platform_daily_jobs from public, anon, authenticated;
grant select, insert, delete on table public.platform_daily_jobs to service_role;

create or replace function public.platform_claim_daily_job(p_job text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.platform_daily_jobs (job, run_on)
  values (p_job, (now() at time zone 'Asia/Phnom_Penh')::date) on conflict do nothing;
  return found;
end $$;

revoke all on function public.platform_claim_daily_job(text) from public, anon, authenticated;
grant execute on function public.platform_claim_daily_job(text) to service_role;
revoke all on function public.platform_subscription_upkeep(uuid) from public, anon, authenticated;
revoke all on function public.platform_due_reminders() from public, anon, authenticated;
revoke all on function public.platform_claim_reminder(uuid, date, text) from public, anon, authenticated;
grant execute on function public.platform_subscription_upkeep(uuid) to service_role;
grant execute on function public.platform_due_reminders() to service_role;
grant execute on function public.platform_claim_reminder(uuid, date, text) to service_role;

commit;

-- Backup schedule inside Supabase (pg_cron): status upkeep every day at 08:05 Cambodia time (01:05 UTC),
-- even on a day nobody opens the admin. Reminders need Telegram, so they stay with the app's daily run.
-- Optional: if pg_cron can't be turned on here, this only prints a notice; everything above still works.
do $cron$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron not available (%). Skipped the backup schedule; the app still runs the upkeep daily.', sqlerrm;
    return;
  end;
  perform cron.schedule('platform-subscription-upkeep', '5 1 * * *', 'select public.platform_subscription_upkeep(null)');
exception when others then
  raise notice 'Could not schedule the backup upkeep (%). The app still runs it daily.', sqlerrm;
end $cron$;
