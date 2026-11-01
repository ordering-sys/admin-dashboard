/** Owner-facing shop URL, separate from the general service/pricing website. */
export function ownerSiteHref(pathname = '/order', base = process.env.NEXT_PUBLIC_OWNER_SITE_URL): string | null {
  try {
    const site = new URL(base ?? '')
    if (!['http:', 'https:'].includes(site.protocol) || site.username || site.password) return null
    return new URL(pathname, site.origin).href
  } catch { return null }
}
