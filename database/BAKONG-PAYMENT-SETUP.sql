-- Apply in the Supabase SQL editor (as postgres) after PLAN-PRICING-SETUP.sql
-- and PLAN-ENFORCEMENT-SETUP.sql. Safe to run more than once.
-- IMPORTANT: this replaces platform_restaurant_plan() (same signature and
-- output) so it understands scheduled downgrades. Apply it BEFORE deploying the
-- matching app code.
--
-- Bakong KHQR plan payments: a shop owner pays the platform for a monthly or
-- yearly system plan. Billing rules (same as common SaaS billing):
--   renew      same plan; full price; starts the day after the current period ends
--   upgrade    pricier plan; starts today; unused days of the paid plan are credited
--   downgrade  cheaper plan, or yearly -> monthly: BOOKED for free (nothing paid now); the
--              current plan runs to its end, then the booked plan starts. The owner pays
--              for it as a renewal, and can undo the booking until that renewal is paid.
--   new        trial or ended subscription; full price; starts today
-- Prices are worked out here, never in the browser. Server-only throughout.
begin;

-- 1. Scheduled downgrade on the subscription --------------------------------
alter table public.platform_subscriptions
  add column if not exists scheduled_plan_id uuid references public.platform_plans(id) on delete restrict,
  add column if not exists scheduled_from date;

do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.platform_subscriptions'::regclass and conname = 'platform_subscription_schedule_pair') then
    alter table public.platform_subscriptions add constraint platform_subscription_schedule_pair
      check ((scheduled_plan_id is null) = (scheduled_from is null));
  end if;
end $$;

-- A manual plan change by the platform owner cancels any scheduled downgrade.
create or replace function public.platform_clear_plan_schedule()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.plan_id is distinct from old.plan_id then
    new.scheduled_plan_id := null;
    new.scheduled_from := null;
  end if;
  return new;
end $$;

drop trigger if exists platform_subscription_clear_schedule on public.platform_subscriptions;
create trigger platform_subscription_clear_schedule
before update of plan_id on public.platform_subscriptions
for each row execute function public.platform_clear_plan_schedule();

-- Extra tables and staff for one restaurant. Same table as RESTAURANT-EXTRAS-SETUP.sql,
-- created here too so the function below can always add them: the two files can be run
-- in any order, and again, without undoing each other.
create table if not exists public.platform_restaurant_extras (
  restaurant_id uuid primary key references public.platform_restaurants(id) on delete cascade,
  extra_tables integer not null default 0 check (extra_tables between 0 and 1000),
  extra_staff integer not null default 0 check (extra_staff between 0 and 500),
  expires_on date,
  reason text not null check (length(btrim(reason)) between 1 and 200),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id) on delete set null,
  check (extra_tables > 0 or extra_staff > 0)
);
alter table public.platform_restaurant_extras enable row level security;
revoke all on public.platform_restaurant_extras from public, anon, authenticated;
grant select, insert, update, delete on public.platform_restaurant_extras to service_role;

-- Same output as before; a scheduled plan counts from its start date, and the limits
-- include extras that haven't ended. Keep identical to RESTAURANT-EXTRAS-SETUP.sql.
create or replace function public.platform_restaurant_plan(p_restaurant_id uuid)
returns table (
  plan_id uuid,
  plan_name text,
  staff_limit integer,
  table_limit integer,
  period_end date,
  status text,
  days_left integer
)
language sql stable set search_path = public, pg_temp as $$
  select p.id,
         p.name::text,
         (p.staff_limit + coalesce(x.extra_staff, 0))::integer,
         (p.table_limit + coalesce(x.extra_tables, 0))::integer,
         s.period_end,
         s.status::text,
         (s.period_end - (now() at time zone 'Asia/Phnom_Penh')::date)::integer
  from public.platform_subscriptions s
  join public.platform_plans p on p.id = case
    when s.scheduled_plan_id is not null and s.scheduled_from <= (now() at time zone 'Asia/Phnom_Penh')::date
    then s.scheduled_plan_id else s.plan_id end
  left join public.platform_restaurant_extras x
    on x.restaurant_id = s.restaurant_id
   and (x.expires_on is null or x.expires_on >= (now() at time zone 'Asia/Phnom_Penh')::date)
  where s.restaurant_id = p_restaurant_id
    and s.status in ('trial', 'active')
    and p.offering_type = 'system'
    and s.period_end >= (now() at time zone 'Asia/Phnom_Penh')::date - 3
  order by s.period_end desc
  limit 1
