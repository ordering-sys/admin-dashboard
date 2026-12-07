import { cache } from 'react'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { isRole, type Role } from '@/lib/roles'
import { getRestaurantPlan } from '@/lib/subscription'
import { redirect } from 'next/navigation'
import { stampMatches } from '@/lib/password-stamp'
import { isStaffLocked } from '@/lib/plan-lock'
import { readViewAs } from '@/lib/view-as'
import { twoStepEnabled } from '@/lib/two-step'

/** ended: no current plan. unverified: the plan could not be checked. */
export type SubscriptionState = 'ok' | 'ended' | 'unverified' | null
type CurrentUser = {
  id: string; role: Role; restaurantId: string | null; restaurantName: string | null; workspaceReady: boolean
  subscription: SubscriptionState
  /** Days until the plan's period end; zero or negative during the grace period. */
  subscriptionDaysLeft: number | null
  /** Set when the super admin is viewing a shop (lib/view-as.ts): pages load, every change is refused. */
  viewOnly?: boolean
  /** Super admins only: owner = full control, support = helper (PLATFORM-OPS-SETUP.sql). */
  platformRole?: 'owner' | 'support'
  /** Owner still on a temporary password the platform owner set (OWNER-ONBOARDING-SETUP.sql). */
  mustChangePassword?: boolean
}

/**
 * The signed-in account, checked against the database. Wrapped in React's cache(), so the layout
 * and the page share one check per request instead of repeating every query (one click used to
 * run them twice). Each new request still checks again, so sign-outs and blocks apply at once.
 */
export const getAuthenticatedUser = cache(loadAuthenticatedUser)

async function loadAuthenticatedUser(): Promise<CurrentUser | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('admin_users').select('*').eq('id', session.user.id).maybeSingle()
  if (error || !data || !isRole(data.role) || data.active === false) return null
  // Signed in with a password that has since been changed or reset: treat as signed out.
  if (!stampMatches(session.user.pwd, data.password_hash)) return null
  // Authenticator is on but this session only used the password (it started before setup): signed out.
  if (twoStepEnabled(data) && session.user.mfa !== true) return null
  // Signed in before a forced sign-out (FORCE-SIGNOUT-SETUP.sql): treat as signed out.
  const revokedAt = data.sessions_revoked_at ? Date.parse(data.sessions_revoked_at) : NaN
  if (Number.isFinite(revokedAt) && (session.user.since ?? 0) < revokedAt) return null
  let workspaceReady = data.role === 'super_admin'
  let restaurantName: string | null = null
  let subscription: SubscriptionState = null
  let subscriptionDaysLeft: number | null = null
  if (data.role !== 'super_admin' && data.restaurant_id) {
    // The shop, its plan and the staff allowance are independent reads: run them together, so a page
    // click waits for one database round trip here instead of three in a row. The plan results are
    // used only when the shop turns out to be active and set up, exactly as before.
    const planResult = getRestaurantPlan(data.restaurant_id)
    const [{ data: restaurant, error: restaurantError }, result, staffLocked] = await Promise.all([
      supabase.from('platform_restaurants').select('name, status, operations_enabled').eq('id', data.restaurant_id).maybeSingle(),
      planResult,
      isStaffLocked(data.id, data.role, data.restaurant_id, planResult),
    ])
    if (restaurantError || restaurant?.status !== 'active') return null
    workspaceReady = restaurant.operations_enabled === true
    restaurantName = restaurant.name ?? null
    if (workspaceReady) {
      // An activated workspace stays open only while its plan is current.
      subscription = result.error ? 'unverified' : result.plan ? 'ok' : 'ended'
      subscriptionDaysLeft = result.plan?.daysLeft ?? null
      if (subscription !== 'ok') workspaceReady = false
      // Over the plan's staff allowance after a downgrade: signed out until a place is free.
      else if (staffLocked) return null
    }
  }
  // Before PLATFORM-OPS-SETUP.sql the column is missing, so every super admin stays an owner.
  const platformRole = data.role === 'super_admin' ? (data.platform_role === 'support' ? 'support' : 'owner') : undefined
  return { id: data.id, role: data.role, restaurantId: data.restaurant_id ?? null, restaurantName, workspaceReady, subscription, subscriptionDaysLeft, platformRole, mustChangePassword: data.role === 'admin' && data.must_change_password === true }
}

// API routes and mutations keep denying operational access until setup is complete.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const user = await getAuthenticatedUser()
  return user?.workspaceReady ? user : null
}

export async function requireRestaurantUser(): Promise<CurrentUser & { restaurantId: string }> {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')
  if (user.role === 'super_admin') {
    const viewing = await getViewAsUser(user.id)
    if (!viewing) redirect('/platform')
    return viewing
  }
  if (!user.workspaceReady || !user.restaurantId) redirect('/workspace-setup')
  return { ...user, restaurantId: user.restaurantId }
}

/**
 * The shop a super admin is viewing, as its owner would see it, marked viewOnly. Null when the
 * view cookie is missing, expired or not theirs, or the shop's workspace isn't set up.
 */
export async function getViewAsUser(superAdminId: string): Promise<(CurrentUser & { restaurantId: string }) | null> {
  const view = await readViewAs(superAdminId)
  if (!view) return null
  const { data: restaurant } = await createAdminClient().from('platform_restaurants').select('name, operations_enabled').eq('id', view.restaurantId).maybeSingle()
  if (!restaurant?.operations_enabled) return null
  const result = await getRestaurantPlan(view.restaurantId)
  return {
    id: superAdminId, role: 'admin', restaurantId: view.restaurantId, restaurantName: restaurant.name ?? null, workspaceReady: true,
    subscription: result.error ? 'unverified' : result.plan ? 'ok' : 'ended', subscriptionDaysLeft: result.plan?.daysLeft ?? null, viewOnly: true,
  }
}
