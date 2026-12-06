import 'server-only'
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { currentRateLimits, type RateLimitSetting } from '@/lib/rate-limit-settings'

/*
 * Sign-in protection for the admin login (super admin, shop admins and staff).
 *
 * Built for shops where staff and guests share one Wi-Fi and phones change networks, so one
 * person's mistakes must not lock out anyone else. In order of what is checked:
 *
 *   1. Known device (OWASP "device cookie"). After a correct sign-in the browser gets a signed,
 *      HttpOnly cookie for that account, valid 90 days, sent only to /api/auth. On that device only
 *      its OWN wrong passwords count (login:d), on any Wi-Fi or mobile data. Nobody else can block
 *      it. (The super admin's change-password form isn't under /api/auth, so it uses rules 2-3.)
 *   2. Known network. After a correct sign-in, that network is trusted for that email for 21 days
 *      (covers a cleared browser on the shop computer). Only the per-email-and-network rule applies.
 *   3. Anything else (a new device on a new network, or an attacker): all three rules.
 *
 *   - Only WRONG passwords count (and emails with no account). A correct sign-in never does.
 *   - With no client IP (no trusted proxy header) the network rule is skipped, so users don't
 *     all share one "unknown" network.
 *
 * Rules (set by the super admin in /platform/rate-limits, defaults in lib/rate-limit-rules.ts):
 *   login_email_device  wrong passwords for one email on one device or network  (5 per 15 minutes)
 *   login_email         wrong passwords for one email from anywhere             (20 per hour)
 *   login_network       wrong passwords from one network, any email             (30 per 15 minutes)
 *
 * Counters live in Supabase (guest_rate_limits, owner-website/database/RATE-LIMIT-SETUP.sql) so
 * every server shares them. Names hold hashes, never an email or IP:
 *   login:d:<email>:<device>   login:ei:<email>:<ip>   login:e:<email>   login:i:<ip>   trust:<email>:<ip>
 * If the database can't be reached, each server counts in memory instead.
 */

export const LOGIN_KEY_PREFIX = 'login:'
const TRUST_DAYS = 21
const DEVICE_DAYS = 90
const sha = (value: string) => createHash('sha256').update(value).digest('hex')
export const normalizeLoginEmail = (email: string) => email.trim().toLowerCase().slice(0, 200)
export const loginEmailHash = (email: string) => sha(`email:${normalizeLoginEmail(email)}`)
const loginIpHash = (ip: string) => sha(`ip:${ip}`)

type RuleKey = 'login_email_device' | 'login_email' | 'login_network'

/** Which rule a counter belongs to, and the hashes in it. Null for any other counter. */
export function parseLoginKey(key: string): { rule: RuleKey; email?: string; ip?: string; device?: string } | null {
  const parts = key.split(':')
  if (parts[0] !== 'login') return null
  if (parts[1] === 'd' && parts.length === 4) return { rule: 'login_email_device', email: parts[2], device: parts[3] }
  if (parts[1] === 'ei' && parts.length === 4) return { rule: 'login_email_device', email: parts[2], ip: parts[3] }
  if (parts[1] === 'e' && parts.length === 3) return { rule: 'login_email', email: parts[2] }
  if (parts[1] === 'i' && parts.length === 3) return { rule: 'login_network', ip: parts[2] }
  return null
}

/** The client IP, read only from headers the host sets itself (same rules as owner-website/lib/rate-limit.ts). */
export function loginClientIp(headers: Record<string, string | string[] | undefined> | Headers | undefined): string {
  const get = (name: string) => {
    const raw = headers instanceof Headers ? headers.get(name) : [headers?.[name]].flat()[0]
    return raw?.split(',')[0]?.trim() || undefined
  }
  let ip: string | undefined
  if (process.env.VERCEL) {
    // Vercel overwrites these with the real client IP; other headers come from the client.
    ip = get('x-vercel-forwarded-for') || get('x-real-ip') || get('x-forwarded-for')
  } else {
    const trusted = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase()
    ip = trusted ? get(trusted) : get('x-real-ip') || get('x-forwarded-for')
  }
  return (ip || 'unknown').slice(0, 64)
}

// ---- Device cookie (OWASP "device cookies") ---------------------------------------------------
// Value: <device id>.<expires ms>.<HMAC-SHA256 of email hash, device id and expiry>, signed with
// NEXTAUTH_SECRET. One cookie per account per browser, named from an HMAC so the name doesn't
// reveal the email. HttpOnly: page scripts can't read or copy it. Without the secret it is off.

const DEVICE_ID = /^[0-9a-f]{32}$/
const deviceSecret = () => process.env.NEXTAUTH_SECRET || ''
const hmac = (value: string) => createHmac('sha256', deviceSecret()).update(value).digest('base64url')
const deviceCookieName = (emailHash: string) => `adm_dev_${hmac(`name:${emailHash}`).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`