$$;

-- 2. Payments ----------------------------------------------------------------
create table if not exists public.platform_payments (
  id                uuid primary key default gen_random_uuid(),
  restaurant_id     uuid not null references public.platform_restaurants(id) on delete restrict,
  subscription_id   uuid not null references public.platform_subscriptions(id) on delete restrict,
  plan_id           uuid not null references public.platform_plans(id) on delete restrict,
  from_plan_id      uuid references public.platform_plans(id) on delete restrict,
  requested_by      uuid references public.admin_users(id) on delete set null,
  provider          text not null default 'bakong_khqr' check (provider = 'bakong_khqr'),
  kind              text not null check (kind in ('renew', 'upgrade', 'downgrade', 'new')),
  bill_number       text not null unique check (bill_number ~ '^[A-Z0-9-]{1,25}$'),
  qr_string         text not null check (length(qr_string) between 1 and 1024),
  md5               text not null unique check (md5 ~ '^[0-9a-f]{32}$'),
  list_price        numeric(12,2) not null check (list_price > 0),
  credit            numeric(12,2) not null default 0 check (credit >= 0),
  amount            numeric(12,2) not null check (amount > 0 and amount <= 1000000),
  currency          text not null default 'USD' check (currency in ('USD', 'KHR')),
  to_account_id     text not null check (length(to_account_id) between 1 and 32),
  billing_interval  text not null check (billing_interval in ('monthly', 'yearly')),
  starts_on         date not null,
  ends_on           date not null check (ends_on > starts_on),
  period_end_before date,
  status            text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'failed', 'cancelled')),
  expires_at        timestamptz not null,
  bakong_hash       text check (bakong_hash is null or bakong_hash ~ '^[0-9a-f]{64}$'),
  from_account_id   text check (from_account_id is null or length(from_account_id) <= 64),
  paid_amount       numeric(12,2),
  paid_currency     text,
  note              text check (note is null or length(note) <= 300),
  check_count       integer not null default 0,
  last_checked_at   timestamptz,
  paid_at           timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- One open QR per restaurant; one Bakong transaction pays at most one row.
create unique index if not exists platform_payments_one_pending
  on public.platform_payments (restaurant_id) where status = 'pending';
create unique index if not exists platform_payments_hash_once
  on public.platform_payments (bakong_hash) where bakong_hash is not null;
create index if not exists platform_payments_restaurant_created
  on public.platform_payments (restaurant_id, created_at desc);

alter table public.platform_payments enable row level security;
revoke all on table public.platform_payments from public, anon, authenticated;
grant select, insert, update on table public.platform_payments to service_role;


-- Best-effort audit entry: writes only the columns this database's audit table has, and a
-- rejected entry never undoes the billing change (same pattern as FEATURE-STATUS-FIX.sql).
create or replace function public.platform_audit_best_effort(p_entry jsonb)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_columns text;
begin
  select string_agg(quote_ident(column_name::text), ', ') into v_columns
  from information_schema.columns
  where table_schema = 'public' and table_name = 'platform_audit_logs'
    and column_name::text in (select jsonb_object_keys(p_entry));
  if v_columns is null then return; end if;
  begin
    execute format(
      'insert into public.platform_audit_logs (%1$s) select %1$s from jsonb_populate_record(null::public.platform_audit_logs, $1)',
      v_columns
    ) using p_entry;
  exception when others then
    raise warning 'Billing audit skipped: %', sqlerrm;
  end;
