import { requirePlatformStaff } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadAllNotices } from '@/lib/platform-notices-server'
import { NoticeBoard } from '@/components/platform/NoticeBoard'

/** Super admin: write notices that show at the top of shop owners' and staff's dashboards. */
export default async function PlatformNoticesPage() {
  await requirePlatformStaff()
  const [notices, shops] = await Promise.all([
    loadAllNotices(),
    createAdminClient().from('platform_restaurants').select('id, name, status').order('name').limit(2000),
  ])
  return <NoticeBoard load={notices} shops={(shops.data ?? []).map(row => ({ id: String(row.id), name: String(row.name ?? ''), active: row.status === 'active' }))}
    shopsFailed={!!shops.error} now={new Date().toISOString()} />
}
