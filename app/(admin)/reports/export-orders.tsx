'use client'

import { Download } from 'lucide-react'

type ExportOrder = { id: string; table_id: string; created_at: string; status: string; total: number }

export function ExportOrders({ orders }: { orders: ExportOrder[] }) {
  function download() {
    const cell = (value: string | number) => {
      const text = String(value)
      return `"${(/^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`
    }
    const rows = [['Order ID', 'Table', 'Created (Phnom Penh)', 'Status', 'Total (USD)'], ...orders.map(order => [order.id, order.table_id, new Date(order.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh' }), order.status, Number(order.total).toFixed(2)])]
    const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'order-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }
  return <button type="button" onClick={download} disabled={!orders.length} className="inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--bg-border)] bg-[var(--bg-card)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-elevated)] disabled:opacity-50"><Download size={16} aria-hidden="true" />Export CSV</button>
}
