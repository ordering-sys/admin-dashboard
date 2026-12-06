import { requirePlatformStaff } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { twoStepAvailable, twoStepEnabled } from '@/lib/two-step'
import { PlatformAccount, type SuperAdminRow } from '@/components/PlatformAccount'

export const dynamic = 'force-dynamic'

/** Super admin's own account (profile, password, two-step sign-in) and the list of super admins. */
export default async function PlatformAccountPage() {
  const actor = await requirePlatformStaff()
  const db = createAdminClient()
  const { data } = await db.from('admin_users').select('*').eq('role', 'super_admin').order('created_at', { ascending: true })
  const rows = (data ?? []) as Record<string, unknown>[]
  const available = rows.length > 0 && twoStepAvailable(rows[0])
  const admins: SuperAdminRow[] = rows.map(row => ({
    id: String(row.id), name: String(row.name ?? ''), email: String(row.email ?? ''),
    active: row.active !== false, twoStep: twoStepEnabled(row as never), me: row.id === actor.id,
    role: row.platform_role === 'support' ? 'support' : 'owner',
  }))
  const me = rows.find(row => row.id === actor.id)
  return <PlatformAccount
    name={String(me?.name ?? '')} email={String(me?.email ?? '')} admins={admins}
    twoStep={{
      available, enabled: !!me && twoStepEnabled(me as never),
      enabledAt: typeof me?.totp_enabled_at === 'string' ? me.totp_enabled_at : null,
      backupLeft: Array.isArray(me?.totp_backup_codes) ? me.totp_backup_codes.length : 0,
    }} />
}
