import { requirePlatformOwner } from '@/lib/platform'
import { loadRateLimitSettings } from '@/lib/rate-limit-settings'
import { loadSignInBlocks } from '@/lib/rate-limit-blocks'
import { RateLimitBoard } from '@/components/platform/RateLimitBoard'

/** Super admin: change every rate limit, see who is blocked from signing in, and let them back in. */
export default async function PlatformRateLimitsPage() {
  await requirePlatformOwner()
  const settings = await loadRateLimitSettings()
  const blocks = await loadSignInBlocks(settings.values)
  return <RateLimitBoard settings={settings.values} settingsStatus={settings.status} blocks={blocks} now={new Date().toISOString()} />
}
