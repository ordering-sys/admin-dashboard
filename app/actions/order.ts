'use server'

import { sendRestaurantTelegram } from '@/lib/telegram'
import { getTenantActor, tenantData } from '@/lib/tenant'
import { ownerSiteHref } from '@/lib/owner-site'
import {
  ACTIVE_ORDER_STATUSES,
  nextOrderStatus,
  type ActiveOrderStatus,
} from '@/lib/kds/helpers'

export async function advanceOrderStatus(orderId: string) {
  const actor = await getTenantActor(['admin', 'chef', 'cashier'])
  if (!actor) return { success: false as const, error: 'Forbidden' }
  if (typeof orderId !== 'string' || !orderId) return { success: false as const, error: 'Invalid order' }
  const db = tenantData(actor)

  const { data: order, error } = await db
    .orders()
    .eq('id', orderId)
    .single()

  if (error || !order) {
    console.error('advanceOrderStatus fetch failed:', error)
    return { success: false as const, error: 'Order not found' }
  }

  if (!ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
    return { success: false as const, error: 'Invalid status' }
  }

  const previousStatus = order.status as ActiveOrderStatus
  const next = nextOrderStatus(previousStatus)

  const { data: updated, error: updateError } = await db
    .updateOrder(orderId, { status: next, updated_at: new Date().toISOString() })
    .eq('status', previousStatus)
    .select()
    .maybeSingle()

  if (updateError || !updated) {
    console.error('advanceOrderStatus update failed:', updateError)
    return { success: false as const, error: 'Update failed' }
  }

  if (previousStatus === 'preparing' && next === 'ready') {
    const trackingUrl = ownerSiteHref(`/tracking/${encodeURIComponent(orderId)}`)

    await sendRestaurantTelegram(actor.restaurantId,
      `✅ <b>រួចរាល់ / Order ready</b>\n\n` +
        `📋 Order #${orderId.slice(0, 8)}\n` +
        `🪑 តុ / Table: ${order.table_id}\n` +
        (trackingUrl ? `\n🔗 Tracking: ${trackingUrl}` : '')
    )
  }

  return { success: true as const, nextStatus: next }
}
