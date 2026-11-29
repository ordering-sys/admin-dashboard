'use client'

import { Download } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { ORDER_STATUS_LABELS } from '@/lib/types'

type ExportOrder = { id: string; table_id: string; created_at: string; status: string; total: number }

export function ExportOrders({ orders }: { orders: ExportOrder[] }) {
  const { t } = useI18n()
  function download() {
    const cell = (value: string | number) => {
      const text = String(value)
      return `"${(/^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`
    }
    const status = (value: string) => value in ORDER_STATUS_LABELS ? t(ORDER_STATUS_LABELS[value as keyof typeof ORDER_STATUS_LABELS]) : value
    const rows = [[t('Order ID', 'លេខការកុម្ម៉ង់'), t('Table', 'តុ'), t('Created (Phnom Penh)', 'បានបង្កើត (ភ្នំពេញ)'), t('Status', 'ស្ថានភាព'), t('Total (USD)', 'សរុប (USD)')], ...orders.map(order => [order.id, order.table_id, new Date(order.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh' }), status(order.status), Number(order.total).toFixed(2)])]
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'order-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }
  return <button type="button" onClick={download} disabled={!orders.length} className="inline-flex items-center justify-center gap-2 rounded-lg border border-(--bg-border) bg-(--bg-card) px-4 py-2 text-sm font-semibold hover:bg-(--bg-elevated) disabled:opacity-50"><Download size={16} aria-hidden="true" />{t('Export CSV', 'នាំចេញ CSV')}</button>
}
