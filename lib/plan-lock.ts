import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getRestaurantPlan, type RestaurantPlanResult } from '@/lib/subscription'

/**
 * Plan-limit locks after a downgrade.
 *
 * Nothing is deleted or switched off in the database. Which tables and staff accounts may
 * be used is worked out on every check from the current plan's allowance:
 *   - tables: the oldest active tables, up to table_limit;
 *   - staff: owner (admin) accounts always, then the oldest active cashier/chef accounts
 *     until staff_limit (which includes the owners) is reached.
 * Owners choose what stays usable by pausing tables or disabling staff they don't need.
 * Upgrading raises the allowance and everything unlocks by itself.
 *
 * owner-website/lib/table-access.ts applies the same table rule; keep the two in step.
 */
export type PlanLocks = {
  tableLimit: number
  staffLimit: number
  activeTables: number
  activeStaff: number
  /** Active tables beyond the allowance: guests can't order at them. */
  lockedTableIds: Set<string>
  /** Active cashier/chef accounts beyond the allowance: they can't sign in. */
  lockedStaffIds: Set<string>
}


/** Locks for a restaurant, or null when it has no current plan (other guards already block it). */
export const getPlanLocks = cache(async (restaurantId: string): Promise<PlanLocks | null> => {
  const plan = await getRestaurantPlan(restaurantId)
  if (!plan.plan) return null
  const db = createAdminClient()
  const [tables, staff] = await Promise.all([
    db.from('tables').select('id').eq('restaurant_id', restaurantId).eq('active', true).order('created_at').order('id').limit(10000),
    activeStaffQuery(restaurantId),
  ])
  // Callers decide how to fail; isStaffLocked fails closed.
  if (tables.error || staff.error) throw new Error('Could not check plan limits')
  const { tableLimit, staffLimit } = plan.plan
  // Both lists come back oldest first (created_at, then id), matching the guest website.
  const orderedTables = (tables.data ?? []) as { id: string }[]
  const people = (staff.data ?? []) as { id: string; role: string }[]
  return {
    tableLimit,
    staffLimit,
    activeTables: orderedTables.length,
    activeStaff: people.length,
    lockedTableIds: new Set(orderedTables.slice(tableLimit).map(row => row.id)),
    lockedStaffIds: lockedCrewIds(people, staffLimit),
  }
})

/**
 * True when this cashier/chef account is over the plan's staff allowance. Owners are never locked.
 * Runs on every signed-in request (the kitchen screen polls every few seconds), so it reads only
 * what the staff rule needs: the plan and the staff list together, without the table list.
 * Pass planResult when the caller is already loading the plan, so it is read only once.
 */
export async function isStaffLocked(userId: string, role: string, restaurantId: string | null, planResult?: Promise<RestaurantPlanResult>): Promise<boolean> {
  if (!restaurantId || role === 'admin' || role === 'super_admin') return false
  try {
    const [plan, staff] = await Promise.all([planResult ?? getRestaurantPlan(restaurantId), activeStaffQuery(restaurantId)])
    if (!plan.plan) return false
    if (staff.error) throw new Error('Could not check plan limits')
    return lockedCrewIds((staff.data ?? []) as { id: string; role: string }[], plan.plan.staffLimit).has(userId)
  } catch {
    // Can't verify the allowance: keep staff out rather than let a locked account in.
    return true
  }
}

/** Active shop accounts (owners included), oldest first: the order the staff rule counts in. */
function activeStaffQuery(restaurantId: string) {
  return createAdminClient().from('admin_users').select('id, role').eq('restaurant_id', restaurantId)
    .neq('role', 'super_admin').not('active', 'is', false).order('created_at').order('id').limit(10000)
}

/** Owners always keep their place; the oldest cashier/chef accounts fill the rest of the allowance. */
function lockedCrewIds(people: { id: string; role: string }[], staffLimit: number): Set<string> {
  const owners = people.filter(person => person.role === 'admin')
  const crew = people.filter(person => person.role !== 'admin')
  const crewPlaces = Math.max(0, staffLimit - owners.length)
  return new Set(crew.slice(crewPlaces).map(row => row.id))
}
