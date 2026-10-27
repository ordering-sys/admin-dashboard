import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BarChart3, ClipboardList, DollarSign, ShoppingBag, XCircle } from 'lucide-react'
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Order } from '@/lib/types'
import { ExportOrders } from './export-orders'
import { SalesChart } from './sales-chart'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const dayMs = 86_400_000
const money = (value: number) => `$${value.toFixed(2)}`
const phnomPenhDate = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
const validDate = (value: string) => datePattern.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * dayMs).toISOString().slice(0, 10)

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const actor = await getCurrentUser()
  if (!actor) redirect('/auth/login')
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')

  const params = await searchParams
  const today = phnomPenhDate(new Date())
  const from = typeof params.from === 'string' ? params.from : addDays(today, -6)
  const to = typeof params.to === 'string' ? params.to : today
  const valid = validDate(from) && validDate(to) && from <= to && Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`) < 366 * dayMs
  let orders: Order[] = []
  let failed = false
  if (valid) {
    const supabase = createAdminClient()
    const start = new Date(`${from}T00:00:00+07:00`).toISOString()
    const end = new Date(`${addDays(to, 1)}T00:00:00+07:00`).toISOString()
    // Supabase limits individual responses, so retrieve every page before calculating totals.
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase.from('orders').select('id, table_id, items, total, status, created_at').in('status', ['completed', 'cancelled']).gte('created_at', start).lt('created_at', end).order('created_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + 999)
      if (error) { failed = true; orders = []; break }
      orders.push(...(data ?? []) as Order[])
      if ((data?.length ?? 0) < 1000) break
    }
  }
  const completed = orders.filter(order => order.status === 'completed')
  const cancelled = orders.filter(order => order.status === 'cancelled')
  const total = completed.reduce((sum, order) => sum + Number(order.total), 0)
  const days = new Map<string, number>()
  const items = new Map<string, { name: string; quantity: number; value: number }>()
  for (const order of completed) {
    const day = phnomPenhDate(new Date(order.created_at))
    days.set(day, (days.get(day) ?? 0) + Number(order.total))
    for (const item of order.items ?? []) {
      const key = item.id || item.name_en
      const current = items.get(key) ?? { name: item.name_en, quantity: 0, value: 0 }
      current.quantity += Number(item.quantity)
      current.value += Number(item.price) * Number(item.quantity)
      items.set(key, current)
    }
  }
  const ranked = [...items.values()].sort((a, b) => b.quantity - a.quantity)
  const daily = valid ? Array.from({ length: Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / dayMs) + 1 }, (_, index) => {
    const date = addDays(from, index)
    return { date, value: days.get(date) ?? 0 }
  }) : []
  const presets = [{ label: 'Today', from: today, to: today }, { label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) }, { label: 'Last 7 days', from: addDays(today, -6), to: today }, { label: 'This month', from: `${today.slice(0, 7)}-01`, to: today }]
  const input = 'min-h-11 rounded-lg border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)]'
  const card = 'rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]'

  return <div className="mx-auto grid max-w-7xl gap-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><span className="admin-eyebrow"><BarChart3 size={14} aria-hidden="true" /> BUSINESS INSIGHTS</span><h1 className="mt-3 text-3xl font-semibold">Sales reports</h1><p className="mt-2 text-sm text-[var(--text-secondary)]">Completed order value and item performance, based on order creation date.</p></div>{valid && !failed && <ExportOrders orders={orders} />}</header>
    <section aria-labelledby="report-period-title" className={`${card} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="report-period-title" className="text-sm font-semibold">Report period</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Choose a preset or select your own dates.</p></div>
        <span className="rounded-full bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">Phnom Penh time</span>
      </div>
      <div aria-label="Date presets" className="mt-5 flex flex-wrap gap-2">{presets.map(preset => <Link key={preset.label} href={`/reports?from=${preset.from}&to=${preset.to}`} aria-current={from === preset.from && to === preset.to ? 'true' : undefined} className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-xs font-semibold transition-colors ${from === preset.from && to === preset.to ? 'border-[color-mix(in_srgb,var(--primary)_35%,var(--bg-border))] bg-[var(--primary-glow)] text-[var(--primary)]' : 'border-[var(--bg-border)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'}`}>{preset.label}</Link>)}</div>
      <form className="mt-5 flex flex-wrap items-end gap-3 border-0! border-t! border-[var(--bg-border)]! rounded-none! pt-5">
        <label className="grid min-w-[150px] flex-1 gap-1.5 text-xs font-semibold sm:max-w-[190px]">From<input type="date" name="from" defaultValue={from} required className={input} /></label>
        <label className="grid min-w-[150px] flex-1 gap-1.5 text-xs font-semibold sm:max-w-[190px]">To<input type="date" name="to" defaultValue={to} required className={input} /></label>
        <button className="min-h-11 rounded-lg bg-[var(--primary)] px-5 text-sm font-semibold text-[var(--text-invert)] transition hover:brightness-110 max-sm:w-full">Apply dates</button>
      </form>
    </section>
    {!valid ? <p role="alert" className={`${card} p-5 text-sm text-[var(--danger)]`}>Choose a valid date range of no more than 366 days.</p> : failed ? <p role="alert" className={`${card} p-5 text-sm text-[var(--danger)]`}>Could not load the report. Please try again.</p> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{ label: 'Completed order value', value: money(total), icon: DollarSign }, { label: 'Completed orders', value: completed.length, icon: ShoppingBag }, { label: 'Average order value', value: money(completed.length ? total / completed.length : 0), icon: ClipboardList }, { label: 'Cancelled orders', value: cancelled.length, icon: XCircle }].map(({ label, value, icon: Icon }) => <div key={label} className={`${card} p-5 shadow-[var(--shadow)]`}><div className="flex items-start justify-between gap-3"><span className="text-sm font-medium text-[var(--text-secondary)]">{label}</span><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><Icon size={19} aria-hidden="true" /></span></div><p className="mt-4 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-[var(--text-secondary)]">Selected period</p></div>)}</div>
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">Completed order value is based on order totals. Payment and refund information is not included.</p>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
        <section className={`${card} min-w-0 p-5 sm:p-6`}><div className="mb-5"><h2 className="text-lg font-semibold">Order value over time</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">A daily view of completed orders by creation date.</p></div><SalesChart points={daily} /></section>
        <section className={`${card} min-w-0 p-5 sm:p-6`}><h2 className="text-lg font-semibold">Best-selling items</h2><p className="mt-1 text-sm text-[var(--text-secondary)]">Ranked by quantity in completed orders.</p>{ranked.length ? <ol className="mt-5 max-h-80 space-y-4 overflow-y-auto">{ranked.map((item, index) => <li key={index}><div className="mb-2 flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-secondary)]">{index + 1}</span><span className="truncate text-sm font-medium">{item.name}</span></div><span className="shrink-0 text-right text-xs text-[var(--text-secondary)]"><strong className="block text-sm text-[var(--text-primary)]">{item.quantity} sold</strong>{money(item.value)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><div className="h-full rounded-full bg-[var(--fresh)]" style={{ width: `${item.quantity / ranked[0].quantity * 100}%` }} /></div></li>)}</ol> : <p className="py-16 text-center text-sm text-[var(--text-secondary)]">No items sold in this range.</p>}</section>
      </div>
      <section className={`${card} overflow-hidden`}><div className="p-5"><h2 className="font-semibold">Order details</h2><p className="mt-1 text-xs text-[var(--text-secondary)]">Completed and cancelled orders created in this range.</p></div>{orders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)]"><tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Table</th><th className="px-5 py-3">Created (Phnom Penh)</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Total</th></tr></thead><tbody className="divide-y divide-[var(--bg-border)]">{orders.map(order => <tr key={order.id}><td className="px-5 py-3 font-medium">#{order.id.slice(0, 8).toUpperCase()}</td><td className="px-5 py-3">{order.table_id}</td><td className="px-5 py-3 text-[var(--text-secondary)]">{new Date(order.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium', timeStyle: 'short' })}</td><td className="px-5 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${order.status === 'completed' ? 'bg-[var(--fresh-glow)] text-[var(--fresh)]' : 'bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-[var(--danger)]'}`}>{order.status}</span></td><td className="px-5 py-3 text-right">{money(Number(order.total))}</td></tr>)}</tbody></table></div> : <p className="px-5 pb-8 text-sm text-[var(--text-secondary)]">No completed or cancelled orders in this range.</p>}</section>
    </>}
  </div>
}
