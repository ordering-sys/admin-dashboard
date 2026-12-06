import { AdminShell } from '@/components/AdminShell'
import { requirePlatformOwner } from '@/lib/platform'
import { PlatformBillingAlerts } from '@/components/platform/PlatformBillingAlerts'
import { after } from 'next/server'
import { runDailyJobsOnce } from '@/lib/subscription-upkeep'

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePlatformOwner()
  after(runDailyJobsOnce)
  return <AdminShell role={actor.role} siteUrl="/"><PlatformBillingAlerts />{children}</AdminShell>
}
