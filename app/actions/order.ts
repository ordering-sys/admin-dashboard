'use server'

import { escapeTelegramHtml, sendRestaurantTelegram } from '@/lib/telegram'
import { getTenantActor, tenantData } from '@/lib/tenant'
import { ownerSiteHref } from '@/lib/owner-site'
import {
  ACTIVE_ORDER_STATUSES,
  nextOrderStatus,
  type ActiveOrderStatus,
} from '@/lib/kds/helpers'
import { getT } from '@/lib/i18n-server'

export async function advanceOrderStatus(orderId: string) {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'chef', 'cashier'])
  if (!actor) return { success: false as const, error: t('You do not have permission to do this.', 'អ្នកគ្មានសិទ្ធិធ្វើសកម្មភាពនេះទេ។') }
  if (typeof orderId !== 'string' || !orderId) return { success: false as const, error: t('Invalid order', 'ការកុម្ម៉ង់មិនត្រឹមត្រូវ') }
  const db = tenantData(actor)

  const { data: order, error } = await db
    .orders()
    .eq('id', orderId)
    .single()

  if (error || !order) {
    console.error('advanceOrderStatus fetch failed:', error)
    return { success: false as const, error: t('Order not found', 'រកមិនឃើញការកុម្ម៉ង់') }
  }

  if (!ACTIVE_ORDER_STATUSES.includes(order.status as ActiveOrderStatus)) {
    return { success: false as const, error: t('Invalid status', 'ស្ថានភាពមិនត្រឹមត្រូវ') }
  }

  const previousStatus = order.status as ActiveOrderStatus
  const next = nextOrderStatus(previousStatus)
  // Kitchen moves orders to ready; only the cashier (or owner) completes them. Same rule as the KDS buttons.
  if ((actor.role === 'chef' && previousStatus === 'ready') || (actor.role === 'cashier' && previousStatus !== 'ready')) {
    return { success: false as const, error: actor.role === 'chef' ? t('Only the cashier can complete orders.', 'មានតែអ្នកគិតលុយទេ ដែលអាចបញ្ចប់ការកុម្ម៉ង់។') : t('Only the kitchen can move this order.', 'មានតែផ្ទះបាយទេ ដែលអាចបន្តការកុម្ម៉ង់នេះ។') }
  }

  const { data: updated, error: updateError } = await db
    .updateOrder(orderId, { status: next, updated_at: new Date().toISOString() })
    .eq('status', previousStatus)
    .select()
    .maybeSingle()

  if (updateError || !updated) {
    console.error('advanceOrderStatus update failed:', updateError)
    return { success: false as const, error: t('Update failed', 'ការធ្វើបច្ចុប្បន្នភាពបានបរាជ័យ') }
  }

  if (previousStatus === 'preparing' && next === 'ready') {
    const trackingUrl = ownerSiteHref(`/tracking/${encodeURIComponent(orderId)}`)

    await sendRestaurantTelegram(actor.restaurantId,
      `✅ <b>រួចរាល់ / Order ready</b>\n\n` +
        `📋 Order #${orderId.slice(0, 8)}\n` +
        `🪑 តុ / Table: ${escapeTelegramHtml(String(order.table_id))}\n` +
        (trackingUrl ? `\n🔗 Tracking: ${escapeTelegramHtml(trackingUrl)}` : ''),
      'order_ready',
    )
  }

  return { success: true as const, nextStatus: next }
}
