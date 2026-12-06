import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getRestaurantPlan } from '@/lib/subscription'
import { getPlanLocks } from '@/lib/plan-lock'
import { contactFromSettings, PLAN_REQUEST_PREFIX, type SupportContact } from '@/lib/support-contact'
import { getBakongConfig } from '@/lib/bakong/server'
import { platformToday } from '@/lib/platform'
import { planChange, type PlanChange } from '@/lib/plan-savings'

/** A published plan the owner can move to, for the comparison in the Upgrade box. */
export type PlanChoice = { id: string; name: string; tables: number; staff: number; price: number; yearly: boolean; current: boolean; change?: PlanChange }

/** What the owner sees about their plan: banner, dashboard card. Plain data, safe to pass to the client. */
export type PlanSummary = {
  planName: string
  /** YYYY-MM-DD, Cambodia calendar day the paid period ends. */
  periodEnd: string
  /** Zero or negative once ended (grace period). */
  daysLeft: number
  trial: boolean
  /** limit includes extras that haven't ended (see extras). */
  tables: { used: number; limit: number }
  staff: { used: number; limit: number }
  /** Extra tables and staff the platform gave this shop on top of its plan, or null.
   *  expiresOn is the last day they count (YYYY-MM-DD), or null for no end date; daysLeft is
   *  0 on that last day, null with no end date. */
  extras: { tables: number; staff: number; expiresOn: string | null; daysLeft: number | null } | null
  /** Telegram, phone and email from System settings (any may be missing). */
  contact: SupportContact
  /** Published system plans, cheapest first, with the current one marked. */
  plans: PlanChoice[]
  /** The owner's latest plan request that isn't resolved yet, so they know it's being handled. */
  openRequest: { plan: string; status: string; createdAt: string } | null
  /** Bakong KHQR is set up, so the owner can pay, renew or book a plan change online. */
  canPay: boolean
  /** A booked plan change that starts after the current period (YYYY-MM-DD), or null. paid = the
   *  period for the booked plan is already paid, so only the platform can undo it. */
  scheduled: { planId: string; planName: string; from: string; paid: boolean } | null
}

/** Published system plans (monthly or yearly), cheapest first, with currentPlanId marked. */
export async function getPlanChoices(currentPlanId: string | null): Promise<PlanChoice[]> {
  // Same offers as the public pricing page: active, monthly or yearly system plans.
  const { data } = await createAdminClient().from('platform_plans').select('*').eq('offering_type', 'system').eq('status', 'active').in('billing_interval', ['monthly', 'yearly']).limit(50)
  return (data ?? []).map(row => ({
    id: String(row.id), name: String(row.name ?? ''), tables: Number(row.table_limit), staff: Number(row.staff_limit),
    price: Number(row.price ?? row.monthly_price ?? 0), yearly: row.billing_interval === 'yearly', current: String(row.id) === currentPlanId,
  })).filter(choice => choice.name && Number.isFinite(choice.tables) && Number.isFinite(choice.staff) && Number.isFinite(choice.price))
    .sort((a, b) => a.price - b.price)
}

/** True when the platform's Bakong settings are complete. */
export function onlinePaymentReady(): boolean {
  return getBakongConfig() !== null
}

/** Plan summary for a restaurant, or null when it has no current plan (the setup page covers that). */
export const getPlanSummary = cache(async (restaurantId: string): Promise<PlanSummary | null> => {
  const plan = await getRestaurantPlan(restaurantId)
  if (!plan.plan) return null
  const [locks, settings, plans, request, booked, extrasRow] = await Promise.all([
    getPlanLocks(restaurantId).catch(() => null),
    createAdminClient().from('platform_settings').select('*').limit(1).maybeSingle(),
    getPlanChoices(plan.plan.planId),
    createAdminClient().from('platform_support_tickets').select('subject, status, created_at').eq('restaurant_id', restaurantId)
      .like('subject', `${PLAN_REQUEST_PREFIX}%`).neq('status', 'resolved').order('created_at', { ascending: false }).limit(1).maybeSingle(),
    // Errors (e.g. before BAKONG-PAYMENT-SETUP.sql adds the columns) just mean "nothing booked".
    createAdminClient().from('platform_subscriptions').select('scheduled_plan_id, scheduled_from, period_end, next:platform_plans!platform_subscriptions_scheduled_plan_id_fkey(name)')
      .eq('restaurant_id', restaurantId).not('scheduled_plan_id', 'is', null).gt('scheduled_from', platformToday()).limit(1).maybeSingle(),
    // Errors (e.g. before RESTAURANT-EXTRAS-SETUP.sql) just mean "no extras"; the limits above are right either way.
    createAdminClient().from('platform_restaurant_extras').select('extra_tables, extra_staff, expires_on').eq('restaurant_id', restaurantId).maybeSingle(),
  ])
  // Same rule as platform_restaurant_plan(): extras count up to and including their last day.
  const extra = extrasRow.data && (!extrasRow.data.expires_on || String(extrasRow.data.expires_on) >= platformToday()) ? {
    tables: Number(extrasRow.data.extra_tables) || 0, staff: Number(extrasRow.data.extra_staff) || 0,
    expiresOn: extrasRow.data.expires_on ? String(extrasRow.data.expires_on).slice(0, 10) : null,
    daysLeft: extrasRow.data.expires_on ? Math.round((Date.parse(`${String(extrasRow.data.expires_on).slice(0, 10)}T00:00:00Z`) - Date.parse(`${platformToday()}T00:00:00Z`)) / 86400000) : null,
  } : null
  const bookedRow = booked.data as unknown as { scheduled_plan_id: string; scheduled_from: string; period_end: string; next: { name: string } | null } | null
  const scheduled = bookedRow ? {
    planId: String(bookedRow.scheduled_plan_id), planName: String(bookedRow.next?.name ?? ''), from: String(bookedRow.scheduled_from).slice(0, 10),
    paid: String(bookedRow.period_end).slice(0, 10) >= String(bookedRow.scheduled_from).slice(0, 10),
  } : null
  const status = plan.plan.status === 'trial' ? 'trial' : plan.plan.daysLeft < 0 ? 'ended' : 'active'
  const current = plans.find(choice => choice.current)
  const labelled = plans.map(choice => ({ ...choice, change: planChange(choice, current, status) }))
  return {
    planName: plan.plan.planName,
    periodEnd: plan.plan.periodEnd.slice(0, 10),
    daysLeft: plan.plan.daysLeft,
    trial: plan.plan.status === 'trial',
    tables: { used: locks?.activeTables ?? 0, limit: plan.plan.tableLimit },
    staff: { used: locks?.activeStaff ?? 0, limit: plan.plan.staffLimit },
    extras: extra,
    contact: contactFromSettings(settings.data as Record<string, unknown> | null),
    plans: labelled,
    openRequest: request.data ? { plan: String(request.data.subject).slice(PLAN_REQUEST_PREFIX.length), status: String(request.data.status), createdAt: String(request.data.created_at) } : null,
    canPay: onlinePaymentReady(),
    scheduled,
  }
})
