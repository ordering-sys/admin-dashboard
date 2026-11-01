import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChartNoAxesCombined, CircleCheck, ReceiptText, Wallet } from 'lucide-react'
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { reportDate, summarizeOrders, type ReportOrder } from '@/lib/reports'
import { ORDER_STATUS_LABELS } from '@/lib/types'
import { ReportChart } from '@/components/Reports/ReportChart'

const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
const panel = 'rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-5 sm:p-6'

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const actor = await getCurrentUser()
  if (!actor) redirect('/auth/login')
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const params = await searchParams
  const days = ['7', '30', '90'].includes(params.days ?? '') ? Number(params.days) : 7
  const today = reportDate(new Date())
  const end = new Date(`${today}T00:00:00+07:00`)
  end.setTime(end.getTime() + 86400000)
  const start = new Date(end.getTime() - days * 86400000)
  const startDate = reportDate(start)
  const orders: ReportOrder[] = []
  let failed = false
  const supabase = createAdminClient()
  // Paginate to avoid Supabase's default row limit silently truncating reports.
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from('orders')
      .select('id, total, status, created_at, items')
      .gte('created_at', start.toISOString()).lt('created_at', end.toISOString())
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(offset, offset + 999)
    if (error) { failed = true; break }
    orders.push(...(data as ReportOrder[]))
    if (data.length < 1000) break
  }
  const summary = summarizeOrders(orders, startDate, days)
  const maxValue = Math.max(...summary.daily.map(day => day.value), 1)
  const metrics = [
    { label: 'Completed order value', value: money(summary.completedValue), help: 'Completed orders only', icon: Wallet },
    { label: 'Total orders', value: orders.length.toLocaleString(), help: 'All order statuses', icon: ReceiptText },
    { label: 'Completed orders', value: summary.statuses.completed.toLocaleString(), help: 'Created in this period', icon: CircleCheck },
    { label: 'Average completed order', value: money(summary.averageValue), help: 'Completed value ÷ completed orders', icon: ChartNoAxesCombined },
  ]

  return <div className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-[var(--primary)]">Your café in numbers</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Reports</h1><p className="mt-2 text-sm text-[var(--text-secondary)]">Understand order trends and what your guests love.</p></div>
      <nav aria-label="Report period" className="flex gap-1 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-1">{[7, 30, 90].map(period => <Link key={period} href={`/reports?days=${period}`} aria-current={days === period ? 'page' : undefined} className={`flex min-h-11 items-center rounded-lg px-4 text-sm font-medium ${days === period ? 'bg-[var(--primary-glow)] text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'}`}>{period} days</Link>)}</nav>
    </header>
    <p className="text-xs text-[var(--text-secondary)]">{startDate} – {today} · Cambodia time (UTC+7) · Includes today so far</p>
    {failed ? <div role="alert" className={`${panel} text-[var(--danger)]`}>Reports could not be loaded. <Link href={`/reports?days=${days}`} className="underline">Try again</Link>.</div> : <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ label, value, help, icon: Icon }) => <div key={label} className={panel}><dt className="flex items-center justify-between gap-3 text-xs text-[var(--text-secondary)]">{label}<Icon size={18} aria-hidden="true" className="shrink-0 text-[var(--primary)]" /></dt><dd className="mt-3 text-3xl font-semibold tabular-nums">{value}</dd><p className="mt-2 text-xs text-[var(--text-secondary)]">{help}</p></div>)}</dl>
      {!orders.length && <div role="status" className={`${panel} text-center`}><ReceiptText size={28} aria-hidden="true" className="mx-auto text-[var(--primary)]" /><h2 className="mt-3 font-semibold">No orders in this period</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Try a longer period. Your reports will populate as orders arrive.</p></div>}
      <ReportChart key={`${startDate}-${today}`} summary={summary} />
      <section className={panel} aria-labelledby="trend-title"><h2 id="trend-title" className="text-lg font-semibold">Daily order trends</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Completed order value, grouped by the day the order was placed.</p>
        <div className="mt-6 max-h-96 overflow-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Daily completed order values and total orders</caption><thead className="text-xs text-[var(--text-secondary)]"><tr><th scope="col" className="pb-3 pr-4 font-medium">Date</th><th scope="col" className="pb-3 pr-4 text-right font-medium">Orders</th><th scope="col" className="pb-3 text-right font-medium">Completed value</th></tr></thead><tbody className="divide-y divide-[var(--bg-border)]">{summary.daily.slice().reverse().map(day => <tr key={day.date}><th scope="row" className="whitespace-nowrap py-3 pr-4 text-xs font-medium">{day.date}</th><td className="py-3 pr-4 text-right tabular-nums">{day.orders}</td><td className="min-w-28 py-3 text-right tabular-nums"><span>{money(day.value)}</span><div aria-hidden="true" className="mt-1.5 ml-auto h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><div className="h-full rounded-full bg-[var(--primary)]" style={{ width: `${day.value / maxValue * 100}%` }} /></div></td></tr>)}</tbody></table></div>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className={panel} aria-labelledby="items-title"><h2 id="items-title" className="text-lg font-semibold">Guest favorites</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Top 8 items by quantity in completed orders.</p>{summary.topItems.length ? <ol className="mt-4 divide-y divide-[var(--bg-border)]">{summary.topItems.map((item, index) => <li key={index} className="flex items-center gap-3 py-4"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-glow)] text-xs font-semibold text-[var(--primary)]">{index + 1}</span><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{item.name}</p><p className="text-xs text-[var(--text-secondary)]">{item.quantity} sold</p></div><span className="shrink-0 text-sm tabular-nums">{money(item.value)}</span></li>)}</ol> : <p className="mt-6 text-sm text-[var(--text-secondary)]">No completed items to rank yet.</p>}</section>
        <section className={panel} aria-labelledby="status-title"><h2 id="status-title" className="text-lg font-semibold">Order status</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Current status of orders placed in this period.</p><dl className="mt-5 space-y-4">{Object.entries(summary.statuses).map(([status, count]) => <div key={status}><div className="flex justify-between text-sm"><dt>{ORDER_STATUS_LABELS[status as keyof typeof ORDER_STATUS_LABELS].en}</dt><dd className="tabular-nums">{count} <span className="text-xs text-[var(--text-secondary)]">({orders.length ? Math.round(count / orders.length * 100) : 0}%)</span></dd></div><div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><div className={`h-full rounded-full ${status === 'cancelled' ? 'bg-[var(--danger)]' : status === 'completed' ? 'bg-[var(--fresh)]' : 'bg-[var(--primary)]'}`} style={{ width: `${orders.length ? count / orders.length * 100 : 0}%` }} /></div></div>)}</dl></section>
      </div>
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">Amounts are order values in USD, not confirmed payments or profit. Cancelled and active orders are excluded from completed value and item rankings. Reports reflect current order statuses when the page loads.</p>
    </>}
  </div>
}