/** The verified device id for this email on this browser, or null. Never throws. */
async function readDevice(emailHash: string): Promise<string | null> {
  if (!deviceSecret()) return null
  try {
    const raw = (await cookies()).get(deviceCookieName(emailHash))?.value
    const [id, expires, signature] = raw?.split('.') ?? []
    if (!id || !expires || !signature || !DEVICE_ID.test(id) || !/^\d{13}$/.test(expires) || Number(expires) <= Date.now()) return null
    const expected = Buffer.from(hmac(`device:${emailHash}:${id}:${expires}`))
    const given = Buffer.from(signature)
    return given.length === expected.length && timingSafeEqual(given, expected) ? id : null
  } catch {
    return null
  }
}

/** Gives this browser a device cookie for this email (keeping its id), valid 90 days. Best effort. */
async function issueDevice(emailHash: string, existing: string | null) {
  if (!deviceSecret()) return
  try {
    const id = existing ?? randomBytes(16).toString('hex')
    const expires = String(Date.now() + DEVICE_DAYS * 86_400_000)
    ;(await cookies()).set(deviceCookieName(emailHash), `${id}.${expires}.${hmac(`device:${emailHash}:${id}:${expires}`)}`, {
      // Sent only to the sign-in endpoint, not with every page, to keep it out of other requests.
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth', maxAge: DEVICE_DAYS * 86_400,
    })
  } catch (error) {
    console.warn('Device cookie not set:', error instanceof Error ? error.message : error)
  }
}

// ---- Counters ---------------------------------------------------------------------------------

type Counter = { key: string; rule: RuleKey; setting: RateLimitSetting }
type Plan = { counters: Counter[]; trustKey: string | null; clearKeys: string[]; emailHash: string; device: string | null }

/** Which counters apply to this email on this browser and network. Disabled rules are left out. */
async function planFor(email: string, ip: string): Promise<Plan> {
  const settings = await currentRateLimits()
  const emailHash = loginEmailHash(email)
  const ipHash = loginIpHash(ip)
  const device = await readDevice(emailHash)
  const deviceKey = device ? `login:d:${emailHash}:${device}` : null
  const networkKey = `login:ei:${emailHash}:${ipHash}`
  const on = (counter: Counter | null): counter is Counter => Boolean(counter?.setting?.enabled)
  // A known device: only its own wrong passwords count, wherever it is.
  if (deviceKey) return { counters: [{ key: deviceKey, rule: 'login_email_device' as const, setting: settings.login_email_device }].filter(on), trustKey: null, clearKeys: [deviceKey, networkKey], emailHash, device }
  const known = ip !== 'unknown'
  return {
    counters: [
      { key: networkKey, rule: 'login_email_device' as const, setting: settings.login_email_device },
      { key: `login:e:${emailHash}`, rule: 'login_email' as const, setting: settings.login_email },
      known ? { key: `login:i:${ipHash}`, rule: 'login_network' as const, setting: settings.login_network } : null,
    ].filter(on),
    trustKey: known ? `trust:${emailHash}:${ipHash}` : null,
    clearKeys: [networkKey],
    emailHash,
    device: null,
  }
}

// In-memory fallback for when the shared counters can't be reached. Bounded.
const MAX_KEYS = 20_000
const memory = new Map<string, { count: number; resetAt: number }>()
function memoryGet(key: string, now: number) {
  const entry = memory.get(key)
  return entry && entry.resetAt > now ? entry : null
}
function memorySet(key: string, count: number, resetAt: number, now: number) {
  if (!memory.has(key) && memory.size >= MAX_KEYS) {
    for (const [old, value] of memory) if (value.resetAt <= now) memory.delete(old)
    if (memory.size >= MAX_KEYS) memory.delete(memory.keys().next().value as string)
  }
  memory.set(key, { count, resetAt })
}

let warnedFallback = false
function warnFallback() {
  if (warnedFallback) return
  warnedFallback = true
  console.warn('Shared sign-in counters unavailable (apply owner-website/database/RATE-LIMIT-SETUP.sql); counting per server.')
}

export type LoginGate = { blocked: false } | { blocked: true; retryMinutes: number }

/**
 * Before the password is checked: is this sign-in blocked right now? Counts nothing.
 * Blocked when the wrong passwords already reached a rule's limit.
 */
