import { requirePlatformOwner } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { PlatformAccount } from '@/components/PlatformAccount'

/** Super admin's own account: name, email and password change. */
export default async function PlatformAccountPage() {
  const actor = await requirePlatformOwner()
  const { data } = await createAdminClient().from('admin_users').select('name, email').eq('id', actor.id).maybeSingle()
  return <PlatformAccount name={String(data?.name ?? '')} email={String(data?.email ?? '')} />
}
