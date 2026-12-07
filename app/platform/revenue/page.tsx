import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowRight, CalendarClock, CircleAlert, RefreshCw } from 'lucide-react'
import { platformToday, requirePlatformStaff } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang, getT } from '@/lib/i18n-server'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { formatUsd } from '@/lib/bakong/core'
import { SUBSCRIPTION_GRACE_DAYS } from '@/lib/subscription'
import { runSubscriptionUpkeep } from '@/lib/subscription-upkeep'

type Payment = { id: string; bill_number: string; kind: string; amount: string; currency: string; paid_at: string; restaurant: { name: string } | null; plan: { name: string } | null }
type Sub = { id: string; restaurant_id: string; status: string; period_end: string; restaurant: { name: string; status: string } | null; plan: { name: string; price: string; billing_interval: string; offering_type: string } | null }

const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card)'
const MONTHS = 12
const DUE_DAYS = 30

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}
const dayDiff = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
/** YYYY-MM of an instant, in Cambodia time (UTC+7, no daylight saving). */
const cambodiaMonth = (iso: string) => new Date(Date.parse(iso) + 7 * 3_600_000).toISOString().slice(0, 7)
function monthBefore(month: string, back: number) {
  const [y, m] = month.split('-').map(Number)
  const value = new Date(Date.UTC(y, m - 1 - back, 1))
  return value.toISOString().slice(0, 7)
}
const sum = (rows: Payment[]) => rows.reduce((total, row) => total + (Number(row.amount) || 0), 0)

const MONTH_NAMES = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  km: ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'],
}

/**
 * Super admin money view: what came in (KHQR payments), what is due soon, and which shops ended
 * without renewing. Opening it also runs the daily subscription upkeep, so statuses are current
 * even if the scheduled job hasn't run.
 */
