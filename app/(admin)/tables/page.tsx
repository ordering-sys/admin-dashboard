import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import TablesClient from '@/components/Table/tables-client';

export default async function TablesPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')
  if (actor.role === 'chef') redirect('/kds')
  return <TablesClient />
}
