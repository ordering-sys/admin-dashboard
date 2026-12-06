import type { CSSProperties } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ChartNoAxesCombined, CircleCheck, ReceiptText, Wallet } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { tenantData } from '@/lib/tenant'
import { reportDate, summarizeOrders, type ReportOrder } from '@/lib/reports'
import { ORDER_STATUS_LABELS } from '@/lib/types'
import { ExportOrders } from './export-orders'
import { ReportChart } from '@/components/Reports/ReportChart'
import { ReportRangePicker } from '@/components/Reports/ReportRangePicker'
import { formatCambodiaDateTime, formatDate, formatRange } from '@/lib/calendar'
import { isAdmin } from '@/lib/roles'
import { getLang } from '@/lib/i18n-server'
import { createT } from '@/lib/i18n'

const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
const panel = 'rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 sm:p-6'
/** Status pill colours: completed = green, cancelled = red, anything still in progress = neutral. */
const statusTone = (status: string) => status === 'completed' ? 'bg-(--fresh-glow) text-(--fresh)' : status === 'cancelled' ? 'bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] text-(--danger)' : 'bg-(--primary-glow) text-(--primary)'

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ days?: string; from?: string; to?: string }> }) {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (!isAdmin(actor.role)) redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const params = await searchParams
  const lang = await getLang()
  const t = createT(lang)
  let days = ['7', '30', '90'].includes(params.days ?? '') ? Number(params.days) : 7
  const today = reportDate(new Date())
  const end = new Date(`${today}T00:00:00+07:00`)
  end.setTime(end.getTime() + 86400000)
  let start = new Date(end.getTime() - days * 86400000)
  const custom = params.from !== undefined || params.to !== undefined
  if (custom) {
    const validDate = (value: string | undefined): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
    if (!validDate(params.from) || !validDate(params.to) || params.from > params.to || Date.parse(params.to) - Date.parse(params.from) >= 366 * 86400000) {
      return <div role="alert" className={panel}><p>{t('Choose a valid date range of no more than 366 days.', 'សូមជ្រើសរើសចន្លោះកាលបរិច្ឆេទត្រឹមត្រូវ មិនលើសពី ៣៦៦ ថ្ងៃ។')}</p><Link href="/reports" className="text-(--primary) underline">{t('Reset report dates', 'កំណត់កាលបរិច្ឆេទរបាយការណ៍ឡើងវិញ')}</Link></div>
    }
    start = new Date(`${params.from}T00:00:00+07:00`)
    end.setTime(new Date(`${params.to}T00:00:00+07:00`).getTime() + 86400000)
    days = Math.round((end.getTime() - start.getTime()) / 86400000)
  }
  const startDate = reportDate(start)
  const endDate = reportDate(new Date(end.getTime() - 1))
  const orders: (ReportOrder & { table_id: string })[] = []
  let failed = false
  const db = tenantData(actor)
  // Paginate to avoid Supabase's default row limit silently truncating reports.
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.orders()
      .gte('created_at', start.toISOString()).lt('created_at', end.toISOString())
      .order('created_at', { ascending: true }).order('id', { ascending: true })
      .range(offset, offset + 999)
    if (error) { failed = true; break }
    orders.push(...(data as (ReportOrder & { table_id: string })[]))
    if (data.length < 1000) break
  }
  const summary = summarizeOrders(orders, startDate, days)
  const maxValue = Math.max(...summary.daily.map(day => day.value), 1)
  const metrics = [
    { label: t('Completed order value', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់'), value: money(summary.completedValue), help: t('Completed orders only', 'តែការកុម្ម៉ង់ដែលបានបញ្ចប់ប៉ុណ្ណោះ'), icon: Wallet, tone: 'var(--fresh)' },
    { label: t('Total orders', 'ការកុម្ម៉ង់សរុប'), value: orders.length.toLocaleString('en-US'), help: t('All order statuses', 'គ្រប់ស្ថានភាពការកុម្ម៉ង់'), icon: ReceiptText, tone: 'var(--info)' },
    { label: t('Completed orders', 'ការកុម្ម៉ង់ដែលបានបញ្ចប់'), value: summary.statuses.completed.toLocaleString('en-US'), help: t('Created in this period', 'បានបង្កើតក្នុងរយៈពេលនេះ'), icon: CircleCheck, tone: 'var(--fresh)' },
    { label: t('Average completed order', 'មធ្យមក្នុងមួយការកុម្ម៉ង់ដែលបានបញ្ចប់'), value: money(summary.averageValue), help: t('Completed value ÷ completed orders', 'តម្លៃបានបញ្ចប់ ÷ ចំនួនការកុម្ម៉ង់ដែលបានបញ្ចប់'), icon: ChartNoAxesCombined, tone: 'var(--primary)' },
  ]

  return <div className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-(--primary)">{t('Your café in numbers', 'ហាងរបស់អ្នកជាតួលេខ')}</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">{t('Reports', 'របាយការណ៍')}</h1><p className="mt-2 text-sm text-(--text-secondary)">{t('Understand order trends and what your guests love.', 'ស្វែងយល់ពីនិន្នាការការកុម្ម៉ង់ និងអ្វីដែលភ្ញៀវរបស់អ្នកចូលចិត្ត។')}</p></div>
      <nav aria-label={t('Report period', 'រយៈពេលរបាយការណ៍')} className="grid w-full grid-cols-3 gap-1 rounded-xl border border-(--bg-border) bg-(--bg-card) p-1 sm:flex sm:w-auto">{[7, 30, 90].map(period => <Link key={period} href={`/reports?days=${period}`} aria-current={!custom && days === period ? 'page' : undefined} className={`flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium ${!custom && days === period ? 'bg-(--primary-glow) text-(--primary)' : 'text-(--text-secondary) hover:bg-(--bg-hover)'}`}>{t(`${period} days`, `${period} ថ្ងៃ`)}</Link>)}<ReportRangePicker from={startDate} to={endDate} today={today} custom={custom} /></nav>
    </header>
    <p className="text-xs text-(--text-secondary)">{formatRange(startDate, endDate, lang)} · {t('Cambodia time (UTC+7)', 'ម៉ោងកម្ពុជា (UTC+7)')}{endDate === today ? t(' · Includes today so far', ' · រួមបញ្ចូលថ្ងៃនេះរហូតមកដល់ពេលនេះ') : ''}</p>
    {failed ? <div role="alert" className={`${panel} text-(--danger)`}>{t('Reports could not be loaded.', 'មិនអាចផ្ទុករបាយការណ៍បានទេ។')} <Link href={`/reports?days=${days}`} className="underline">{t('Try again', 'ព្យាយាមម្តងទៀត')}</Link></div> : <>
      <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">{metrics.map(({ label, value, help, icon: Icon, tone }) => <div key={label} className="admin-stat-card min-w-0 rounded-2xl border border-(--bg-border) bg-(--bg-card) p-4 sm:p-6" style={{ '--tone': tone } as CSSProperties}><dt className="flex items-start justify-between gap-2 text-xs text-(--text-secondary)">{label}<span className="admin-stat-icon grid size-9 shrink-0 place-items-center rounded-xl"><Icon size={17} aria-hidden="true" /></span></dt><dd className="mt-3 truncate text-2xl font-semibold tabular-nums sm:text-3xl">{value}</dd><p className="mt-2 text-xs text-(--text-secondary)">{help}</p></div>)}</dl>
      {!orders.length && <div role="status" className={`${panel} text-center`}><ReceiptText size={28} aria-hidden="true" className="mx-auto text-(--primary)" /><h2 className="mt-3 font-semibold">{t('No orders in this period', 'គ្មានការកុម្ម៉ង់ក្នុងរយៈពេលនេះទេ')}</h2><p className="mt-1 text-sm text-(--text-secondary)">{t('Try a longer period. Your reports will populate as orders arrive.', 'សូមសាកល្បងរយៈពេលវែងជាងនេះ។ របាយការណ៍នឹងបង្ហាញនៅពេលមានការកុម្ម៉ង់ចូល។')}</p></div>}
      <ReportChart key={`${startDate}-${endDate}`} summary={summary} />
      <section className={panel} aria-labelledby="trend-title"><h2 id="trend-title" className="text-lg font-semibold">{t('Daily order trends', 'និន្នាការការកុម្ម៉ង់ប្រចាំថ្ងៃ')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Completed order value, grouped by the day the order was placed.', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ ដាក់ជាក្រុមតាមថ្ងៃដែលបានកុម្ម៉ង់។')}</p>
        <div className="mt-6 max-h-96 overflow-auto"><table className="w-full text-left text-sm"><caption className="sr-only">{t('Daily completed order values and total orders', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ និងការកុម្ម៉ង់សរុបប្រចាំថ្ងៃ')}</caption><thead className="text-xs text-(--text-secondary)"><tr><th scope="col" className="pb-3 pr-4 font-medium">{t('Date', 'កាលបរិច្ឆេទ')}</th><th scope="col" className="pb-3 pr-4 text-right font-medium">{t('Orders', 'ការកុម្ម៉ង់')}</th><th scope="col" className="pb-3 text-right font-medium">{t('Completed value', 'តម្លៃបានបញ្ចប់')}</th></tr></thead><tbody className="divide-y divide-(--bg-border)">{summary.daily.slice().reverse().map(day => <tr key={day.date}><th scope="row" className="whitespace-nowrap py-3 pr-4 text-sm font-medium">{formatDate(day.date, lang, { withYear: day.date.slice(0, 4) !== today.slice(0, 4) })}</th><td className="py-3 pr-4 text-right tabular-nums">{day.orders}</td><td className="min-w-28 py-3 text-right tabular-nums"><span>{money(day.value)}</span><div aria-hidden="true" className="mt-1.5 ml-auto h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-(--bg-elevated)"><div className="h-full rounded-full bg-(--primary)" style={{ width: `${day.value / maxValue * 100}%` }} /></div></td></tr>)}</tbody></table></div>
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <section className={panel} aria-labelledby="items-title"><h2 id="items-title" className="text-lg font-semibold">{t('Guest favorites', 'មុខម្ហូបដែលភ្ញៀវចូលចិត្ត')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Top 8 items by quantity in completed orders.', 'មុខម្ហូបកំពូលទាំង ៨ តាមបរិមាណក្នុងការកុម្ម៉ង់ដែលបានបញ្ចប់។')}</p>{summary.topItems.length ? <ol className="mt-4 divide-y divide-(--bg-border)">{summary.topItems.map((item, index) => <li key={index} className="flex items-center gap-3 py-4"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--primary-glow) text-xs font-semibold text-(--primary)">{index + 1}</span><div className="min-w-0 flex-1"><p className="wrap-break-word text-sm font-medium">{item.name}</p><p className="text-xs text-(--text-secondary)">{t(`${item.quantity} sold`, `បានលក់ ${item.quantity}`)}</p></div><span className="shrink-0 text-sm tabular-nums">{money(item.value)}</span></li>)}</ol> : <p className="mt-6 text-sm text-(--text-secondary)">{t('No completed items to rank yet.', 'មិនទាន់មានមុខម្ហូបដែលបានបញ្ចប់សម្រាប់ចាត់ថ្នាក់ទេ។')}</p>}</section>
        <section className={panel} aria-labelledby="status-title"><h2 id="status-title" className="text-lg font-semibold">{t('Order status', 'ស្ថានភាពការកុម្ម៉ង់')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Current status of orders placed in this period.', 'ស្ថានភាពបច្ចុប្បន្ននៃការកុម្ម៉ង់ក្នុងរយៈពេលនេះ។')}</p><dl className="mt-5 space-y-4">{Object.entries(summary.statuses).map(([status, count]) => <div key={status}><div className="flex justify-between text-sm"><dt>{t(ORDER_STATUS_LABELS[status as keyof typeof ORDER_STATUS_LABELS])}</dt><dd className="tabular-nums">{count} <span className="text-xs text-(--text-secondary)">({orders.length ? Math.round(count / orders.length * 100) : 0}%)</span></dd></div><div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-(--bg-elevated)"><div className={`h-full rounded-full ${status === 'cancelled' ? 'bg-(--danger)' : status === 'completed' ? 'bg-(--fresh)' : 'bg-(--primary)'}`} style={{ width: `${orders.length ? count / orders.length * 100 : 0}%` }} /></div></div>)}</dl></section>
      </div>
      <p className="text-xs leading-relaxed text-(--text-secondary)">{t('Amounts are order values in USD, not confirmed payments or profit. Cancelled and active orders are excluded from completed value and item rankings. Reports reflect current order statuses when the page loads.', 'ចំនួនទឹកប្រាក់ជាតម្លៃការកុម្ម៉ង់គិតជា USD មិនមែនជាការទូទាត់ដែលបានបញ្ជាក់ ឬប្រាក់ចំណេញទេ។ ការកុម្ម៉ង់ដែលបានបោះបង់ និងកំពុងដំណើរការ មិនត្រូវបានរាប់បញ្ចូលក្នុងតម្លៃបានបញ្ចប់ និងចំណាត់ថ្នាក់មុខម្ហូបទេ។ របាយការណ៍បង្ហាញស្ថានភាពការកុម្ម៉ង់នៅពេលផ្ទុកទំព័រ។')}</p>
      <section className={`${panel} overflow-hidden`}><div className="p-5"><h2 className="font-semibold">{t('Order details', 'ព័ត៌មានលម្អិតការកុម្ម៉ង់')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('All orders created in this range.', 'ការកុម្ម៉ង់ទាំងអស់ដែលបានបង្កើតក្នុងចន្លោះនេះ។')}</p></div>{orders.length > 0 && <div className="px-5 pb-3"><ExportOrders orders={orders} /></div>}{orders.length ? <><ul className="divide-y divide-(--bg-border) border-t border-(--bg-border) sm:hidden">{orders.map(order => <li key={order.id} className="grid gap-1.5 px-5 py-4">
          <div className="flex items-center justify-between gap-3"><span className="font-semibold">#{order.id.slice(0, 8).toUpperCase()}</span><span className="font-semibold tabular-nums">{money(Number(order.total))}</span></div>
          <div className="flex items-center justify-between gap-3 text-xs text-(--text-secondary)"><span className="min-w-0 truncate">{t('Table', 'តុ')} {order.table_id} · {formatCambodiaDateTime(order.created_at, lang, { withYear: false })}</span><span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone(order.status)}`}>{order.status in ORDER_STATUS_LABELS ? t(ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS]) : order.status}</span></div>
        </li>)}</ul><div className="hidden overflow-x-auto sm:block"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-(--bg-elevated) text-xs text-(--text-secondary)"><tr><th className="px-5 py-3">{t('Order', 'ការកុម្ម៉ង់')}</th><th className="px-5 py-3">{t('Table', 'តុ')}</th><th className="px-5 py-3">{t('Created (Phnom Penh)', 'បានបង្កើត (ភ្នំពេញ)')}</th><th className="px-5 py-3">{t('Status', 'ស្ថានភាព')}</th><th className="px-5 py-3 text-right">{t('Total', 'សរុប')}</th></tr></thead><tbody className="divide-y divide-(--bg-border)">{orders.map(order => <tr key={order.id}><td className="px-5 py-3 font-medium">#{order.id.slice(0, 8).toUpperCase()}</td><td className="px-5 py-3">{order.table_id}</td><td className="px-5 py-3 text-(--text-secondary)">{formatCambodiaDateTime(order.created_at, lang)}</td><td className="px-5 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusTone(order.status)}`}>{order.status in ORDER_STATUS_LABELS ? t(ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS]) : order.status}</span></td><td className="px-5 py-3 text-right">{money(Number(order.total))}</td></tr>)}</tbody></table></div></> : <p className="px-5 pb-8 text-sm text-(--text-secondary)">{t('No orders in this range.', 'គ្មានការកុម្ម៉ង់ក្នុងចន្លោះនេះទេ។')}</p>}</section>
    </>}
  </div>
}
