import type { CartItem, Order } from '@/lib/types'

export const REPORT_TIMEZONE = 'Asia/Phnom_Penh'
export type ReportOrder = Pick<Order, 'id' | 'total' | 'status' | 'created_at'> & { items: CartItem[] | null }

export function reportDate(value: Date | string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: REPORT_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value))
}

export function summarizeOrders(orders: ReportOrder[], startDate: string, days: number) {
  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${startDate}T00:00:00+07:00`)
    date.setTime(date.getTime() + index * 86400000)
    return { date: reportDate(date), orders: 0, value: 0 }
  })
  const byDate = new Map(daily.map(day => [day.date, day]))
  const items = new Map<string, { name: string; quantity: number; value: number }>()
  const statuses: Record<Order['status'], number> = { pending: 0, preparing: 0, ready: 0, completed: 0, cancelled: 0 }
  let completedValue = 0
  for (const order of orders) {
    if (order.status in statuses) statuses[order.status]++
    const day = byDate.get(reportDate(order.created_at))
    if (day) day.orders++
    if (order.status !== 'completed') continue
    const value = Number(order.total)
    if (Number.isFinite(value)) {
      completedValue += value
      if (day) day.value += value
    }
    for (const item of Array.isArray(order.items) ? order.items : []) {
      const quantity = Number(item.quantity)
      const price = Number(item.price)
      if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(price)) continue
      const name = item.name_en || item.name_km || 'Unnamed item'
      const key = item.id || name
      const entry = items.get(key) ?? { name, quantity: 0, value: 0 }
      entry.quantity += quantity
      entry.value += quantity * price
      items.set(key, entry)
    }
  }
  return { daily, statuses, completedValue, averageValue: statuses.completed ? completedValue / statuses.completed : 0, topItems: [...items.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 8) }
}

export type ReportSummary = ReturnType<typeof summarizeOrders>

export function reportCsv(summary: ReportSummary) {
  const cell = (value: string | number) => {
    const text = String(value)
    const safe = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text
    return `"${safe.replaceAll('"', '""')}"`
  }
  const rows: (string | number)[][] = [
    ['Cafe report', 'Asia/Phnom_Penh', 'USD'],
    ['Period start', summary.daily[0]?.date ?? ''],
    ['Period end', summary.daily.at(-1)?.date ?? ''],
    ['Completed order value (USD)', summary.completedValue.toFixed(2)],
    ['Average completed order (USD)', summary.averageValue.toFixed(2)],
    [], ['Date', 'Total orders', 'Completed order value (USD)'],
    ...summary.daily.map(day => [day.date, day.orders, day.value.toFixed(2)]),
    [], ['Order status', 'Count'], ...Object.entries(summary.statuses),
    [], ['Top 8 items (completed orders)', 'Quantity', 'Item value (USD)'],
    ...summary.topItems.map(item => [item.name, item.quantity, item.value.toFixed(2)]),
    [], ['Amounts are order values, not confirmed payments or profit. Includes today so far.'],
  ]
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n')
}
