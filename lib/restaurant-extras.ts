/*
 * Extra tables and staff places for one restaurant, on top of its plan. Client-safe.
 * The maximums match the checks in database/RESTAURANT-EXTRAS-SETUP.sql.
 */
export const EXTRA_LIMITS = { tables: 1000, staff: 500 } as const

export type RestaurantExtras = {
  tables: number
  staff: number
  /** Last day they count (YYYY-MM-DD, Cambodia), or null for no end date. */
  expiresOn: string | null
  reason: string
  /** False once the end date has passed: the plan's own allowance applies again. */
  active: boolean
}

/** 'ready' = table exists; 'missing' = SQL not applied; 'unavailable' = could not be loaded. */
export type ExtrasStatus = 'ready' | 'missing' | 'unavailable'
