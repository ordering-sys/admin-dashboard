import { requireRestaurantUser } from '@/lib/current-user'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/AdminShell'
import { ownerSiteHref } from '@/lib/owner-site'
import { getT } from '@/lib/i18n-server'
import { getPlanSummary } from '@/lib/plan-summary'
import { getShopNotices } from '@/lib/platform-notices-server'
import { after } from 'next/server'
import { runDailyJobsOnce } from '@/lib/subscription-upkeep'
import { ViewAsBanner } from '@/components/ViewAsBanner'


export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRestaurantUser()
  if (!user) redirect('/auth/login')
  if (user.role === 'super_admin') redirect('/platform')
  // A temporary password from the platform owner: choose your own before anything else.
  if (user.mustChangePassword && !user.viewOnly) redirect('/welcome')
  // Plan upkeep and reminders run once a day, after this page is sent (no scheduler needed).
  after(runDailyJobsOnce)
  const t = await getT()
  // Plan notices are for the owner, who can renew or upgrade; staff don't see them.
  // Platform notices are for everyone in the shop (owner and staff).
  const [plan, notices] = await Promise.all([
    user.role === 'admin' ? getPlanSummary(user.restaurantId).catch(() => null) : null,
    getShopNotices(user.restaurantId).catch(() => []),
  ])
  return <AdminShell role={user.role} restaurantName={user.restaurantName ?? t('Restaurant', 'ភោជនីយដ្ឋាន')} siteUrl={ownerSiteHref('/order') ?? ''} plan={plan} notices={notices}>{user.viewOnly && <ViewAsBanner shopName={user.restaurantName ?? t('this shop', 'ហាងនេះ')} />}{children}</AdminShell>
}
