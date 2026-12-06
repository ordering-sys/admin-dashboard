import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import TablesClient from '@/components/Table/tables-client';
import { getPlanSummary } from '@/lib/plan-summary'

export default async function TablesPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')
  if (actor.role === 'chef') redirect('/kds')
  // Only the owner gets the platform contact: staff are told to ask the owner.
  const plan = actor.role === 'admin' ? await getPlanSummary(actor.restaurantId).catch(() => null) : null
  return <TablesClient canPause={actor.role === 'admin'} contact={plan?.contact ?? null} plans={plan?.plans ?? []} openRequest={plan?.openRequest ?? null} canPay={plan?.canPay ?? false} restaurantName={actor.restaurantName ?? ''} />
}
