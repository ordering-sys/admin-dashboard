/*
 * Plan permissions ("perks"): what a plan unlocks for its shops. Stored as one list of names in
 * platform_plans.perks, so adding a permission later needs NO database change — only a name here.
 *
 *   custom_colors          the Colors tab on the Guest website page
 *   template:<key>         one seasonal template (keys from lib/seasonal-templates.ts)
 *
 * Client-safe (no server imports). The guest site reads the same names in
 * owner-website/types/restaurant-actions.ts.
 */
import { SEASONAL_TEMPLATE_KEYS } from '@/lib/seasonal-templates'

export const PERK_CUSTOM_COLORS = 'custom_colors'
export const templatePerk = (key: string) => `template:${key}`

/** Every permission a plan can grant today. */
export const ALL_PERKS: readonly string[] = [PERK_CUSTOM_COLORS, ...SEASONAL_TEMPLATE_KEYS.map(templatePerk)]
export const isPerk = (value: unknown): value is string => typeof value === 'string' && ALL_PERKS.includes(value)

/** Seasonal template keys contained in a perk list. */
export const templatesFromPerks = (perks: readonly string[]) =>
  perks.filter(perk => perk.startsWith('template:')).map(perk => perk.slice('template:'.length)).filter(key => SEASONAL_TEMPLATE_KEYS.includes(key))
