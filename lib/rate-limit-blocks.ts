import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { loginEmailHash, parseLoginKey } from '@/lib/login-limit'
import { isMissingTable, type LoadStatus, type RateLimitSetting } from '@/lib/rate-limit-settings'

/*
 * Who is blocked from signing in right now, for /platform/rate-limits.
 * Counters only hold hashes, so each email hash is matched against the hashes of every account
 * email; an email with no account is shown as such. Networks are never shown as an IP address:
 * only which accounts were tried from them.
 */

export type BlockedAccount = {
  emailHash: string
  email: string | null
  name: string | null
  role: string | null
  restaurant: string | null
  tries: number
  until: string
  /** Blocked on this network only (login_email_device), not everywhere (login_email). */
  oneNetworkOnly: boolean
}
export type BlockedNetwork = { ipHash: string; tries: number; until: string; accounts: string[] }
export type SignInBlocks = {
  status: LoadStatus
  /** The account list couldn't be read, so blocked emails can't be named (not "no account"). */
  namesUnavailable: boolean
  accounts: BlockedAccount[]
  networks: BlockedNetwork[]
}

export async function loadSignInBlocks(settings: Record<string, RateLimitSetting>): Promise<SignInBlocks> {
  const db = createAdminClient()
  const [counters, users, restaurants] = await Promise.all([
    db.from('guest_rate_limits').select('key, count, reset_at').like('key', 'login:%').gt('reset_at', new Date().toISOString()).limit(5000),
    db.from('admin_users').select('email, name, role, restaurant_id').limit(10000),
    db.from('platform_restaurants').select('id, name').limit(10000),
  ])
  if (counters.error) {
    if (!isMissingTable(counters.error)) console.error('Sign-in counters not loaded:', counters.error.message)
    return { status: isMissingTable(counters.error) ? 'missing' : 'unavailable', namesUnavailable: false, accounts: [], networks: [] }
  }
  const namesUnavailable = Boolean(users.error)

  const restaurantName = new Map((restaurants.data ?? []).map(row => [String(row.id), String(row.name ?? '')]))
  const userByHash = new Map((users.data ?? []).filter(user => typeof user.email === 'string').map(user => [loginEmailHash(user.email), user]))
  const label = (hash: string) => userByHash.get(hash)?.email ?? null

  const accounts = new Map<string, BlockedAccount>()
  const networks = new Map<string, BlockedNetwork>()
  const triedFrom = new Map<string, Set<string>>() // ip hash -> email hashes tried from it

  for (const row of counters.data ?? []) {
    const parsed = parseLoginKey(String(row.key))
    if (!parsed) continue
    if (parsed.rule === 'login_email_device' && parsed.ip && parsed.email) {
      triedFrom.set(parsed.ip, (triedFrom.get(parsed.ip) ?? new Set()).add(parsed.email))
    }
    const setting = settings[parsed.rule]
    const tries = Number(row.count)
    const until = String(row.reset_at)
    // Counters hold wrong tries only; reaching the limit blocks the next try (lib/login-limit.ts checkLogin).
    if (!setting?.enabled || !(tries >= setting.limit)) continue

    if (parsed.rule === 'login_network' && parsed.ip) {
      networks.set(parsed.ip, { ipHash: parsed.ip, tries, until, accounts: [] })
    } else if (parsed.email) {
      const user = userByHash.get(parsed.email)
      const current = accounts.get(parsed.email)
      accounts.set(parsed.email, {
        emailHash: parsed.email,
        email: user?.email ?? null,
        name: user?.name ?? null,
        role: user?.role ?? null,
        restaurant: user?.restaurant_id ? restaurantName.get(String(user.restaurant_id)) || null : null,
        tries: Math.max(current?.tries ?? 0, tries),
        until: current && current.until > until ? current.until : until,
        oneNetworkOnly: (current?.oneNetworkOnly ?? true) && parsed.rule === 'login_email_device',
      })
    }
  }

  for (const network of networks.values()) {
    network.accounts = [...(triedFrom.get(network.ipHash) ?? [])].map(hash => label(hash) ?? '').filter(Boolean).sort()
  }
  const byUntil = <T extends { until: string }>(a: T, b: T) => b.until.localeCompare(a.until)
  return { status: 'ready', namesUnavailable, accounts: [...accounts.values()].sort(byUntil), networks: [...networks.values()].sort(byUntil) }
}
