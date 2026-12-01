import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { isRole, type Role } from '@/lib/roles'
import { getRestaurantPlan } from '@/lib/subscription'
import { redirect } from 'next/navigation'
import { stampMatches } from '@/lib/password-stamp'

/** ended: no current plan. unverified: the plan could not be checked. */
export type SubscriptionState = 'ok' | 'ended' | 'unverified' | null
type CurrentUser = {
  id: string; role: Role; restaurantId: string | null; restaurantName: string | null; workspaceReady: boolean
  subscription: SubscriptionState
  /** Days until the plan's period end; zero or negative during the grace period. */
  subscriptionDaysLeft: number | null
}

export async function getAuthenticatedUser(): Promise<CurrentUser | null> {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return null
  const supabase = createAdminClient()
  const { data, error } = await supabase.from('admin_users').select('*').eq('id', session.user.id).maybeSingle()
  if (error || !data || !isRole(data.role) || data.active === false) return null
  // Signed in with a password that has since been changed or reset: treat as signed out.
  if (!stampMatches(session.user.pwd, data.password_hash)) return null
  let workspaceReady = data.role === 'super_admin'
  let restaurantName: string | null = null
  let subscription: SubscriptionState = null
  let subscriptionDaysLeft: number | null = null
  if (data.role !== 'super_admin' && data.restaurant_id) {
    const { data: restaurant, error: restaurantError } = await supabase.from('platform_restaurants').select('name, status, operations_enabled').eq('id', data.restaurant_id).maybeSingle()
    if (restaurantError || restaurant?.status !== 'active') return null
    workspaceReady = restaurant.operations_enabled === true
    restaurantName = restaurant.name ?? null
    if (workspaceReady) {
      // An activated workspace stays open only while its plan is current.
      const result = await getRestaurantPlan(data.restaurant_id)
      subscription = result.error ? 'unverified' : result.plan ? 'ok' : 'ended'
      subscriptionDaysLeft = result.plan?.daysLeft ?? null
      if (subscription !== 'ok') workspaceReady = false
    }
  }
  return { id: data.id, role: data.role, restaurantId: data.restaurant_id ?? null, restaurantName, workspaceReady, subscription, subscriptionDaysLeft }
}

// API routes and mutations keep denying operational access until setup is complete.
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const user = await getAuthenticatedUser()
  return user?.workspaceReady ? user : null
}

export async function requireRestaurantUser(): Promise<CurrentUser & { restaurantId: string }> {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')
  if (user.role === 'super_admin') redirect('/platform')
  if (!user.workspaceReady || !user.restaurantId) redirect('/workspace-setup')
  return { ...user, restaurantId: user.restaurantId }
}
