import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadReceiptConfig } from '@/lib/receipt-server'
import KDSClient from './kds-client'

export default async function KDSPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')

  const { data: restaurant } = await createAdminClient()
    .from('platform_restaurants')
    .select('receipt_qr_url')
    .eq('id', actor.restaurantId)
    .maybeSingle()
  const receiptQrUrl =
    (restaurant as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null

  const { settings, logoUrl } = await loadReceiptConfig(actor.restaurantId)

  return <KDSClient role={actor.role} receiptQrUrl={receiptQrUrl} receipt={{ settings, hasLogo: Boolean(logoUrl), shopName: actor.restaurantName ?? '' }} />
}
