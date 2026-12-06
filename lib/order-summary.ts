import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { summarizeOrders, type ReportOrder, type ReportSummary } from '@/lib/reports'

export type OrderSummary = { summary: ReportSummary; totalOrders: number }

type Raw = {
  total_orders: number; completed_value: number | string
  statuses: ReportSummary['statuses']
  daily: { date: string; orders: number; value: number | string }[]
  top_items: { name: string; quantity: number | string; value: number | string }[]
}

/** True when ORDER-SUMMARY-SETUP.sql hasn't been run yet. */
const functionMissing = (error: { code?: string }) => error.code === 'PGRST202' || error.code === '42883'

/**
 * Totals for one shop over [start, end), the same numbers as summarizeOrders(), worked out in the
 * database in one query (database/ORDER-SUMMARY-SETUP.sql). Before that SQL is run it falls back to
 * reading the orders, as before. Returns null when the orders can't be read.
 */
export async function loadOrderSummary(restaurantId: string, start: Date, end: Date, startDate: string, days: number): Promise<OrderSummary | null> {
  const db = createAdminClient()
  const { data, error } = await db.rpc('platform_order_summary', { p_restaurant_id: restaurantId, p_from: start.toISOString(), p_to: end.toISOString(), p_days: days })
  if (!error && data) {
    const raw = data as Raw
    const completedValue = Number(raw.completed_value) || 0
    const statuses = raw.statuses
    return {
      totalOrders: Number(raw.total_orders) || 0,
      summary: {
        daily: raw.daily.map(day => ({ date: day.date, orders: Number(day.orders) || 0, value: Number(day.value) || 0 })),
        statuses,
        completedValue,
        averageValue: statuses.completed ? completedValue / statuses.completed : 0,
        topItems: raw.top_items.map(item => ({ name: item.name, quantity: Number(item.quantity) || 0, value: Number(item.value) || 0 })),
      },
    }
  }
  if (error && !functionMissing(error)) {
    console.error('Order summary failed:', error.message)
    return null
  }
  // Fallback: page through the orders (Supabase returns at most 1,000 rows per request).
  const orders: ReportOrder[] = []
  for (let offset = 0; ; offset += 1000) {
    const page = await db.from('orders').select('id, items, total, status, created_at').eq('restaurant_id', restaurantId)
      .gte('created_at', start.toISOString()).lt('created_at', end.toISOString())
      .order('created_at', { ascending: true }).order('id', { ascending: true }).range(offset, offset + 999)
    if (page.error) return null
    orders.push(...(page.data as ReportOrder[]))
    if (page.data.length < 1000) break
  }
  return { summary: summarizeOrders(orders, startDate, days), totalOrders: orders.length }
}