end $$;

-- 3. Quote: what the owner pays for a plan, right now -------------------------
-- Errors (raised, for the app to translate): PLAN_NOT_PAYABLE, NO_SUBSCRIPTION,
-- CHANGE_SCHEDULED, CREDIT_EXCEEDS_PRICE.
-- kind 'downgrade' is never paid on its own: it is booked for free (platform_book_plan_change)
-- and paid later as a renewal of the booked plan.
create or replace function public.platform_quote_plan_payment(p_restaurant_id uuid, p_plan_id uuid)
returns table (
  subscription_id uuid,
  kind text,
  from_plan_id uuid,
  list_price numeric,
  credit numeric,
  amount numeric,
  billing_interval text,
  starts_on date,
  ends_on date,
  period_end_before date
)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
  v_new   public.platform_plans%rowtype;
  v_cur   public.platform_plans%rowtype;
  v_sub   public.platform_subscriptions%rowtype;
  v_eff   uuid;
  v_step  interval;
  v_cur_step interval;
  v_total integer;
  v_left  integer;
  v_credit numeric := 0;
begin
  select * into v_new from public.platform_plans p where p.id = p_plan_id;
  if not found or v_new.offering_type <> 'system' or v_new.status <> 'active'
     or v_new.billing_interval not in ('monthly', 'yearly') or v_new.price <= 0 then
    raise exception 'PLAN_NOT_PAYABLE';
  end if;
  v_step := case when v_new.billing_interval = 'yearly' then interval '1 year' else interval '1 month' end;

  select * into v_sub from public.platform_subscriptions s
   where s.restaurant_id = p_restaurant_id and s.status <> 'cancelled'
   order by s.period_end desc nulls last limit 1;
  if not found then raise exception 'NO_SUBSCRIPTION'; end if;

  if v_sub.scheduled_plan_id is not null and v_sub.scheduled_from > v_today then
    -- A change is booked for the end of the period. Until it starts, the owner can only pay
    -- ahead for the booked plan (a renewal from the period end), or keep the current plan.
    if v_sub.scheduled_plan_id <> p_plan_id then raise exception 'CHANGE_SCHEDULED'; end if;
    v_eff := v_sub.plan_id;
    kind := 'renew';
    starts_on := v_sub.period_end + 1;
    ends_on := (v_sub.period_end + v_step)::date;
  else
    v_eff := coalesce(v_sub.scheduled_plan_id, v_sub.plan_id);
    if v_sub.period_end is null or v_sub.period_end < v_today
       or (v_sub.status = 'trial' and v_eff <> p_plan_id) then
      kind := 'new';
      starts_on := v_today;
      ends_on := (v_today + v_step)::date;
    elsif v_eff = p_plan_id then
      kind := 'renew';
      starts_on := v_sub.period_end + 1;
      ends_on := (v_sub.period_end + v_step)::date;
    else
      select * into v_cur from public.platform_plans p where p.id = v_eff;
      -- Pricier per month = upgrade now. Yearly -> monthly always waits for the paid year to end.
      if v_new.monthly_price >= coalesce(v_cur.monthly_price, 0)
         and not (v_cur.billing_interval = 'yearly' and v_new.billing_interval = 'monthly') then
        kind := 'upgrade';
        starts_on := v_today;
        ends_on := (v_today + v_step)::date;
        -- Credit the unused, already-paid days of the current plan (rounded down to the cent).
        if v_sub.status = 'active' and v_cur.price > 0 and v_cur.billing_interval in ('monthly', 'yearly') then
          v_cur_step := case when v_cur.billing_interval = 'yearly' then interval '1 year' else interval '1 month' end;
          v_total := v_sub.period_end - (v_sub.period_end - v_cur_step)::date;
          v_left := greatest(v_sub.period_end - v_today, 0);
          v_credit := floor(v_cur.price * v_left / greatest(v_total, 1) * 100) / 100;
        end if;
        if v_credit >= v_new.price then raise exception 'CREDIT_EXCEEDS_PRICE'; end if;
      else
        kind := 'downgrade';
        starts_on := v_sub.period_end + 1;
        ends_on := (v_sub.period_end + v_step)::date;
      end if;
    end if;
  end if;

  subscription_id := v_sub.id;
  from_plan_id := v_eff;
  list_price := v_new.price;
  credit := v_credit;
  amount := v_new.price - v_credit;
  billing_interval := v_new.billing_interval;
  period_end_before := v_sub.period_end;
  return next;