export default async function PlatformRevenuePage() {
  const actor = await requirePlatformStaff()
  const [t, lang] = await Promise.all([getT(), getLang()])
  const db = createAdminClient()
  const today = platformToday()
  const thisMonth = today.slice(0, 7)
  const firstMonth = monthBefore(thisMonth, MONTHS - 1)
  // From the first of the oldest month, Cambodia time.
  const since = new Date(Date.parse(`${firstMonth}-01T00:00:00+07:00`)).toISOString()
  // Upkeep can change subscription statuses, so the subscriptions and monthly value are read after
  // it. Paid payments don't depend on it and load at the same time.
  const [payments, [upkeep, subs, monthly]] = await Promise.all([
    db.from('platform_payments')
      .select('id, bill_number, kind, amount, currency, paid_at, restaurant:platform_restaurants!platform_payments_restaurant_id_fkey(name), plan:platform_plans!platform_payments_plan_id_fkey(name)')
      .eq('status', 'paid').gte('paid_at', since).order('paid_at', { ascending: false }).limit(5000),
    runSubscriptionUpkeep(actor.id).then(upkeep => Promise.all([upkeep, db.from('platform_subscriptions')
      .select('id, restaurant_id, status, period_end, restaurant:platform_restaurants(name, status), plan:platform_plans!platform_subscriptions_plan_id_fkey(name, price, billing_interval, offering_type)')
      .neq('status', 'cancelled').order('period_end', { ascending: false }).limit(5000),
    db.rpc('platform_monthly_value')])),
  ])
  const failed = !!payments.error || !!subs.error

  const paid = (payments.data ?? []) as unknown as Payment[]
  const usd = paid.filter(row => row.currency === 'USD')
  const khrTotal = paid.filter(row => row.currency === 'KHR').reduce((total, row) => total + (Number(row.amount) || 0), 0)
  const byMonth = new Map<string, Payment[]>()
  for (const row of usd) {
    const key = cambodiaMonth(row.paid_at)
    byMonth.set(key, [...(byMonth.get(key) ?? []), row])
  }
  const months = Array.from({ length: MONTHS }, (_, index) => monthBefore(thisMonth, MONTHS - 1 - index))
  const monthTotals = months.map(month => ({ month, total: sum(byMonth.get(month) ?? []), count: byMonth.get(month)?.length ?? 0 }))
  const peak = Math.max(...monthTotals.map(row => row.total), 1)
  const current = monthTotals[MONTHS - 1]
  const previous = monthTotals[MONTHS - 2]
  const yearTotal = monthTotals.reduce((total, row) => total + row.total, 0)
  const monthLabel = (month: string) => `${MONTH_NAMES[lang === 'km' ? 'km' : 'en'][Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`

  // One row per shop: its latest system-plan subscription.
  const latest = new Map<string, Sub>()
  for (const row of (subs.data ?? []) as unknown as Sub[]) {
    if (row.plan?.offering_type === 'addon') continue
    if (!latest.has(row.restaurant_id)) latest.set(row.restaurant_id, row)
  }
  const shops = [...latest.values()].filter(row => row.restaurant?.status !== 'suspended')
  const lockDay = shiftDate(today, -SUBSCRIPTION_GRACE_DAYS)
  const due = shops.filter(row => ['trial', 'active'].includes(row.status) && row.period_end >= lockDay && row.period_end <= shiftDate(today, DUE_DAYS))
    .sort((a, b) => a.period_end.localeCompare(b.period_end))
  const dueWeekUsd = due.filter(row => row.status === 'active' && row.period_end <= shiftDate(today, 7)).reduce((total, row) => total + (Number(row.plan?.price) || 0), 0)
  const ended = shops.filter(row => row.status === 'past_due' || row.period_end < lockDay)
    .sort((a, b) => b.period_end.localeCompare(a.period_end))

  const change = previous.total > 0 ? Math.round(((current.total - previous.total) / previous.total) * 100) : null
  const stats = [
    { label: t('Received this month', 'បានទទួលខែនេះ'), value: formatUsd(current.total), note: change === null ? t(`${current.count} payment${current.count === 1 ? '' : 's'}`, `ការបង់ប្រាក់ ${current.count}`) : t(`${change >= 0 ? '+' : ''}${change}% vs last month`, `${change >= 0 ? '+' : ''}${change}% ធៀបខែមុន`) },
    { label: t('Last month', 'ខែមុន'), value: formatUsd(previous.total), note: t(`${previous.count} payment${previous.count === 1 ? '' : 's'}`, `ការបង់ប្រាក់ ${previous.count}`) },
    { label: t(`Last ${MONTHS} months`, `${MONTHS} ខែចុងក្រោយ`), value: formatUsd(yearTotal), note: khrTotal > 0 ? t(`plus ៛${khrTotal.toLocaleString('en-US')} in riel`, `បូក ៛${khrTotal.toLocaleString('en-US')} ជាប្រាក់រៀល`) : t('KHQR payments, USD', 'ការបង់ប្រាក់ KHQR ជាដុល្លារ') },
    { label: t('Estimated monthly value', 'តម្លៃប្រចាំខែប៉ាន់ស្មាន'), value: monthly.error ? '—' : formatUsd(monthly.data ?? 0), note: t(`${formatUsd(dueWeekUsd)} of renewals due this week`, `ការបន្ត ${formatUsd(dueWeekUsd)} ត្រូវដល់សប្តាហ៍នេះ`) },
  ]

  return <div className="grid gap-6">
    <header>
      <span className="admin-eyebrow">{t('System owner', 'ម្ចាស់ប្រព័ន្ធ')}</span>
      <h1 className="mt-3 text-3xl font-semibold">{t('Revenue', 'ចំណូល')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-(--text-secondary)">{t('Money received through KHQR plan payments, renewals coming up, and shops that ended without renewing. Payments you recorded by hand on a subscription are not counted here.', 'ប្រាក់ដែលបានទទួលតាមការបង់ថ្លៃគម្រោង KHQR ការបន្តដែលនឹងមកដល់ និងហាងដែលផុតកំណត់ដោយមិនបន្ត។ ការបង់ប្រាក់ដែលអ្នកកត់ត្រាដោយដៃលើការជាវ មិនរាប់បញ្ចូលនៅទីនេះទេ។')}</p>
    </header>

    {upkeep === null && <p role="status" className="flex gap-3 rounded-xl border border-(--bg-border) bg-(--bg-card) p-4 text-sm"><CircleAlert size={18} className="mt-0.5 shrink-0 text-(--primary)" aria-hidden />{t('Automatic plan upkeep is not set up yet. Run database/SUBSCRIPTION-UPKEEP-SETUP.sql in Supabase to start booked plans on their date and mark ended plans.', 'ការថែទាំគម្រោងស្វ័យប្រវត្តិមិនទាន់បានរៀបចំទេ។ សូមដំណើរការ database/SUBSCRIPTION-UPKEEP-SETUP.sql ក្នុង Supabase ដើម្បីចាប់ផ្តើមគម្រោងដែលបានកក់តាមកាលបរិច្ឆេទ និងសម្គាល់គម្រោងដែលផុតកំណត់។')}</p>}
    {upkeep && (upkeep.plansSwitched > 0 || upkeep.markedPastDue > 0) && <p role="status" className="flex gap-3 rounded-xl border border-(--bg-border) bg-(--bg-card) p-4 text-sm"><RefreshCw size={18} className="mt-0.5 shrink-0 text-(--primary)" aria-hidden />{t(`Updated just now: ${upkeep.plansSwitched} booked plan(s) started, ${upkeep.markedPastDue} ended plan(s) marked past due. See Audit logs.`, `បានធ្វើបច្ចុប្បន្នភាពឥឡូវនេះ៖ គម្រោងដែលបានកក់ ${upkeep.plansSwitched} បានចាប់ផ្តើម គម្រោងផុតកំណត់ ${upkeep.markedPastDue} ត្រូវបានសម្គាល់ថាហួសកំណត់។ មើលកំណត់ត្រាសវនកម្ម។`)}</p>}
    {failed && <p role="alert" className="rounded-xl border border-(--danger)/40 p-4 text-sm text-(--danger)">{t('Could not load payments or subscriptions. The numbers below may be incomplete; refresh to try again.', 'មិនអាចផ្ទុកការបង់ប្រាក់ ឬការជាវបានទេ។ លេខខាងក្រោមអាចមិនពេញលេញ។ សូមផ្ទុកឡើងវិញ។')}</p>}

    <section aria-label={t('Money summary', 'សង្ខេបប្រាក់')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((stat, index) => <div key={stat.label} className={`${card} admin-stat-card p-5`} style={{ '--tone': ['var(--fresh)', 'var(--info)', 'var(--primary)', 'var(--fresh)'][index] } as CSSProperties}>
        <h2 className="text-sm text-(--text-secondary)">{stat.label}</h2>
        <p className="mt-2 text-3xl font-semibold tabular-nums">{failed ? '—' : stat.value}</p>
        <p className="mt-1 text-xs text-(--text-secondary)">{stat.note}</p>
      </div>)}
    </section>

    <section aria-labelledby="months-title" className={`${card} p-6`}>
      <h2 id="months-title" className="font-semibold">{t('Received per month (USD)', 'ប្រាក់ទទួលបានប្រចាំខែ (USD)')}</h2>
      <ol className="mt-5 flex h-44 items-end gap-1.5 sm:gap-3">
        {monthTotals.map(row => <li key={row.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" aria-label={`${monthLabel(row.month)}: ${formatUsd(row.total)}`}>
          <span className="hidden text-[11px] tabular-nums text-(--text-secondary) sm:block" aria-hidden>{row.total > 0 ? formatUsd(row.total).replace('.00', '') : ''}</span>
          <span aria-hidden className={`w-full rounded-t-md ${row.month === thisMonth ? 'bg-(--primary)' : 'bg-(--primary)/35'}`} style={{ height: `${Math.max(row.total > 0 ? 4 : 1, (row.total / peak) * 100)}%` }} />
          <span aria-hidden className="text-[11px] text-(--text-secondary)">{MONTH_NAMES[lang === 'km' ? 'km' : 'en'][Number(row.month.slice(5)) - 1]}</span>
        </li>)}
      </ol>
    </section>

    <div className="grid items-start gap-6 xl:grid-cols-2">
      <section aria-labelledby="due-title" className={card}>
        <div className="flex items-center gap-3 border-b border-(--bg-border) px-6 py-4"><CalendarClock size={20} className="text-(--primary)" aria-hidden /><div><h2 id="due-title" className="font-semibold">{t(`Renewals due in the next ${DUE_DAYS} days`, `ការបន្តដែលត្រូវដល់ក្នុង ${DUE_DAYS} ថ្ងៃខាងមុខ`)}</h2><p className="text-xs text-(--text-secondary)">{t('Owners get Telegram reminders 7, 3 and 1 days before, and once after the end.', 'ម្ចាស់ហាងទទួលការរំលឹកតាម Telegram មុន 7, 3 និង 1 ថ្ងៃ និងម្តងក្រោយផុតកំណត់។')}</p></div></div>
        {!due.length ? <p className="px-6 py-5 text-sm text-(--text-secondary)">{failed ? '—' : t('No plans end in the next 30 days.', 'គ្មានគម្រោងផុតកំណត់ក្នុង 30 ថ្ងៃខាងមុខទេ។')}</p>
          : <ul className="divide-y divide-(--bg-border)">{due.map(row => {
            const left = dayDiff(today, row.period_end)
            return <li key={row.id} className="flex flex-wrap items-center gap-3 px-6 py-3.5">
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{row.restaurant?.name ?? '—'}</p><p className="text-xs text-(--text-secondary)">{row.plan?.name}{row.status === 'trial' ? ` · ${t('Trial', 'សាកល្បង')}` : ` · ${formatUsd(row.plan?.price)}`} · {t('ends', 'ផុត')} {row.period_end}</p></div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${left < 0 ? 'bg-(--danger)/10 text-(--danger)' : left <= 3 ? 'bg-(--warning,#d97706)/10 text-(--warning,#d97706)' : 'bg-(--bg-elevated) text-(--text-secondary)'}`}>{left < 0 ? t('In grace period', 'ក្នុងរយៈពេលអនុគ្រោះ') : left === 0 ? t('Ends today', 'ផុតថ្ងៃនេះ') : t(`${left} day${left === 1 ? '' : 's'} left`, `នៅសល់ ${left} ថ្ងៃ`)}</span>
            </li>
          })}</ul>}
      </section>

      <section aria-labelledby="ended-title" className={card}>
        <div className="border-b border-(--bg-border) px-6 py-4"><h2 id="ended-title" className="font-semibold">{t('Ended, not renewed', 'ផុតកំណត់ មិនបានបន្ត')}</h2><p className="text-xs text-(--text-secondary)">{t('These shops are locked. Contact them to win them back, or suspend them in Clients.', 'ហាងទាំងនេះត្រូវបានចាក់សោ។ ទាក់ទងពួកគេដើម្បីឱ្យត្រឡប់មកវិញ ឬផ្អាកពួកគេក្នុងអតិថិជន។')}</p></div>
        {!ended.length ? <p className="px-6 py-5 text-sm text-(--text-secondary)">{failed ? '—' : t('No ended shops. Everyone is covered.', 'គ្មានហាងផុតកំណត់ទេ។ ហាងទាំងអស់មានការជាវ។')}</p>
          : <ul className="divide-y divide-(--bg-border)">{ended.map(row => <li key={row.id} className="flex flex-wrap items-center gap-3 px-6 py-3.5">
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{row.restaurant?.name ?? '—'}</p><p className="text-xs text-(--text-secondary)">{row.plan?.name} · {t('ended', 'ផុត')} {row.period_end}</p></div>
            <span className="text-xs tabular-nums text-(--text-secondary)">{t(`${dayDiff(row.period_end, today)} days ago`, `${dayDiff(row.period_end, today)} ថ្ងៃមុន`)}</span>
          </li>)}</ul>}
        <Link href="/platform/clients" className="m-4 inline-flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-(--primary)">{t('Open clients', 'បើកអតិថិជន')}<ArrowRight size={15} aria-hidden /></Link>
      </section>
    </div>

    <section aria-labelledby="recent-title" className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--bg-border) px-6 py-4"><h2 id="recent-title" className="font-semibold">{t('Recent payments', 'ការបង់ប្រាក់ថ្មីៗ')}</h2><Link href="/platform/payments" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)">{t('All KHQR payments', 'ការបង់ប្រាក់ KHQR ទាំងអស់')}<ArrowRight size={15} aria-hidden /></Link></div>
      {!paid.length ? <p className="px-6 py-5 text-sm text-(--text-secondary)">{failed ? '—' : t('No payments in the last 12 months yet.', 'មិនទាន់មានការបង់ប្រាក់ក្នុង 12 ខែចុងក្រោយទេ។')}</p>
        : <ul className="divide-y divide-(--bg-border)">{paid.slice(0, 10).map(row => <li key={row.id} className="flex flex-wrap items-center gap-3 px-6 py-3.5">
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{row.restaurant?.name ?? '—'}</p><p className="text-xs text-(--text-secondary)">{row.plan?.name} · {t(row.kind === 'renew' ? 'Renewal' : row.kind === 'upgrade' ? 'Upgrade' : row.kind === 'new' ? 'New' : 'Change', row.kind === 'renew' ? 'ការបន្ត' : row.kind === 'upgrade' ? 'ការដំឡើង' : row.kind === 'new' ? 'ថ្មី' : 'ការផ្លាស់ប្តូរ')} · {formatCambodiaDateTime(row.paid_at, lang)}</p></div>
          <span className="font-semibold tabular-nums">{row.currency === 'KHR' ? `៛${Number(row.amount).toLocaleString('en-US')}` : formatUsd(row.amount)}</span>
        </li>)}</ul>}
    </section>
  </div>
}
