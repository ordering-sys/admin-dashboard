// Pure helper, safe for client and server. No imports, so tests can load it on its own.
// The Terms & Conditions and Privacy Policy live on the general service website
// (public-website), whose address is NEXT_PUBLIC_SITE_URL in this app.

export type LegalUrls = { terms: string; privacy: string }

/** null when the website URL is missing or not http(s), so no broken links are shown. */
export function legalUrls(base: string | undefined): LegalUrls | null {
  try {
    const site = new URL(base ?? '')
    if (site.protocol !== 'http:' && site.protocol !== 'https:') return null
    return { terms: new URL('/terms', site).href, privacy: new URL('/privacy', site).href }
  } catch {
    return null
  }
}