end $$;

-- 4. Open a payment: re-quotes, checks the owner, replaces any open QR --------
-- Errors: NOT_ALLOWED, QUOTE_CHANGED, BOOK_INSTEAD (a cheaper plan is booked, not paid), plus the quote errors.
create or replace function public.platform_open_plan_payment(
  p_restaurant_id uuid,
  p_plan_id uuid,
  p_actor uuid,
  p_amount numeric,
  p_qr text,
  p_md5 text,
  p_bill_number text,
  p_to_account text,
  p_expires_at timestamptz
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q record;
  v_id uuid;
begin
  if not exists (select 1 from public.admin_users
                  where id = p_actor and restaurant_id = p_restaurant_id
                    and role = 'admin' and active is distinct from false) then
    raise exception 'NOT_ALLOWED';
  end if;
  select * into q from public.platform_quote_plan_payment(p_restaurant_id, p_plan_id);
  if q.kind = 'downgrade' then raise exception 'BOOK_INSTEAD'; end if;
  if q.amount is distinct from round(p_amount, 2) then raise exception 'QUOTE_CHANGED'; end if;

  -- The app checks the old QR with Bakong before calling this. If it was paid
  -- anyway, confirm still accepts a cancelled row and flags it for review.
  update public.platform_payments set status = 'cancelled', updated_at = now()
   where restaurant_id = p_restaurant_id and status = 'pending';

  insert into public.platform_payments (
    restaurant_id, subscription_id, plan_id, from_plan_id, requested_by, kind, bill_number,
    qr_string, md5, list_price, credit, amount, to_account_id, billing_interval,
    starts_on, ends_on, period_end_before, expires_at)
  values (
    p_restaurant_id, q.subscription_id, p_plan_id, q.from_plan_id, p_actor, q.kind, p_bill_number,
    p_qr, lower(p_md5), q.list_price, q.credit, q.amount, p_to_account, q.billing_interval,
    q.starts_on, q.ends_on, q.period_end_before, p_expires_at)
  returning id into v_id;
  return v_id;
end $$;

-- 5. Confirm: called after Bakong reports the md5 as paid ---------------------
-- Returns 'paid', 'already_paid', 'mismatch', 'paid_needs_review' or 'not_found'.
-- Idempotent: a replay never extends twice.
create or replace function public.platform_confirm_plan_payment(
  p_payment_id uuid,
  p_hash text,
  p_from_account text,
  p_to_account text,
  p_amount numeric,
  p_currency text
) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pay   public.platform_payments%rowtype;
  v_sub   public.platform_subscriptions%rowtype;
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
  v_eff   uuid;
  v_email text;
  v_after jsonb;
begin
  select * into v_pay from public.platform_payments where id = p_payment_id for update;
  if not found then return 'not_found'; end if;
  if v_pay.status = 'paid' then return 'already_paid'; end if;
  if v_pay.status = 'failed' then return 'mismatch'; end if;

  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$'
     or p_to_account is distinct from v_pay.to_account_id
     or upper(coalesce(p_currency, '')) <> v_pay.currency
     or p_amount is null or round(p_amount, 2) <> v_pay.amount then
    update public.platform_payments
       set status = 'failed', from_account_id = left(p_from_account, 64), paid_amount = p_amount,
           paid_currency = left(p_currency, 8), updated_at = now(),
           note = 'Paid transaction does not match this QR (account, currency or amount)'
     where id = v_pay.id;
    return 'mismatch';
  end if;

  select * into v_sub from public.platform_subscriptions where id = v_pay.subscription_id for update;
  v_eff := case when v_sub.scheduled_plan_id is not null and v_sub.scheduled_from <= v_today
                then v_sub.scheduled_plan_id else v_sub.plan_id end;

  -- Money arrived, but the subscription changed since the quote: a person decides.
  if v_sub.id is null or v_sub.status = 'cancelled' or v_sub.restaurant_id <> v_pay.restaurant_id
     or v_pay.status = 'cancelled'
     or v_sub.period_end is distinct from v_pay.period_end_before
     or v_eff is distinct from v_pay.from_plan_id
     or (v_pay.kind = 'downgrade') then
    update public.platform_payments
       set status = 'paid', bakong_hash = p_hash, from_account_id = left(p_from_account, 64),
           paid_amount = p_amount, paid_currency = upper(p_currency), paid_at = now(), updated_at = now(),
           note = 'Paid, but the subscription changed after this QR was made. Apply it by hand.'
     where id = v_pay.id;
    return 'paid_needs_review';
  end if;

  if v_sub.scheduled_plan_id is not null and v_sub.scheduled_from > v_today
     and v_pay.plan_id = v_sub.scheduled_plan_id then
    -- Paying ahead for a booked plan: the period is extended and the booking stays,
    -- so the booked plan still starts on its date.
    update public.platform_subscriptions
       set status = 'active', period_end = v_pay.ends_on,
           billing_reference = left('Bakong ' || v_pay.bill_number || ' ' || left(p_hash, 8), 200)
     where id = v_sub.id;
  else
    -- renew keeps the effective plan; upgrade/new switch now. Any due booking is folded in.
    update public.platform_subscriptions
       set plan_id = case when v_pay.kind = 'renew' then v_eff else v_pay.plan_id end,
           scheduled_plan_id = null, scheduled_from = null,
           status = 'active', period_end = v_pay.ends_on,
           billing_reference = left('Bakong ' || v_pay.bill_number || ' ' || left(p_hash, 8), 200)
     where id = v_sub.id;
  end if;

  update public.platform_payments
     set status = 'paid', bakong_hash = p_hash, from_account_id = left(p_from_account, 64),
         paid_amount = p_amount, paid_currency = upper(p_currency), paid_at = now(), updated_at = now()
   where id = v_pay.id;

  select jsonb_build_object('plan_id', s.plan_id, 'status', s.status, 'period_end', s.period_end,
                            'scheduled_plan_id', s.scheduled_plan_id, 'scheduled_from', s.scheduled_from,
                            'payment_id', v_pay.id, 'kind', v_pay.kind, 'amount', v_pay.amount, 'currency', v_pay.currency)
    into v_after from public.platform_subscriptions s where s.id = v_sub.id;
  select email into v_email from public.admin_users where id = v_pay.requested_by;
  perform public.platform_audit_best_effort(jsonb_build_object(
    'actor_id', v_pay.requested_by, 'actor_email', v_email, 'entity', 'subscriptions', 'record_id', v_sub.id,
    'action', 'updated', 'reason', 'Bakong KHQR payment ' || v_pay.bill_number || ' (' || v_pay.kind || ')',
    'before_data', jsonb_build_object('plan_id', v_sub.plan_id, 'status', v_sub.status, 'period_end', v_sub.period_end,
                                      'scheduled_plan_id', v_sub.scheduled_plan_id, 'scheduled_from', v_sub.scheduled_from),
    'after_data', v_after));
  return 'paid';
end $$;

-- 6. Booking a cheaper plan (free, like most subscription services) ----------
-- The owner books a cheaper plan, or yearly -> monthly. Nothing is paid now: the current plan
-- runs to its end, and the owner pays for the booked plan any time before then (a renewal).
-- The owner can undo the booking themselves until that renewal is paid.
-- Errors: NOT_ALLOWED, NOT_A_DOWNGRADE (pay instead), QUOTE_CHANGED, plus the quote errors.
create or replace function public.platform_book_plan_change(p_restaurant_id uuid, p_plan_id uuid, p_actor uuid)
returns date language plpgsql security definer set search_path = public, pg_temp as $$
declare
  q       record;
  v_sub   public.platform_subscriptions%rowtype;
  v_email text;
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
begin
  select email into v_email from public.admin_users
   where id = p_actor and restaurant_id = p_restaurant_id and role = 'admin' and active is distinct from false;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  select * into q from public.platform_quote_plan_payment(p_restaurant_id, p_plan_id);
  if q.kind is distinct from 'downgrade' then raise exception 'NOT_A_DOWNGRADE'; end if;

  select * into v_sub from public.platform_subscriptions where id = q.subscription_id for update;
  if v_sub.period_end is distinct from q.period_end_before
     or (v_sub.scheduled_plan_id is not null and v_sub.scheduled_from > v_today) then
    raise exception 'QUOTE_CHANGED';
  end if;
  -- A booking that already started becomes the plan first, so replacing it can't undo it.
  if v_sub.scheduled_plan_id is not null then
    update public.platform_subscriptions set plan_id = v_sub.scheduled_plan_id where id = v_sub.id;
  end if;
  -- Set after any plan_id update so the clear-schedule trigger can't undo it.
  update public.platform_subscriptions set scheduled_plan_id = p_plan_id, scheduled_from = q.starts_on where id = v_sub.id;

  perform public.platform_audit_best_effort(jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_email, 'entity', 'subscriptions', 'record_id', v_sub.id, 'action', 'updated',
    'reason', 'Owner booked a plan change for ' || q.starts_on,
    'before_data', jsonb_build_object('plan_id', coalesce(v_sub.scheduled_plan_id, v_sub.plan_id), 'scheduled_plan_id', null),
    'after_data', jsonb_build_object('scheduled_plan_id', p_plan_id, 'scheduled_from', q.starts_on)));
  return q.starts_on;
