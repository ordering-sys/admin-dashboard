import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowRight, Building2, CalendarClock, CreditCard, DollarSign, LifeBuoy, ShieldCheck } from 'lucide-react'
import { requirePlatformStaff, loadPlatformRows, platformToday } from '@/lib/platform'
import { SUBSCRIPTION_GRACE_DAYS } from '@/lib/subscription'
import { platformNavigation } from '@/lib/admin-navigation'
import { PlatformSetupNotice } from '@/components/PlatformSetupNotice'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang } from '@/lib/i18n-server'
import { createT } from '@/lib/i18n'
import { formatCambodiaDateTime } from '@/lib/calendar'

/** YYYY-MM-DD shifted by whole days, in UTC so time zones can't move the date. */
function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function dayDiff(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

const EXPIRING_WINDOW_DAYS = 7

export default async function PlatformOverview({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const actor = await requirePlatformStaff()
  const { denied } = await searchParams
  const lang = await getLang()
  const t = createT(lang)
  const db = createAdminClient()
  const today = platformToday()
  const [restaurants, active, subscriptions, support, audit, settings, recurring, expiring] = await Promise.all([
    db.from('platform_restaurants').select('*', { count: 'exact', head: true }),
    db.from('platform_restaurants').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    db.from('platform_subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('period_end', new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())),
    db.from('platform_support_tickets').select('*', { count: 'exact', head: true }).in('status', ['open', 'in_progress']),
    db.from('platform_audit_logs').select('id, actor_email, entity, action, created_at').order('created_at', { ascending: false }).limit(6),
    loadPlatformRows('platform_settings'),
    db.rpc('platform_monthly_value'),
    // Ending within a week, or already ended but still inside the grace period (shop still open).
    db.from('platform_subscriptions').select('id, restaurant_id, plan_id, status, period_end, platform_restaurants(name), platform_plans(name, offering_type)')
      .in('status', ['trial', 'active']).gte('period_end', shiftDate(today, -SUBSCRIPTION_GRACE_DAYS)).lte('period_end', shiftDate(today, EXPIRING_WINDOW_DAYS))
      .order('period_end').limit(50),
  ])
  // A restaurant may have a later subscription that already continues it; those are not at risk.
  const restaurantIds = [...new Set((expiring.data ?? []).map(row => String(row.restaurant_id)))]
  const continued = restaurantIds.length ? await db.from('platform_subscriptions').select('restaurant_id, period_end').in('restaurant_id', restaurantIds)
    .in('status', ['trial', 'active']).gt('period_end', shiftDate(today, EXPIRING_WINDOW_DAYS)).limit(1000) : { data: [], error: null }
  const safe = new Set((continued.data ?? []).map(row => String(row.restaurant_id)))
  const one = <T,>(value: T | T[] | null | undefined) => (Array.isArray(value) ? value[0] : value) ?? null
  const expiringRows = (expiring.data ?? [])
    .filter(row => !safe.has(String(row.restaurant_id)) && one(row.platform_plans as { offering_type?: string } | null)?.offering_type !== 'addon')
    .map(row => ({ id: String(row.id), restaurant: String(one(row.platform_restaurants as { name?: string } | null)?.name ?? '—'), plan: String(one(row.platform_plans as { name?: string } | null)?.name ?? ''), status: String(row.status), periodEnd: String(row.period_end), daysLeft: dayDiff(today, String(row.period_end)) }))
  const failed = [restaurants, active, subscriptions, support, audit, recurring].some(result => !!result.error) || settings.error
  const cards = [
    { label: t('Client restaurants', 'ភោជនីយដ្ឋានអតិថិជន'), value: restaurants.count, icon: Building2, href: '/platform/clients', tone: 'var(--primary)' },
    { label: t('Active restaurants', 'ភោជនីយដ្ឋានសកម្ម'), value: active.count, icon: ShieldCheck, href: '/platform/clients', tone: 'var(--fresh)' },
    { label: t('Current paid plans', 'គម្រោងបង់ប្រាក់បច្ចុប្បន្ន'), value: subscriptions.count, icon: CreditCard, href: '/platform/subscriptions', tone: 'var(--info)' },
    { label: t('Open support requests', 'សំណើជំនួយដែលកំពុងបើក'), value: support.count, icon: LifeBuoy, href: '/platform/support', tone: 'var(--danger)' },
    { label: t('Estimated monthly value (USD)', 'តម្លៃប្រចាំខែប៉ាន់ស្មាន (USD)'), value: `$${Number(recurring.data ?? 0).toFixed(2)}`, icon: DollarSign, href: '/platform/subscriptions', tone: 'var(--fresh)' },
  ]
  return <div className="grid gap-8">
    {actor.platformRole === 'support' && <p role={denied ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${denied ? 'border-(--danger)/40 bg-(--danger)/10' : 'border-(--bg-border) bg-(--bg-card)'}`}>
      {denied ? <strong>{t('That change needs a platform owner. ', 'ការផ្លាស់ប្តូរនោះត្រូវការម្ចាស់ប្រព័ន្ធ។ ')}</strong> : null}
      {t('You have the support role: you can look at everything, view a shop read-only, sign people out and answer support requests. Money, plans, shops and settings are changed by an owner.', 'អ្នកមានតួនាទីជំនួយ៖ អ្នកអាចមើលគ្រប់យ៉ាង មើលហាងដោយមិនកែប្រែ ចាកចេញមនុស្ស និងឆ្លើយសំណើជំនួយ។ ប្រាក់ គម្រោង ហាង និងការកំណត់ត្រូវបានផ្លាស់ប្តូរដោយម្ចាស់។')}
    </p>}
    <header className="rounded-2xl border border-(--bg-border) bg-[radial-gradient(ellipse_at_top_right,var(--primary-glow),transparent)] p-7 sm:p-10"><span className="admin-eyebrow">{t('System owner workspace', 'កន្លែងធ្វើការម្ចាស់ប្រព័ន្ធ')}</span><h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{settings.rows[0]?.name ? String(settings.rows[0].name) : t('Your ordering platform', 'ប្រព័ន្ធកុម្ម៉ង់របស់អ្នក')}</h1><p className="mt-3 max-w-xl text-sm leading-7 text-(--text-secondary)">{t('Manage your clients, subscriptions, and platform access from one place.', 'គ្រប់គ្រងអតិថិជន ការជាវ និងសិទ្ធិចូលប្រើប្រព័ន្ធពីកន្លែងតែមួយ។')}</p><Link href="/platform/clients" className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-lg bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert)">{t('Manage clients', 'គ្រប់គ្រងអតិថិជន')}<ArrowRight size={17} /></Link></header>
    {failed && <PlatformSetupNotice />}
    <section aria-label={t('Platform metrics', 'សូចនាករប្រព័ន្ធ')} className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-5">{cards.map(({ label, value, icon: Icon, href, tone }) => <Link key={label} href={href} style={{ '--tone': tone } as CSSProperties} className="admin-stat-card rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6 transition-colors hover:border-(--tone)!"><span className="admin-stat-icon grid size-11 place-items-center rounded-xl"><Icon size={21} aria-hidden /></span><p className="mt-5 text-3xl font-semibold">{failed ? '—' : value ?? 0}</p><h2 className="mt-2 text-sm text-(--text-secondary)">{label}</h2></Link>)}</section>
    <p className="-mt-4 text-xs leading-5 text-(--text-secondary)">{t('Estimated monthly value uses active, unexpired system plans. Optional add-ons are excluded. It does not represent collected payments.', 'តម្លៃប្រចាំខែប៉ាន់ស្មានប្រើគម្រោងប្រព័ន្ធសកម្ម ដែលមិនទាន់ផុតកំណត់។ សេវាបន្ថែមស្រេចចិត្តមិនរាប់បញ្ចូលទេ។ វាមិនតំណាងឱ្យការទូទាត់ដែលបានប្រមូលទេ។')}</p>
    <section aria-labelledby="expiring-title" className="rounded-2xl border border-(--bg-border) bg-(--bg-card)">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--bg-border) px-6 py-4">
        <div className="flex items-center gap-3"><CalendarClock size={20} className="text-(--primary)" aria-hidden /><div><h2 id="expiring-title" className="font-semibold">{t('Expiring soon', 'ជិតផុតកំណត់')}</h2><p className="text-xs text-(--text-secondary)">{t(`Plans ending in the next ${EXPIRING_WINDOW_DAYS} days, or ended and in the ${SUBSCRIPTION_GRACE_DAYS}-day grace period.`, `គម្រោងដែលនឹងផុតក្នុង ${EXPIRING_WINDOW_DAYS} ថ្ងៃខាងមុខ ឬផុតហើយ ហើយស្ថិតក្នុងរយៈពេលអនុគ្រោះ ${SUBSCRIPTION_GRACE_DAYS} ថ្ងៃ។`)}</p></div></div>
        <Link href="/platform/subscriptions" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)">{t('Open subscriptions', 'បើកការជាវ')}<ArrowRight size={15} /></Link>
      </div>
      {expiring.error || continued.error ? <p className="px-6 py-5 text-sm text-(--text-secondary)">{t('Could not load expiring plans.', 'មិនអាចផ្ទុកគម្រោងជិតផុតកំណត់បានទេ។')}</p>
        : !expiringRows.length ? <p className="px-6 py-5 text-sm text-(--text-secondary)">{t('Nothing ends this week. All shops are covered.', 'គ្មានគម្រោងផុតកំណត់សប្តាហ៍នេះទេ។ ហាងទាំងអស់មានការជាវ។')}</p>
        : <ul className="divide-y divide-(--bg-border)">{expiringRows.map(row => {
          const grace = row.daysLeft < 0
          const locksIn = row.daysLeft + SUBSCRIPTION_GRACE_DAYS
          const tone = grace ? 'bg-(--danger)/10 text-(--danger)' : row.daysLeft <= 2 ? 'bg-(--warning,#d97706)/10 text-(--warning,#d97706)' : 'bg-(--primary-glow) text-(--primary)'
          return <li key={row.id} className="flex flex-wrap items-center gap-3 px-6 py-4">
            <div className="min-w-0 flex-1"><p className="truncate font-semibold">{row.restaurant}</p><p className="text-xs text-(--text-secondary)">{row.plan}{row.status === 'trial' ? ` · ${t('Trial', 'សាកល្បង')}` : ''} · {t('ends', 'ផុត')} {row.periodEnd}</p></div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{grace ? t(`Ended · locks in ${locksIn} day${locksIn === 1 ? '' : 's'}`, `បានផុត · ចាក់សោក្នុង ${locksIn} ថ្ងៃ`) : row.daysLeft === 0 ? t('Ends today', 'ផុតថ្ងៃនេះ') : t(`${row.daysLeft} day${row.daysLeft === 1 ? '' : 's'} left`, `នៅសល់ ${row.daysLeft} ថ្ងៃ`)}</span>
          </li>
        })}</ul>}
    </section>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"><section><h2 className="mb-4 text-xl font-semibold">{t('Platform management', 'ការគ្រប់គ្រងប្រព័ន្ធ')}</h2><div className="grid gap-4 sm:grid-cols-2">{platformNavigation.slice(1).map(({ href, label, description, icon: Icon }) => <Link key={href} href={href} className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6 hover:border-(--primary)"><Icon size={22} className="text-(--primary)" /><h3 className="mt-4 font-semibold">{t(label)}</h3><p className="mt-2 text-sm leading-6 text-(--text-secondary)">{t(description)}</p></Link>)}</div></section>
    <section className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6"><h2 className="text-lg font-semibold">{t('Recent platform activity', 'សកម្មភាពប្រព័ន្ធថ្មីៗ')}</h2>{!audit.data?.length ? <p className="mt-5 text-sm text-(--text-secondary)">{failed ? t('Activity is unavailable.', 'សកម្មភាពមិនអាចប្រើបានទេ។') : t('No platform changes recorded yet.', 'មិនទាន់មានការផ្លាស់ប្តូរប្រព័ន្ធត្រូវបានកត់ត្រាទេ។')}</p> : <ul className="mt-4 divide-y divide-(--bg-border)">{audit.data.map(row => <li key={row.id} className="py-4"><p className="text-sm capitalize">{row.entity} · {row.action}</p><p className="mt-1 break-all text-xs text-(--text-secondary)">{row.actor_email}</p><time className="mt-1 block text-xs text-(--text-secondary)">{formatCambodiaDateTime(row.created_at, lang)}</time></li>)}</ul>}<Link href="/platform/audit" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)">{t('View audit logs', 'មើលកំណត់ត្រាសវនកម្ម')}<ArrowRight size={15} /></Link></section></div>
  </div>
}
