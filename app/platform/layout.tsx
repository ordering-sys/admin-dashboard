import { AdminShell } from '@/components/AdminShell'
import { requirePlatformStaff } from '@/lib/platform'
import { PlatformBillingAlerts } from '@/components/platform/PlatformBillingAlerts'
import { after } from 'next/server'
import { runDailyJobsOnce } from '@/lib/subscription-upkeep'

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePlatformStaff()
  after(runDailyJobsOnce)
  return <AdminShell role={actor.role} siteUrl="/"><PlatformBillingAlerts />{children}</AdminShell>
}
