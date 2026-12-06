import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

/**
 * "View as shop": the super admin opens one shop's admin exactly as its owner sees it, read-only.
 * A signed cookie names the shop and the super admin; it lasts one hour. Pages accept it through
 * requireRestaurantUser, and getTenantActor accepts it only for reads, so every change is refused.
 */
export const VIEW_AS_COOKIE = 'ps_view_as'
export const VIEW_AS_MINUTES = 60

type ViewAs = { restaurantId: string; adminId: string; expires: number }

function key(): string | null {
  const secret = process.env.NEXTAUTH_SECRET
  return secret && secret.length >= 16 ? secret : null
}

function sign(body: string, secret: string) {
  return createHmac('sha256', `view-as:${secret}`).update(body).digest('base64url')
}

export function viewAsCookieValue(restaurantId: string, adminId: string): string | null {
  const secret = key()
  if (!secret) return null
  const body = Buffer.from(JSON.stringify({ r: restaurantId, a: adminId, e: Date.now() + VIEW_AS_MINUTES * 60_000 })).toString('base64url')
  return `${body}.${sign(body, secret)}`
}

/** The shop this super admin is viewing, or null (no cookie, wrong admin, bad signature, expired). */
export async function readViewAs(adminId: string): Promise<ViewAs | null> {
  const secret = key()
  const raw = (await cookies()).get(VIEW_AS_COOKIE)?.value
  if (!secret || !raw) return null
  const [body, mac] = raw.split('.')
  if (!body || !mac) return null
  const expected = Buffer.from(sign(body, secret))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString()) as { r?: unknown; a?: unknown; e?: unknown }
    if (typeof data.r !== 'string' || data.a !== adminId || typeof data.e !== 'number' || data.e < Date.now()) return null
    return { restaurantId: data.r, adminId, expires: data.e }
  } catch {
    return null
  }
}
