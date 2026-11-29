import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getRestaurantPlan } from '@/lib/subscription'
import { SEASONAL_TEMPLATE_KEYS } from '@/lib/seasonal-templates'
import { PERK_CUSTOM_COLORS, templatesFromPerks } from '@/lib/perks'

/**
 * What a restaurant's current plan unlocks on its guest website (platform_plans.perks).
 * - `ready: false` means PLAN-PERKS-SETUP.sql is not applied yet: everything stays allowed, as before.
 * - No current plan: nothing is unlocked (the workspace is locked anyway).
 */
export type PlanPerks = { ready: boolean; planName: string | null; customColors: boolean; templates: string[] }

export const getPlanPerks = cache(async (restaurantId: string): Promise<PlanPerks> => {
  const { plan } = await getRestaurantPlan(restaurantId)
  if (!plan?.planId) return { ready: true, planName: null, customColors: false, templates: [] }
  const { data, error } = await createAdminClient().from('platform_plans').select('perks').eq('id', plan.planId).maybeSingle()
  if (error) return { ready: false, planName: plan.planName, customColors: true, templates: [...SEASONAL_TEMPLATE_KEYS] }
  const perks: string[] = Array.isArray(data?.perks) ? data.perks.filter((perk: unknown): perk is string => typeof perk === 'string') : []
  return { ready: true, planName: plan.planName, customColors: perks.includes(PERK_CUSTOM_COLORS), templates: templatesFromPerks(perks) }
})
