// Pure helper, safe for client and server. No imports, so tests can load it on its own.

type Choice = { id: string; price: number; yearly: boolean; tables: number; staff: number }

/**
 * Percent a yearly plan saves against 12 months of the monthly plan with the same table and
 * staff limits, e.g. $200/yr vs $20/mo -> 17. null when there's no matching monthly plan or no saving.
 */
export function yearlySavingPercent(plan: Choice, plans: readonly Choice[]): number | null {
  if (!plan.yearly || !(plan.price > 0)) return null
  const monthly = plans.find(other => !other.yearly && other.tables === plan.tables && other.staff === plan.staff && other.price > 0)
  if (!monthly) return null
  const percent = Math.round((1 - plan.price / (monthly.price * 12)) * 100)
  return percent >= 1 ? percent : null
}

/**
 * A shop on a yearly plan can't switch to a monthly plan mid-year: the change is booked for when
 * the year ends. When the shown plan is a bigger monthly plan, this says so and names the yearly
 * plan with the same limits, which upgrades today. null when no hint is needed.
 */
export function yearlyUpgradeHint<T extends Choice & { name: string; current: boolean }>(plan: T, plans: readonly T[]): { yearlyName: string | null } | null {
  const current = plans.find(other => other.current)
  if (!current?.yearly || plan.yearly || plan.current) return null
  if (plan.tables <= current.tables && plan.staff <= current.staff) return null
  const yearly = plans.find(other => other.yearly && !other.current && other.tables === plan.tables && other.staff === plan.staff)
  return { yearlyName: yearly?.name ?? null }
}

/** What choosing a plan does, worked out like platform_quote_plan_payment() in the database. */
export type PlanChange = 'renew' | 'upgrade' | 'switch' | 'new'
export type PeriodStatus = 'active' | 'trial' | 'ended'

/**
 * renew: same plan, from the period end. upgrade: same or higher price per month, starts today.
 * switch: cheaper per month, or yearly -> monthly; booked free for the period end. new: trial
 * or ended period, starts today. The database decides for real; this only labels the buttons.
 */
export function planChange(plan: Choice & { current: boolean }, current: Choice | undefined, status: PeriodStatus): PlanChange {
  if (status === 'ended') return 'new'
  if (plan.current) return 'renew'
  if (!current || status === 'trial') return 'new'
  const perMonth = (choice: Choice) => choice.yearly ? Math.round(choice.price / 12 * 100) / 100 : choice.price
  return perMonth(plan) >= perMonth(current) && !(current.yearly && !plan.yearly) ? 'upgrade' : 'switch'
}