end $$;

-- The owner keeps their current plan: removes a booking that hasn't started and isn't paid yet.
-- Errors: NOT_ALLOWED, NO_SCHEDULE, ALREADY_PAID (the renewal for the booked plan is paid: ask the platform).
create or replace function public.platform_unbook_plan_change(p_restaurant_id uuid, p_actor uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sub   public.platform_subscriptions%rowtype;
  v_email text;
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
begin
  select email into v_email from public.admin_users
   where id = p_actor and restaurant_id = p_restaurant_id and role = 'admin' and active is distinct from false;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  select * into v_sub from public.platform_subscriptions
   where restaurant_id = p_restaurant_id and status <> 'cancelled'
   order by period_end desc nulls last limit 1 for update;
  if not found or v_sub.scheduled_plan_id is null or v_sub.scheduled_from <= v_today then raise exception 'NO_SCHEDULE'; end if;
  if v_sub.period_end >= v_sub.scheduled_from then raise exception 'ALREADY_PAID'; end if;
  update public.platform_subscriptions set scheduled_plan_id = null, scheduled_from = null where id = v_sub.id;
  perform public.platform_audit_best_effort(jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_email, 'entity', 'subscriptions', 'record_id', v_sub.id, 'action', 'updated',
    'reason', 'Owner kept the current plan (cancelled booked change)',
    'before_data', jsonb_build_object('scheduled_plan_id', v_sub.scheduled_plan_id, 'scheduled_from', v_sub.scheduled_from),
    'after_data', jsonb_build_object('scheduled_plan_id', null, 'scheduled_from', null)));
