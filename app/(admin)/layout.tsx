import { requireRestaurantUser } from '@/lib/current-user'
import { redirect } from 'next/navigation'
import { AdminShell } from '@/components/AdminShell'
import { ownerSiteHref } from '@/lib/owner-site'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRestaurantUser()
  if (!user) redirect('/auth/login')
<<<<<<< HEAD
  return <AdminShell role={user.role} accountRole={user.accountRole} siteUrl={process.env.NEXT_PUBLIC_SITE_URL || '/'}>{children}</AdminShell>
=======
  if (user.role === 'super_admin') redirect('/platform')
  return <AdminShell role={user.role} restaurantName={user.restaurantName ?? 'Restaurant'} siteUrl={ownerSiteHref('/order') ?? ''}>{children}</AdminShell>
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107
}
