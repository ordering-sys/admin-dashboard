import type { CSSProperties } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, ChartNoAxesCombined, ChefHat, CircleCheck, ClipboardList, Flame, QrCode, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { reportDate, summarizeOrders } from '@/lib/reports'
import { loadOrderSummary } from '@/lib/order-summary'
import { ORDER_STATUS_LABELS } from '@/lib/types'
import { getLang, getT } from '@/lib/i18n-server'
import { getPlanSummary } from '@/lib/plan-summary'
import { MyPlanCard } from '@/components/PlanNotice'

const money = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value)
/** "1 Dec" / "1 ធ្នូ" for a YYYY-MM-DD Cambodia day. */
const shortDay = (day: string, lang: string) => new Intl.DateTimeFormat(lang === 'km' ? 'km-KH' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))
const panel = 'rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 sm:p-6'

export default async function DashboardPage() {
  const actor = await requireRestaurantUser()
  if (actor.role === 'chef') redirect('/kds')
  const [t, lang] = await Promise.all([getT(), getLang()])
  if (actor.role !== 'admin') return <div className="mx-auto max-w-7xl space-y-6"><header><h1 className="text-3xl font-semibold">{t('Overview', 'ទិដ្ឋភាពទូទៅ')}</h1><p className="mt-2 text-sm text-(--text-secondary)">{actor.restaurantName ? t(`Welcome to ${actor.restaurantName}.`, `សូមស្វាគមន៍មកកាន់ ${actor.restaurantName}។`) : t('Welcome to your workspace.', 'សូមស្វាគមន៍មកកាន់កន្លែងធ្វើការរបស់អ្នក។')}</p></header><Link href="/kds" className={`${panel} flex items-center gap-4`}><span className="grid size-12 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><ChefHat size={22} /></span><span className="flex-1"><strong className="block">{t('Orders', 'ការកុម្ម៉ង់')}</strong><span className="text-sm text-(--text-secondary)">{t('Live queue: take and finish orders.', 'ជួរផ្ទាល់៖ ទទួល និងបញ្ចប់ការកុម្ម៉ង់។')}</span></span><ArrowRight size={18} /></Link><Link href="/tables" className={`${panel} flex items-center gap-4`}><span className="grid size-12 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><QrCode size={22} /></span><span className="flex-1"><strong className="block">{t('Tables & QR codes', 'តុ និងកូដ QR')}</strong><span className="text-sm text-(--text-secondary)">{t('Manage tables and guest access.', 'គ្រប់គ្រងតុ និងការចូលប្រើរបស់ភ្ញៀវ។')}</span></span><ArrowRight size={18} /></Link></div>

  const plan = await getPlanSummary(actor.restaurantId).catch(() => null)
  const today = reportDate(new Date())
  const end = new Date(new Date(`${today}T00:00:00+07:00`).getTime() + 86400000)
  const start = new Date(end.getTime() - 30 * 86400000)
  // One database query (ORDER-SUMMARY-SETUP.sql) instead of downloading every order.
  const loaded = await loadOrderSummary(actor.restaurantId, start, end, reportDate(start), 30)
  const failed = !loaded
  const summary = loaded?.summary ?? summarizeOrders([], reportDate(start), 30)
  const totalOrders = loaded?.totalOrders ?? 0
  const todayStats = summary.daily[29]
  const yesterdayStats = summary.daily[28]
  const change = yesterdayStats.value > 0 ? Math.round((todayStats.value - yesterdayStats.value) / yesterdayStats.value * 100) : null
  const activeNow = summary.statuses.pending + summary.statuses.preparing + summary.statuses.ready
  const metrics = [
    { label: t('Sales', 'ការលក់'), value: money(summary.completedValue), note: t('From completed orders', 'ពីការកុម្ម៉ង់ដែលបានបញ្ចប់'), icon: Wallet, color: 'var(--fresh)' },
    { label: t('Orders', 'ការកុម្ម៉ង់'), value: totalOrders.toLocaleString('en-US'), note: t('All statuses', 'គ្រប់ស្ថានភាព'), icon: ClipboardList, color: 'var(--info)' },
    { label: t('Average order', 'មធ្យមក្នុងមួយការកុម្ម៉ង់'), value: money(summary.averageValue), note: t('Per completed order', 'ក្នុងមួយការកុម្ម៉ង់បានបញ្ចប់'), icon: ChartNoAxesCombined, color: 'var(--primary)' },
    { label: t('Completed', 'បានបញ្ចប់'), value: summary.statuses.completed.toLocaleString('en-US'), note: t('Orders served', 'ការកុម្ម៉ង់បានបម្រើ'), icon: CircleCheck, color: 'var(--fresh)' },
  ]
  const max = Math.max(1, ...summary.daily.map(day => day.value))
  const points = summary.daily.map((day, index) => `${index * 600 / 29},${170 - day.value / max * 145}`).join(' ')
  const colors = ['var(--info)', 'var(--primary)', '#9b78d3', 'var(--fresh)', 'var(--danger)']
  let position = 0
  const segments = Object.entries(summary.statuses).map(([status, count], index) => { const startPercent = position; position += totalOrders ? count / totalOrders * 100 : 0; return { status, count, color: colors[index], start: startPercent, end: position } })
  const gradient = totalOrders ? `conic-gradient(${segments.map(segment => `${segment.color} ${segment.start}% ${segment.end}%`).join(',')})` : 'var(--bg-elevated)'

  return <div className="mx-auto max-w-7xl space-y-5 text-(--text-primary) sm:space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-3xl font-semibold tracking-tight">{t('Overview', 'ទិដ្ឋភាពទូទៅ')}</h1><p className="mt-2 text-sm text-(--text-secondary)">{actor.restaurantName ? t(`How ${actor.restaurantName} is doing.`, `ស្ថានភាព ${actor.restaurantName}។`) : t('How your shop is doing.', 'ស្ថានភាពហាងរបស់អ្នក។')}</p></div></header>
    {plan && <MyPlanCard plan={plan} restaurantName={actor.restaurantName ?? ''} />}
    {!failed && <section aria-labelledby="today-title" className="grid gap-3 sm:grid-cols-3">
      <h2 id="today-title" className="sr-only">{t('Today', 'ថ្ងៃនេះ')}</h2>
      <div className={`${panel} admin-stat-card`} style={{ '--tone': 'var(--fresh)' } as CSSProperties}>
        <p className="text-xs font-medium text-(--text-secondary)">{t('Sales today', 'ការលក់ថ្ងៃនេះ')}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{money(todayStats.value)}</p>
        <p className={`mt-2 inline-flex items-center gap-1 text-xs ${change === null ? 'text-(--text-secondary)' : change >= 0 ? 'text-(--fresh)' : 'text-(--danger)'}`}>
          {change !== null && (change >= 0 ? <TrendingUp size={14} aria-hidden="true" /> : <TrendingDown size={14} aria-hidden="true" />)}
          {change === null ? t('No sales yesterday', 'ម្សិលមិញគ្មានការលក់') : t(`${change >= 0 ? '+' : ''}${change}% vs yesterday`, `${change >= 0 ? '+' : ''}${change}% ធៀបម្សិលមិញ`)}
        </p>
      </div>
      <div className={`${panel} admin-stat-card`} style={{ '--tone': 'var(--info)' } as CSSProperties}>
        <p className="text-xs font-medium text-(--text-secondary)">{t('Orders today', 'ការកុម្ម៉ង់ថ្ងៃនេះ')}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{todayStats.orders}</p>
        <p className="mt-2 text-xs text-(--text-secondary)">{t(`Yesterday: ${yesterdayStats.orders}`, `ម្សិលមិញ៖ ${yesterdayStats.orders}`)}</p>
      </div>
      <Link href="/kds" className={`${panel} admin-stat-card group transition-colors hover:border-(--primary)!`}>
        <p className="flex items-center justify-between text-xs font-medium text-(--text-secondary)">{t('In progress now', 'កំពុងដំណើរការ')}<Flame size={16} className={activeNow ? 'text-(--primary)' : ''} aria-hidden="true" /></p>
        <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{activeNow}</p>
        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-(--primary)">{t('Open orders', 'បើកការកុម្ម៉ង់')}<ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" /></p>
      </Link>
    </section>}
    {!failed && <h2 className="pt-2 text-sm font-semibold text-(--text-secondary)">{t('Last 30 days', '៣០ ថ្ងៃចុងក្រោយ')}</h2>}
    {failed ? <div role="alert" className={`${panel} text-sm text-(--danger)`}>{t('Could not load overview data. Please refresh to try again.', 'មិនអាចផ្ទុកទិន្នន័យទិដ្ឋភាពទូទៅបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ដើម្បីព្យាយាមម្តងទៀត។')}</div> : <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(({ label, value, note, icon: Icon, color }) => <div key={label} className={`${panel} admin-stat-card`} style={{ '--tone': color } as CSSProperties}><dt className="flex items-start justify-between gap-3 text-xs font-medium text-(--text-secondary)">{label}<span className="admin-stat-icon grid size-10 shrink-0 place-items-center rounded-xl"><Icon size={19} aria-hidden="true" /></span></dt><dd className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</dd><p className="mt-2 text-xs text-(--text-secondary)">{note}</p></div>)}</dl>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
        <section className={panel} aria-labelledby="sales-overview"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="sales-overview" className="font-semibold">{t('Sales overview', 'ទិដ្ឋភាពការលក់')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Daily sales', 'ការលក់ប្រចាំថ្ងៃ')}</p></div><Link href="/reports" className="text-xs font-semibold text-(--primary)">{t('View reports', 'មើលរបាយការណ៍')}</Link></div><div className="mt-6"><svg viewBox="0 0 600 190" role="img" aria-label={t(`Completed order value for the last 30 days, totaling ${money(summary.completedValue)}`, `តម្លៃការកុម្ម៉ង់ដែលបានបញ្ចប់ក្នុង ៣០ ថ្ងៃចុងក្រោយ សរុប ${money(summary.completedValue)}`)} className="h-48 w-full overflow-visible" preserveAspectRatio="none"><defs><linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--fresh)" stopOpacity=".2" /><stop offset="100%" stopColor="var(--fresh)" stopOpacity="0" /></linearGradient></defs>{[25, 75, 125, 170].map(y => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="var(--bg-border)" />)}<polygon points={`0,170 ${points} 600,170`} fill="url(#sales-fill)" /><polyline points={points} fill="none" stroke="var(--fresh)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg><div className="mt-3 flex justify-between text-[10px] text-(--text-secondary)"><span>{shortDay(summary.daily[0].date, lang)}</span><span>{shortDay(summary.daily[14].date, lang)}</span><span>{t('Today', 'ថ្ងៃនេះ')}</span></div></div>{!totalOrders && <p className="mt-4 text-xs text-(--text-secondary)">{t('No orders in this period yet.', 'មិនទាន់មានការកុម្ម៉ង់ក្នុងរយៈពេលនេះទេ។')}</p>}</section>
        <section className={panel} aria-labelledby="order-status"><h2 id="order-status" className="font-semibold">{t('Order status', 'ស្ថានភាពការកុម្ម៉ង់')}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Where orders are now', 'ស្ថានភាពការកុម្ម៉ង់ឥឡូវនេះ')}</p><div className="mx-auto mt-6 grid size-36 place-items-center rounded-full" style={{ background: gradient }}><div className="grid size-24 place-content-center rounded-full bg-(--bg-card) text-center"><strong className="text-xl tabular-nums">{totalOrders}</strong><span className="text-[10px] text-(--text-secondary)">{t('Orders', 'ការកុម្ម៉ង់')}</span></div></div><dl className="mt-6 space-y-3">{segments.map(segment => <div key={segment.status} className="flex items-center gap-2 text-xs"><span className="size-2 rounded-full" style={{ background: segment.color }} aria-hidden="true" /><dt className="flex-1 text-(--text-secondary)">{t(ORDER_STATUS_LABELS[segment.status as keyof typeof ORDER_STATUS_LABELS])}</dt><dd className="font-semibold tabular-nums">{segment.count}</dd></div>)}</dl></section>
      </div>
      <section className={panel} aria-labelledby="top-items">
        <div className="flex justify-between gap-3">
          <div>
            <h2 id="top-items" className="font-semibold">{t('Top selling items', 'មុខម្ហូបលក់ដាច់បំផុត')}</h2>
            <p className="mt-1 text-xs text-(--text-secondary)">{t('Most sold items', 'មុខម្ហូបលក់ច្រើនបំផុត')}</p>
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