end $$;

-- 7. Super admin follow-up --------------------------------------------------
-- A payment that needs a person (paid but not applied, or a mismatch) is closed
-- by the platform owner: applied to the subscription, or resolved with a reason.
alter table public.platform_payments
  add column if not exists resolved_at timestamptz,
  add column if not exists resolved_by uuid references public.admin_users(id) on delete set null,
  add column if not exists resolution text check (resolution is null or length(resolution) <= 300);

-- p_action: 'apply' (paid rows only) or 'dismiss'. Returns 'applied', 'resolved' or raises.
-- Errors: PLATFORM_OWNER_REQUIRED, PAYMENT_NOT_OPEN, REASON_REQUIRED, NO_SUBSCRIPTION.
create or replace function public.platform_resolve_plan_payment(p_payment_id uuid, p_actor uuid, p_action text, p_reason text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_pay   public.platform_payments%rowtype;
  v_sub   public.platform_subscriptions%rowtype;
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
  v_end   date;
  v_email text;
  v_reason text := left(btrim(coalesce(p_reason, '')), 300);
begin
  select email into v_email from public.admin_users where id = p_actor and role = 'super_admin' and active is distinct from false;
  if not found then raise exception 'PLATFORM_OWNER_REQUIRED'; end if;
  if length(v_reason) < 3 then raise exception 'REASON_REQUIRED'; end if;
  select * into v_pay from public.platform_payments where id = p_payment_id for update;
  if not found or v_pay.resolved_at is not null
     or not (v_pay.status = 'failed' or (v_pay.status = 'paid' and v_pay.note is not null)) then
    raise exception 'PAYMENT_NOT_OPEN';
  end if;

  if p_action = 'apply' then
    if v_pay.status <> 'paid' then raise exception 'PAYMENT_NOT_OPEN'; end if;
    select * into v_sub from public.platform_subscriptions
     where restaurant_id = v_pay.restaurant_id and status <> 'cancelled'
     order by period_end desc nulls last limit 1 for update;
    if not found then raise exception 'NO_SUBSCRIPTION'; end if;
    v_end := (greatest(coalesce(v_sub.period_end, v_today), v_today)
              + case when v_pay.billing_interval = 'yearly' then interval '1 year' else interval '1 month' end)::date;
    update public.platform_subscriptions
       set plan_id = v_pay.plan_id, scheduled_plan_id = null, scheduled_from = null, status = 'active', period_end = v_end,
           billing_reference = left('Bakong ' || v_pay.bill_number || ' ' || left(coalesce(v_pay.bakong_hash, ''), 8), 200)
     where id = v_sub.id;
    perform public.platform_audit_best_effort(jsonb_build_object(
      'actor_id', p_actor, 'actor_email', v_email, 'entity', 'subscriptions', 'record_id', v_sub.id, 'action', 'updated',
      'reason', 'Applied Bakong payment ' || v_pay.bill_number || ': ' || v_reason,
      'before_data', jsonb_build_object('plan_id', v_sub.plan_id, 'status', v_sub.status, 'period_end', v_sub.period_end),
      'after_data', jsonb_build_object('plan_id', v_pay.plan_id, 'status', 'active', 'period_end', v_end, 'payment_id', v_pay.id)));
    update public.platform_payments set resolved_at = now(), resolved_by = p_actor, resolution = 'Applied: ' || v_reason, updated_at = now() where id = v_pay.id;
    return 'applied';
  elsif p_action = 'dismiss' then
    perform public.platform_audit_best_effort(jsonb_build_object(
      'actor_id', p_actor, 'actor_email', v_email, 'entity', 'subscriptions', 'record_id', v_pay.subscription_id, 'action', 'updated',
      'reason', 'Resolved Bakong payment ' || v_pay.bill_number || ': ' || v_reason,
      'before_data', jsonb_build_object('payment_id', v_pay.id, 'status', v_pay.status, 'note', v_pay.note)));
    update public.platform_payments set resolved_at = now(), resolved_by = p_actor, resolution = v_reason, updated_at = now() where id = v_pay.id;
    return 'resolved';
  end if;
  raise exception 'PAYMENT_NOT_OPEN';
end $$;

-- Super admin cancels a booked change that hasn't started; the shop keeps its current plan.
-- Refused once the renewal for the booked plan is paid (ALREADY_PAID): that money bought the
-- cheaper plan, so settle it with the owner (refund, or Manual renew) instead.
-- Errors: PLATFORM_OWNER_REQUIRED, REASON_REQUIRED, NO_SCHEDULE, ALREADY_PAID.
create or replace function public.platform_cancel_plan_schedule(p_subscription_id uuid, p_actor uuid, p_reason text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sub   public.platform_subscriptions%rowtype;
  v_email text;
  v_reason text := left(btrim(coalesce(p_reason, '')), 300);
  v_today date := (now() at time zone 'Asia/Phnom_Penh')::date;
begin
  select email into v_email from public.admin_users where id = p_actor and role = 'super_admin' and active is distinct from false;
  if not found then raise exception 'PLATFORM_OWNER_REQUIRED'; end if;
  if length(v_reason) < 3 then raise exception 'REASON_REQUIRED'; end if;
  select * into v_sub from public.platform_subscriptions where id = p_subscription_id for update;
  if not found or v_sub.scheduled_plan_id is null or v_sub.scheduled_from <= v_today then raise exception 'NO_SCHEDULE'; end if;
  if v_sub.period_end >= v_sub.scheduled_from then raise exception 'ALREADY_PAID'; end if;
  update public.platform_subscriptions set scheduled_plan_id = null, scheduled_from = null where id = v_sub.id;
  perform public.platform_audit_best_effort(jsonb_build_object(
    'actor_id', p_actor, 'actor_email', v_email, 'entity', 'subscriptions', 'record_id', v_sub.id, 'action', 'updated',
    'reason', 'Cancelled booked plan change: ' || v_reason,
    'before_data', jsonb_build_object('scheduled_plan_id', v_sub.scheduled_plan_id, 'scheduled_from', v_sub.scheduled_from),
    'after_data', jsonb_build_object('scheduled_plan_id', null, 'scheduled_from', null)));
end $$;

-- Server-only, like the other platform functions.
revoke all on function public.platform_audit_best_effort(jsonb) from public, anon, authenticated;
revoke all on function public.platform_clear_plan_schedule() from public, anon, authenticated;
revoke all on function public.platform_restaurant_plan(uuid) from public, anon, authenticated;
revoke all on function public.platform_quote_plan_payment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.platform_open_plan_payment(uuid, uuid, uuid, numeric, text, text, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.platform_confirm_plan_payment(uuid, text, text, text, numeric, text) from public, anon, authenticated;
revoke all on function public.platform_book_plan_change(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.platform_unbook_plan_change(uuid, uuid) from public, anon, authenticated;
revoke all on function public.platform_resolve_plan_payment(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.platform_cancel_plan_schedule(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.platform_restaurant_plan(uuid) to service_role;
grant execute on function public.platform_quote_plan_payment(uuid, uuid) to service_role;
grant execute on function public.platform_open_plan_payment(uuid, uuid, uuid, numeric, text, text, text, text, timestamptz) to service_role;
grant execute on function public.platform_confirm_plan_payment(uuid, text, text, text, numeric, text) to service_role;
grant execute on function public.platform_book_plan_change(uuid, uuid, uuid) to service_role;
grant execute on function public.platform_unbook_plan_change(uuid, uuid) to service_role;
grant execute on function public.platform_resolve_plan_payment(uuid, uuid, text, text) to service_role;
grant execute on function public.platform_cancel_plan_schedule(uuid, uuid, text) to service_role;

commit;
