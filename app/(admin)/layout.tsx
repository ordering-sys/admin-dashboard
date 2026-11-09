import { requireRestaurantUser } from '@/lib/current-user'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/AdminShell'
import { ownerSiteHref } from '@/lib/owner-site'


export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRestaurantUser()
  if (!user) redirect('/auth/login')
  if (user.role === 'super_admin') redirect('/platform')
  return <AdminShell role={user.role} restaurantName={user.restaurantName ?? 'Restaurant'} siteUrl={ownerSiteHref('/order') ?? ''} subscriptionDaysLeft={user.subscriptionDaysLeft}>{children}</AdminShell>
}
