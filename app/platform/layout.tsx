import { AdminShell } from '@/components/AdminShell'
import { requirePlatformOwner } from '@/lib/platform'

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePlatformOwner()
  return <AdminShell role={actor.role} siteUrl="/">{children}</AdminShell>
}
