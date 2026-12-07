import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { loadReceiptConfig } from '@/lib/receipt-server'
import KDSClient from './kds-client'

export default async function KDSPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')

  // The QR link and the receipt design are independent reads: run them together.
  const [{ data: restaurant }, { settings, logoUrl }] = await Promise.all([
    createAdminClient().from('platform_restaurants').select('receipt_qr_url').eq('id', actor.restaurantId).maybeSingle(),
    loadReceiptConfig(actor.restaurantId),
  ])
  const receiptQrUrl =
    (restaurant as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null

  return <KDSClient role={actor.role} receiptQrUrl={receiptQrUrl} receipt={{ settings, hasLogo: Boolean(logoUrl), shopName: actor.restaurantName ?? '' }} />
}
