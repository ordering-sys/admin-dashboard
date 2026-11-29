import { ORDER_STATUS_LABELS, type CartItem, type Order } from '@/lib/types'
import type { Translate } from '@/lib/i18n'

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
      const name = item.name_en || item.name_km || 'Unnamed item · មុខម្ហូបគ្មានឈ្មោះ'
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

export function reportCsv(summary: ReportSummary, t: Translate) {
  const cell = (value: string | number) => {
    const text = String(value)
    const safe = /^[\s]*[=+@-]/.test(text) ? `'${text}` : text
    return `"${safe.replaceAll('"', '""')}"`
  }
  const rows: (string | number)[][] = [
    [t('Cafe report', 'របាយការណ៍ហាង'), 'Asia/Phnom_Penh', 'USD'],
    [t('Period start', 'ថ្ងៃចាប់ផ្តើម'), summary.daily[0]?.date ?? ''],
    [t('Period end', 'ថ្ងៃបញ្ចប់'), summary.daily.at(-1)?.date ?? ''],
    [t('Completed order value (USD)', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ (USD)'), summary.completedValue.toFixed(2)],
    [t('Average completed order (USD)', 'មធ្យមក្នុងមួយការកុម្ម៉ង់ដែលបានបញ្ចប់ (USD)'), summary.averageValue.toFixed(2)],
    [], [t('Date', 'កាលបរិច្ឆេទ'), t('Total orders', 'ការកុម្ម៉ង់សរុប'), t('Completed order value (USD)', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ (USD)')],
    ...summary.daily.map(day => [day.date, day.orders, day.value.toFixed(2)]),
    [], [t('Order status', 'ស្ថានភាពការកុម្ម៉ង់'), t('Count', 'ចំនួន')], ...Object.entries(summary.statuses).map(([status, count]) => [t(ORDER_STATUS_LABELS[status as Order['status']]), count]),
    [], [t('Top 8 items (completed orders)', 'មុខម្ហូបកំពូលទាំង ៨ (ការកុម្ម៉ង់ដែលបានបញ្ចប់)'), t('Quantity', 'បរិមាណ'), t('Item value (USD)', 'តម្លៃមុខម្ហូប (USD)')],
    ...summary.topItems.map(item => [item.name, item.quantity, item.value.toFixed(2)]),
    [], [t('Amounts are order values, not confirmed payments or profit. Includes today so far.', 'ចំនួនទឹកប្រាក់ជាតម្លៃការកុម្ម៉ង់ មិនមែនជាការទូទាត់ដែលបានបញ្ជាក់ ឬប្រាក់ចំណេញទេ។ រួមបញ្ចូលថ្ងៃនេះរហូតមកដល់ពេលនេះ។')],
  ]
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n')
}
