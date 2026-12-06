import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { RATE_LIMIT_RULES, WINDOW_CHOICES, type RateLimitValue } from '@/lib/rate-limit-rules'

/*
 * Rate-limit settings from platform_rate_limits, merged over the defaults in lib/rate-limit-rules.ts.
 * A saved value outside a rule's range is ignored (the default applies), so a bad row can never
 * lock everyone out. If the table is missing or can't be read, the defaults apply.
 */

export type RateLimitSetting = RateLimitValue & { custom: boolean; updatedAt: string | null }
/** ready: loaded. missing: the SQL isn't applied yet. unavailable: the read failed (try again). */
export type LoadStatus = 'ready' | 'missing' | 'unavailable'
export type RateLimitSettings = { status: LoadStatus; values: Record<string, RateLimitSetting> }

/** True when an error means the table doesn't exist yet, not that the read failed. */
export const isMissingTable = (error: { code?: string } | null | undefined) => error?.code === '42P01' || error?.code === 'PGRST205'

function defaults(): Record<string, RateLimitSetting> {
  return Object.fromEntries(RATE_LIMIT_RULES.map(rule => [rule.key, { limit: rule.defaultLimit, windowSeconds: rule.defaultWindow, enabled: true, custom: false, updatedAt: null }]))
}

/** Always fresh: for the settings page. */
export async function loadRateLimitSettings(): Promise<RateLimitSettings> {
  const values = defaults()
  const { data, error } = await createAdminClient().from('platform_rate_limits').select('key, max_attempts, window_seconds, enabled, updated_at').limit(100)
  if (error) {
    if (!isMissingTable(error)) console.error('Rate limit settings not loaded:', error.message)
    return { status: isMissingTable(error) ? 'missing' : 'unavailable', values }
  }
  for (const row of data ?? []) {
    const rule = RATE_LIMIT_RULES.find(item => item.key === row.key)
    if (!rule) continue
    const limit = Number(row.max_attempts)
    const windowSeconds = Number(row.window_seconds)
    if (!Number.isInteger(limit) || limit < rule.min || limit > rule.max || !WINDOW_CHOICES.includes(windowSeconds)) continue
    values[rule.key] = { limit, windowSeconds, enabled: row.enabled !== false, custom: true, updatedAt: typeof row.updated_at === 'string' ? row.updated_at : null }
  }
  return { status: 'ready', values }
}

/** How long a server keeps settings before reading them again. Shown on the page. */
export const SETTINGS_REFRESH_SECONDS = 30
let cached: { at: number; values: Record<string, RateLimitSetting> } | null = null

/** For sign-in checks: read at most every 30 seconds per server. Never throws. */
export async function currentRateLimits(): Promise<Record<string, RateLimitSetting>> {
  if (cached && Date.now() - cached.at < SETTINGS_REFRESH_SECONDS * 1000) return cached.values
  try {
    const { values } = await loadRateLimitSettings()
    cached = { at: Date.now(), values }
    return values
  } catch {
    return cached?.values ?? defaults()
  }
}

/** After a save, this server uses the new values straight away. */
export function forgetCachedRateLimits() {
  cached = null
}
