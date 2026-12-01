import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

/** Main admin address for super admins and every restaurant, e.g. "admin.joubknea.com". */
export function adminMainDomain(): string | null {
  return process.env.ADMIN_MAIN_DOMAIN?.trim().toLowerCase() || null
}

/** Root for free restaurant admin names (kopihouse.<root>); defaults to the main admin domain. */
export function adminSubdomainRoot(): string | null {
  return process.env.ADMIN_SUBDOMAIN_ROOT?.trim().toLowerCase().replace(/^\.+|\.+$/g, '') || adminMainDomain()
}

/** Hostname of the incoming request, lower-cased and without port. */
export function requestHost(headers: Record<string, string | string[] | undefined> | Headers | undefined): string | null {
  const get = (name: string) => headers instanceof Headers ? headers.get(name) : [headers?.[name]].flat()[0]
  const raw = get('x-forwarded-host') ?? get('host')
  return raw?.split(',')[0].trim().toLowerCase().replace(/:\d+$/, '') || null
}

/**
 * The restaurant that owns this admin address, or null for the main/shared address.
 * Throws when the lookup fails, so sign-in fails closed instead of opening the domain to everyone.
 */
export async function restaurantForAdminHost(host: string | null): Promise<string | null> {
  if (!host || host === adminMainDomain() || host === 'localhost' || host.endsWith('.vercel.app')) return null
  const { data, error } = await createAdminClient().from('platform_restaurants').select('id').eq('admin_custom_domain', host).maybeSingle()
  if (error) throw new Error('WorkspaceUnavailable')
  return data?.id ?? null
}
