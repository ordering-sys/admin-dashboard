import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, ChartNoAxesCombined, CircleCheck, ClipboardList, QrCode, Wallet } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { tenantData } from '@/lib/tenant'
import { reportDate, summarizeOrders, type ReportOrder } from '@/lib/reports'
import { ORDER_STATUS_LABELS } from '@/lib/types'
import { getT } from '@/lib/i18n-server'

const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
const panel = 'rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 sm:p-6'

export default async function DashboardPage() {
  const actor = await requireRestaurantUser()
  if (actor.role === 'chef') redirect('/kds')
  const t = await getT()
  if (actor.role !== 'admin') return <div className="mx-auto max-w-7xl space-y-6"><header><h1 className="text-3xl font-semibold">{t('Overview', 'ទិដ្ឋភាពទូទៅ')}</h1><p className="mt-2 text-sm text-(--text-secondary)">{actor.restaurantName ? t(`Welcome to ${actor.restaurantName}.`, `សូមស្វាគមន៍មកកាន់ ${actor.restaurantName}។`) : t('Welcome to your workspace.', 'សូមស្វាគមន៍មកកាន់កន្លែងធ្វើការរបស់អ្នក។')}</p></header><Link href="/tables" className={`${panel} flex items-center gap-4`}><span className="grid size-12 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><QrCode size={22} /></span><span className="flex-1"><strong className="block">{t('Tables & QR codes', 'តុ និងកូដ QR')}</strong><span className="text-sm text-(--text-secondary)">{t('Manage tables and guest access.', 'គ្រប់គ្រងតុ និងការចូលប្រើរបស់ភ្ញៀវ។')}</span></span><ArrowRight size={18} /></Link></div>

  const today = reportDate(new Date())
  const end = new Date(new Date(`${today}T00:00:00+07:00`).getTime() + 86400000)
  const start = new Date(end.getTime() - 30 * 86400000)
  const orders: ReportOrder[] = []
  let failed = false
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await tenantData(actor).orders().gte('created_at', start.toISOString()).lt('created_at', end.toISOString()).order('created_at', { ascending: true }).order('id', { ascending: true }).range(offset, offset + 999)
    if (error) { failed = true; break }
    orders.push(...data as ReportOrder[])
    if (data.length < 1000) break
  }
  const summary = summarizeOrders(orders, reportDate(start), 30)
  const metrics = [
    { label: t('Completed order value', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់'), value: money(summary.completedValue), note: t('Completed orders', 'ការកុម្ម៉ង់ដែលបានបញ្ចប់'), icon: Wallet, color: 'var(--fresh)', bg: 'var(--fresh-glow)' },
    { label: t('Total orders', 'ការកុម្ម៉ង់សរុប'), value: orders.length.toLocaleString('en-US'), note: t('All order statuses', 'គ្រប់ស្ថានភាពការកុម្ម៉ង់'), icon: ClipboardList, color: 'var(--info)', bg: 'color-mix(in srgb,var(--info) 12%,transparent)' },
    { label: t('Average order value', 'តម្លៃមធ្យមក្នុងមួយការកុម្ម៉ង់'), value: money(summary.averageValue), note: t('Completed orders', 'ការកុម្ម៉ង់ដែលបានបញ្ចប់'), icon: ChartNoAxesCombined, color: 'var(--primary)', bg: 'var(--primary-glow)' },
    { label: t('Completed orders', 'ការកុម្ម៉ង់ដែលបានបញ្ចប់'), value: summary.statuses.completed.toLocaleString('en-US'), note: t('Orders fulfilled', 'ការកុម្ម៉ង់ដែលបានបំពេញ'), icon: CircleCheck, color: 'var(--fresh)', bg: 'var(--fresh-glow)' },
  ]
  const max = Math.max(1, ...summary.daily.map(day => day.value))
  const points = summary.daily.map((day, index) => `${index * 600 / 29},${170 - day.value / max * 145}`).join(' ')
  const colors = ['var(--info)', 'var(--primary)', '#9b78d3', 'var(--fresh)', 'var(--danger)']
  let position = 0
  const segments = Object.entries(summary.statuses).map(([status, count], index) => { const startPercent = position; position += orders.length ? count / orders.length * 100 : 0; return { status, count, color: colors[index], start: startPercent, end: position } })
  const gradient = orders.length ? `conic-gradient(${segments.map(segment => `${segment.color} ${segment.start}% ${segment.end}%`).join(',')})` : 'var(--bg-elevated)'

  return <div className="mx-auto max-w-7xl space-y-5 text-(--text-primary) sm:space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-semibold tracking-tight">{t('Overview', 'ទិដ្ឋភាពទូទៅ')}</h1><p className="mt-2 text-sm text-(--text-secondary)">{t('Your restaurant performance at a glance.', 'មើលលទ្ធផលភោជនីយដ្ឋានរបស់អ្នកភ្លាមៗ។')}</p></div><span className="rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 py-2 text-xs text-(--text-secondary)">{t('Last 30 days', '៣០ ថ្ងៃចុងក្រោយ')}</span></header>
    {failed ? <div role="alert" className={`${panel} text-sm text-(--danger)`}>{t('Could not load overview data. Please refresh to try again.', 'មិនអាចផ្ទុកទិន្នន័យទិដ្ឋភាពទូទៅបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ដើម្បីព្យាយាមម្តងទៀត។')}</div> : <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ label, value, note, icon: Icon, color, bg }) => <div key={label} className={panel}><dt className="flex items-start justify-between gap-3 text-xs font-medium text-(--text-secondary)">{label}<span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ color, background: bg }}><Icon size={19} aria-hidden="true" /></span></dt><dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</dd><p className="mt-2 text-xs text-(--text-secondary)">{note}</p></div>)}</dl>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <section className={panel} aria-labelledby="sales-overview"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="sales-overview" className="font-semibold">{t('Sales overview', 'ទិដ្ឋភាពការលក់')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Completed order value over the last 30 days', 'តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ក្នុងរយៈពេល ៣០ ថ្ងៃចុងក្រោយ')}</p></div><Link href="/reports" className="text-xs font-semibold text-(--primary)">{t('View reports', 'មើលរបាយការណ៍')}</Link></div><div className="mt-6"><svg viewBox="0 0 600 190" role="img" aria-label={t(`Completed order value for the last 30 days, totaling ${money(summary.completedValue)}`, `តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ក្នុង ៣០ ថ្ងៃចុងក្រោយ សរុប ${money(summary.completedValue)}`)} className="h-48 w-full overflow-visible" preserveAspectRatio="none"><defs><linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--fresh)" stopOpacity=".2" /><stop offset="100%" stopColor="var(--fresh)" stopOpacity="0" /></linearGradient></defs>{[25, 75, 125, 170].map(y => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="var(--bg-border)" />)}<polygon points={`0,170 ${points} 600,170`} fill="url(#sales-fill)" /><polyline points={points} fill="none" stroke="var(--fresh)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg><div className="mt-3 flex justify-between text-[10px] text-(--text-secondary)"><span>{summary.daily[0].date}</span><span>{summary.daily[14].date}</span><span>{summary.daily[29].date}</span></div></div>{!orders.length && <p className="mt-4 text-xs text-(--text-secondary)">{t('No orders in this period yet.', 'មិនទាន់មានការកុម្ម៉ង់ក្នុងរយៈពេលនេះទេ។')}</p>}</section>
        <section className={panel} aria-labelledby="order-status"><h2 id="order-status" className="font-semibold">{t('Order status', 'ស្ថានភាពការកុម្ម៉ង់')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Current status of orders in this period', 'ស្ថានភាពបច្ចុប្បន្ននៃការកុម្ម៉ង់ក្នុងរយៈពេលនេះ')}</p><div className="mx-auto mt-6 grid size-36 place-items-center rounded-full" style={{ background: gradient }}><div className="grid size-24 place-content-center rounded-full bg-(--bg-card) text-center"><strong className="text-xl tabular-nums">{orders.length}</strong><span className="text-[10px] text-(--text-secondary)">{t('Orders', 'ការកុម្ម៉ង់')}</span></div></div><dl className="mt-6 space-y-3">{segments.map(segment => <div key={segment.status} className="flex items-center gap-2 text-xs"><span className="size-2 rounded-full" style={{ background: segment.color }} aria-hidden="true" /><dt className="flex-1 text-(--text-secondary)">{t(ORDER_STATUS_LABELS[segment.status as keyof typeof ORDER_STATUS_LABELS])}</dt><dd className="font-semibold tabular-nums">{segment.count}</dd></div>)}</dl></section>
      </div>
      <section className={panel} aria-labelledby="top-items">
        <div className="flex justify-between gap-3">
          <div>
            <h2 id="top-items" className="font-semibold">{t('Top selling items', 'មុខម្ហូបលក់ដាច់បំផុត')}</h2>
            <p className="mt-1 text-xs text-(--text-secondary)">{t('Most ordered items in completed orders', 'មុខម្ហូបដែលត្រូវបានកុម្ម៉ង់ច្រើនបំផុតក្នុងការកុម្ម៉ង់ដែលបានបញ្ចប់')}</p>
          </div>
          <Link href="/reports" className="text-xs font-semibold text-(--primary)">{t('View all', 'មើលទាំងអស់')}</Link>
        </div>
        {summary.topItems.length ? 
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[400px] text-left text-sm">
            <thead className="text-xs text-(--text-secondary)">
              <tr>
                <th className="pb-3 font-medium">{t('Item', 'មុខម្ហូប')}</th>
                <th className="pb-3 text-right font-medium">{t('Sold', 'បានលក់')}</th>
                <th className="pb-3 text-right font-medium">{t('Item value', 'តម្លៃមុខម្ហូប')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--bg-border)">{summary.topItems.slice(0, 5).map((item, index) => <tr key={`${item.name}-${index}`}>
              <td className="py-3"><span className="mr-3 text-xs text-(--text-secondary)">{index + 1}</span>{item.name}</td>
              <td className="py-3 text-right tabular-nums">{item.quantity}</td>
              <td className="py-3 text-right tabular-nums">{money(item.value)}</td>
            </tr>)}
            </tbody>
          </table>
        </div> : 
        <p className="mt-6 text-sm text-(--text-secondary) py-12 text-center">{t('Completed orders will appear here.', 'ការកុម្ម៉ង់ដែលបានបញ្ចប់នឹងបង្ហាញនៅទីនេះ។')}</p>}
      </section>
    </>
    }
  </div>
}
