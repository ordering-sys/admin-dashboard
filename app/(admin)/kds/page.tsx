import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import KDSClient from './kds-client'

export default async function KDSPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')
  if (actor.role === 'cashier') redirect('/dashboard')
  return <KDSClient />
}