export async function checkLogin(email: string, ip: string): Promise<LoginGate> {
  const { counters, trustKey } = await planFor(email, ip)
  if (!counters.length) return { blocked: false }
  const now = Date.now()
  const keys = counters.map(counter => counter.key).concat(trustKey ? [trustKey] : [])
  const found = new Map<string, { count: number; resetAt: number }>()
  try {
    const { data, error } = await createAdminClient().from('guest_rate_limits').select('key, count, reset_at').in('key', keys).gt('reset_at', new Date(now).toISOString())
    if (error) throw error
    for (const row of data ?? []) found.set(String(row.key), { count: Number(row.count), resetAt: Date.parse(String(row.reset_at)) })
  } catch {
    warnFallback()
    for (const key of keys) {
      const entry = memoryGet(key, now)
      if (entry) found.set(key, entry)
    }
  }
  // On a network this email has signed in from, only its own per-network rule applies.
  const trusted = trustKey !== null && found.has(trustKey)
  const applying = trusted ? counters.filter(counter => counter.rule === 'login_email_device') : counters
  const over = applying.flatMap(counter => {
    const entry = found.get(counter.key)
    return entry && entry.count >= counter.setting.limit ? [entry] : []
  })
  if (over.length) {
    const until = Math.max(...over.map(entry => entry.resetAt))
    return { blocked: true, retryMinutes: Math.max(1, Math.ceil((until - now) / 60_000)) }
  }
  return await withinBurst(email, ip) ? { blocked: false } : { blocked: true, retryMinutes: 1 }
}

/*
 * Burst guard. The rules above count wrong passwords AFTER the password is checked, so many
 * guesses sent at the same instant could all pass the check before any is counted. This counts
 * EVERY attempt atomically, in one database call, with limits no person reaches by hand:
 *   10 a minute for one email on one device or network, 60 a minute from one network.
 * Fixed on purpose (not on the settings page): it only stops scripts.
 */
const BURST_WINDOW_MS = 60_000
async function withinBurst(email: string, ip: string): Promise<boolean> {
  const emailHash = loginEmailHash(email)
  const device = await readDevice(emailHash)
  const ipHash = loginIpHash(ip)
  const rules = device
    ? [{ key: `login:b:d:${device}`, limit: 10 }]
    : [{ key: `login:b:e:${emailHash}:${ipHash}`, limit: 10 }, ...(ip !== 'unknown' ? [{ key: `login:b:i:${ipHash}`, limit: 60 }] : [])]
  try {
    const { data, error } = await createAdminClient().rpc('guest_rate_limit_allow', {
      p_keys: rules.map(rule => rule.key), p_limits: rules.map(rule => rule.limit), p_window_ms: rules.map(() => BURST_WINDOW_MS),
    })
    if (error || typeof data !== 'boolean') throw error ?? new Error('unexpected result')
    return data
  } catch {
    warnFallback()
    const now = Date.now()
    let ok = true
    for (const rule of rules) {
      const entry = memoryGet(rule.key, now)
      const count = (entry?.count ?? 0) + 1
      memorySet(rule.key, count, entry?.resetAt ?? now + BURST_WINDOW_MS, now)
      if (count > rule.limit) ok = false
    }
    return ok
  }
}

/** After a wrong password (or an email with no account): adds one to each counter that applies. */
export async function recordLoginFailure(email: string, ip: string): Promise<void> {
  const { counters } = await planFor(email, ip)
  if (!counters.length) return
  try {
    const { error } = await createAdminClient().rpc('guest_rate_limit_allow', {
      p_keys: counters.map(counter => counter.key),
      p_limits: counters.map(counter => counter.setting.limit),
      p_window_ms: counters.map(counter => counter.setting.windowSeconds * 1000),
    })
    if (error) throw error
  } catch {
    warnFallback()
    const now = Date.now()
    for (const counter of counters) {
      const entry = memoryGet(counter.key, now)
      memorySet(counter.key, (entry?.count ?? 0) + 1, entry?.resetAt ?? now + counter.setting.windowSeconds * 1000, now)
    }
  }
}

/**
 * After a correct password: clears this person's own wrong tries on this device and network,
 * remembers the device (cookie, 90 days) and trusts the network for this email (21 days).
 * Counters other people built up are left alone. Best effort: never stops the sign-in.
 */
export async function recordLoginSuccess(email: string, ip: string): Promise<void> {
  const plan = await planFor(email, ip)
  const ipHash = loginIpHash(ip)
  const trustKey = ip !== 'unknown' ? `trust:${plan.emailHash}:${ipHash}` : null
  const now = Date.now()
  const trustUntil = now + TRUST_DAYS * 86_400_000
  await issueDevice(plan.emailHash, plan.device)
  try {
    const db = createAdminClient()
    const cleared = await db.from('guest_rate_limits').delete().in('key', plan.clearKeys)
    if (cleared.error) throw cleared.error
    if (trustKey) {
      const trusted = await db.from('guest_rate_limits').upsert({ key: trustKey, count: 1, reset_at: new Date(trustUntil).toISOString() })
      if (trusted.error) throw trusted.error
    }
  } catch {
    warnFallback()
    for (const key of plan.clearKeys) memory.delete(key)
    if (trustKey) memorySet(trustKey, 1, trustUntil, now)
  }
}
