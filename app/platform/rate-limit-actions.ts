'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { requirePlatformOwner } from '@/lib/platform'
import type { FormState } from '@/lib/platform-schema'
import { getT } from '@/lib/i18n-server'
import { writeAudit } from '@/lib/platform-audit'
import { rateLimitProblem, rateLimitRule, windowLabel } from '@/lib/rate-limit-rules'
import { forgetCachedRateLimits, isMissingTable, loadRateLimitSettings, SETTINGS_REFRESH_SECONDS } from '@/lib/rate-limit-settings'
import { loginEmailHash, normalizeLoginEmail } from '@/lib/login-limit'

/*
 * Super admin actions for /platform/rate-limits. Every change is audited under "rate_limits".
 * Counters (guest_rate_limits) and settings (platform_rate_limits) are service-role only.
 */

const PAGE = '/platform/rate-limits'
const HASH = /^[0-9a-f]{64}$/
const setupMissing = (error: { code?: string }) => isMissingTable(error)
const describe = (value: { limit: number; windowSeconds: number; enabled: boolean }) =>
  value.enabled ? `${value.limit} per ${windowLabel(value.windowSeconds).en}` : 'Off'

function done() {
  forgetCachedRateLimits()
  revalidatePath(PAGE)
}

export async function saveRateLimit(key: string, limit: number, windowSeconds: number, enabled: boolean): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const rule = rateLimitRule(key)
  if (!rule || typeof enabled !== 'boolean') return { error: t('Choose a valid limit.', 'សូមជ្រើសរើសដែនកំណត់ត្រឹមត្រូវ។') }
  const value = { limit: Number(limit), windowSeconds: Number(windowSeconds), enabled }
  const problem = rateLimitProblem(rule, value)
  if (problem) return { error: t(problem) }

  const db = createAdminClient()
  const before = (await loadRateLimitSettings()).values[key]
  const { error } = await db.from('platform_rate_limits').upsert({
    key, max_attempts: value.limit, window_seconds: value.windowSeconds, enabled, updated_at: new Date().toISOString(), updated_by: actor.id,
  })
  if (error) {
    console.error('Rate limit save failed:', error.message)
    if (setupMissing(error)) return { error: t('Apply database/RATE-LIMIT-SETTINGS-SETUP.sql in Supabase to change limits.', 'សូមអនុវត្ត database/RATE-LIMIT-SETTINGS-SETUP.sql នៅក្នុង Supabase ដើម្បីប្តូរដែនកំណត់។') }
    return { error: t('Could not save the limit. Please try again.', 'មិនអាចរក្សាទុកដែនកំណត់បានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  await writeAudit(db, actor.id, 'rate_limits', actor.id, `Changed limit: ${rule.label.en}`,
    { name: rule.label.en, limit: describe(before) }, { name: rule.label.en, limit: describe(value) })
  done()
  return { success: t(`Saved. Every server uses it within ${SETTINGS_REFRESH_SECONDS} seconds.`, `បានរក្សាទុក។ ម៉ាស៊ីនមេទាំងអស់នឹងប្រើវាក្នុងរយៈពេល ${SETTINGS_REFRESH_SECONDS} វិនាទី។`) }
}

export async function resetRateLimit(key: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const rule = rateLimitRule(key)
  if (!rule) return { error: t('Choose a valid limit.', 'សូមជ្រើសរើសដែនកំណត់ត្រឹមត្រូវ។') }
  const db = createAdminClient()
  const before = (await loadRateLimitSettings()).values[key]
  const { error } = await db.from('platform_rate_limits').delete().eq('key', key)
  if (error) {
    console.error('Rate limit reset failed:', error.message)
    return { error: t('Could not reset the limit. Please try again.', 'មិនអាចកំណត់ដែនកំណត់ឡើងវិញបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  await writeAudit(db, actor.id, 'rate_limits', actor.id, `Reset to default: ${rule.label.en}`,
    { name: rule.label.en, limit: describe(before) }, { name: rule.label.en, limit: describe({ limit: rule.defaultLimit, windowSeconds: rule.defaultWindow, enabled: true }) })
  done()
  return { success: t('Back to the default.', 'បានត្រឡប់ទៅលំនាំដើមវិញ។') }
}

/** Deletes sign-in counters. Returns false when the counters table can't be reached. */
async function clearCounters(filters: { eq?: string; like?: string }[]) {
  const db = createAdminClient()
  for (const filter of filters) {
    const query = db.from('guest_rate_limits').delete()
    const { error } = filter.eq ? await query.eq('key', filter.eq) : await query.like('key', filter.like!)
    if (error) {
      console.error('Sign-in unblock failed:', error.message)
      return false
    }
  }
  return true
}

async function unblockFailed() {
  const t = await getT()
  return { error: t('Could not unblock. Apply owner-website/database/RATE-LIMIT-SETUP.sql in Supabase, then try again.', 'មិនអាចដោះការរារាំងបានទេ។ សូមអនុវត្ត owner-website/database/RATE-LIMIT-SETUP.sql នៅក្នុង Supabase រួចព្យាយាមម្តងទៀត។') }
}

/**
 * Whether any network is still blocked from signing in. Network counters don't say which
 * account used them, so an email unblock can't promise the person gets in.
 */
async function anyNetworkBlocked() {
  const setting = (await loadRateLimitSettings()).values.login_network
  if (!setting?.enabled) return false
  const { data, error } = await createAdminClient().from('guest_rate_limits').select('key')
    .like('key', 'login:i:%').gte('count', setting.limit).gt('reset_at', new Date().toISOString()).limit(1)
  return !error && (data?.length ?? 0) > 0
}

/** "Sign-in block cleared for …", plus a warning when a network block could still stop them. */
async function clearedMessage(who: { en: string; km: string }) {
  const t = await getT()
  const cleared = t(`Sign-in block cleared for ${who.en}.`, `បានដោះការរារាំងការចូលសម្រាប់ ${who.km}។`)
  return await anyNetworkBlocked()
    ? `${cleared} ${t('A network is also blocked. If they still can’t sign in, unblock it in the list.', 'បណ្តាញមួយក៏ត្រូវបានរារាំងដែរ។ ប្រសិនបើពួកគេនៅតែមិនអាចចូលបាន សូមដោះការរារាំងវានៅក្នុងបញ្ជី។')}`
    : `${cleared} ${t('They can sign in now.', 'ពួកគេអាចចូលបានឥឡូវនេះ។')}`
}

async function accountLabel(emailHash: string) {
  const { data } = await createAdminClient().from('admin_users').select('email').limit(10000)
  return (data ?? []).map(row => String(row.email ?? '')).find(email => email && loginEmailHash(email) === emailHash) ?? null
}

/** Unblocks one email everywhere (all networks). Takes the hash shown on the page. */
export async function unblockAccount(emailHash: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!HASH.test(emailHash)) return { error: t('Choose a valid account.', 'សូមជ្រើសរើសគណនីត្រឹមត្រូវ។') }
  if (!await clearCounters([{ eq: `login:e:${emailHash}` }, { like: `login:ei:${emailHash}:%` }, { like: `login:d:${emailHash}:%` }])) return unblockFailed()
  const email = await accountLabel(emailHash)
  await writeAudit(createAdminClient(), actor.id, 'rate_limits', actor.id, 'Unblocked sign-in', {}, { name: `Sign-in unblocked: ${email ?? 'email with no account'}` })
  done()
  return { success: await clearedMessage(email ? { en: email, km: email } : { en: 'this email', km: 'អ៊ីមែលនេះ' }) }
}

/** Unblocks an email typed by the super admin, whether or not it is blocked or has an account. */
export async function unblockEmail(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const email = normalizeLoginEmail(String(form.get('email') ?? ''))
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: t('Enter a valid email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលត្រឹមត្រូវ។') }
  const hash = loginEmailHash(email)
  if (!await clearCounters([{ eq: `login:e:${hash}` }, { like: `login:ei:${hash}:%` }, { like: `login:d:${hash}:%` }])) return unblockFailed()
  await writeAudit(createAdminClient(), actor.id, 'rate_limits', actor.id, 'Unblocked sign-in', {}, { name: `Sign-in unblocked: ${email}` })
  done()
  return { success: await clearedMessage({ en: email, km: email }) }
}

/** Unblocks one network, and every email tried from it. */
export async function unblockNetwork(ipHash: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!HASH.test(ipHash)) return { error: t('Choose a valid network.', 'សូមជ្រើសរើសបណ្តាញត្រឹមត្រូវ។') }
  if (!await clearCounters([{ eq: `login:i:${ipHash}` }, { like: `login:ei:%:${ipHash}` }])) return unblockFailed()
  await writeAudit(createAdminClient(), actor.id, 'rate_limits', actor.id, 'Unblocked network', {}, { name: 'Sign-in unblocked: one network' })
  done()
  return { success: t('Network unblocked.', 'បានដោះការរារាំងបណ្តាញ។') }
}

/** Clears every sign-in counter: everyone starts again from zero. Guest website counters are kept. */
export async function clearSignInBlocks(): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!await clearCounters([{ like: 'login:%' }])) return unblockFailed()
  await writeAudit(createAdminClient(), actor.id, 'rate_limits', actor.id, 'Cleared all sign-in blocks', {}, { name: 'All sign-in blocks cleared' })
  done()
  return { success: t('All sign-in blocks cleared.', 'បានសម្អាតការរារាំងការចូលទាំងអស់។') }
}
