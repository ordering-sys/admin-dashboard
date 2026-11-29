import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Bilingual } from '@/lib/i18n'

/** Days a shop keeps working after its period end. Keep in sync with PLAN-ENFORCEMENT-SETUP.sql. */
export const SUBSCRIPTION_GRACE_DAYS = 3

export type RestaurantPlan = {
  planId: string
  planName: string
  staffLimit: number
  tableLimit: number
  periodEnd: string
  status: string
  /** Days until period end. Zero or negative means the shop is in its grace period. */
  daysLeft: number
}

/** plan is null when the subscription has ended. error is true when it could not be checked. */
export type RestaurantPlanResult = { plan: RestaurantPlan | null; error: boolean }

// cache() runs at most one database call per request, even when several
// guards ask for the plan.
export const getRestaurantPlan = cache(async (restaurantId: string): Promise<RestaurantPlanResult> => {
  const { data, error } = await createAdminClient()
    .rpc('platform_restaurant_plan', { p_restaurant_id: restaurantId }).maybeSingle()
  if (error) return { plan: null, error: true }
  if (!data) return { plan: null, error: false }
  const row = data as Record<string, unknown>
  const plan = {
    planId: String(row.plan_id ?? ''),
    planName: String(row.plan_name ?? 'Current'),
    staffLimit: Number(row.staff_limit),
    tableLimit: Number(row.table_limit),
    periodEnd: String(row.period_end),
    status: String(row.status),
    daysLeft: Number(row.days_left),
  }
  if (![plan.staffLimit, plan.tableLimit, plan.daysLeft].every(Number.isFinite)) return { plan: null, error: true }
  return { plan, error: false }
})

/** Message for a blocked action, or null when the plan allows it. */
export function planBlockMessage(result: RestaurantPlanResult): Bilingual | null {
  if (result.error) return { en: 'Unable to check your subscription. Please try again.', km: 'មិនអាចពិនិត្យការជាវរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។' }
  if (!result.plan) return { en: 'Your subscription has ended. Please contact us to renew.', km: 'ការជាវរបស់អ្នកបានផុតកំណត់។ សូមទាក់ទងយើងដើម្បីបន្ត។' }
  return null
}
