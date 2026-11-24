import Link from 'next/link'
import { ArrowRight, Building2, CreditCard, DollarSign, LifeBuoy, ShieldCheck } from 'lucide-react'
import { requirePlatformOwner, loadPlatformRows } from '@/lib/platform'
import { platformNavigation } from '@/lib/admin-navigation'
import { PlatformSetupNotice } from '@/components/PlatformSetupNotice'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang } from '@/lib/i18n-server'
import { createT } from '@/lib/i18n'
import { formatCambodiaDateTime } from '@/lib/calendar'

export default async function PlatformOverview() {
  await requirePlatformOwner()
  const lang = await getLang()
  const t = createT(lang)
  const db = createAdminClient()
  const [restaurants, active, subscriptions, support, audit, settings, recurring] = await Promise.all([
    db.from('platform_restaurants').select('*', { count: 'exact', head: true }),
    db.from('platform_restaurants').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    db.from('platform_subscriptions').select('*', { count: 'exact', head: true }).eq('status', 'active').gte('period_end', new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())),
    db.from('platform_support_tickets').select('*', { count: 'exact', head: true }).in('status', ['open', 'in_progress']),
    db.from('platform_audit_logs').select('id, actor_email, entity, action, created_at').order('created_at', { ascending: false }).limit(6),
    loadPlatformRows('platform_settings'),
    db.rpc('platform_monthly_value'),
  ])
  const failed = [restaurants, active, subscriptions, support, audit, recurring].some(result => !!result.error) || settings.error
  const cards = [
    { label: t('Client restaurants', 'ភោជនីយដ្ឋានអតិថិជន'), value: restaurants.count, icon: Building2, href: '/platform/clients' },
    { label: t('Active restaurants', 'ភោជនីយដ្ឋានសកម្ម'), value: active.count, icon: ShieldCheck, href: '/platform/clients' },
    { label: t('Current paid plans', 'គម្រោងបង់ប្រាក់បច្ចុប្បន្ន'), value: subscriptions.count, icon: CreditCard, href: '/platform/subscriptions' },
    { label: t('Open support requests', 'សំណើជំនួយដែលកំពុងបើក'), value: support.count, icon: LifeBuoy, href: '/platform/support' },
    { label: t('Estimated monthly value (USD)', 'តម្លៃប្រចាំខែប៉ាន់ស្មាន (USD)'), value: `$${Number(recurring.data ?? 0).toFixed(2)}`, icon: DollarSign, href: '/platform/subscriptions' },
  ]
  return <div className="grid gap-8">
    <header className="rounded-2xl border border-(--bg-border) bg-[radial-gradient(ellipse_at_top_right,var(--primary-glow),transparent)] p-7 sm:p-10"><span className="admin-eyebrow">{t('SYSTEM OWNER WORKSPACE', 'កន្លែងធ្វើការម្ចាស់ប្រព័ន្ធ')}</span><h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{settings.rows[0]?.name ? String(settings.rows[0].name) : t('Your ordering platform', 'ប្រព័ន្ធកុម្ម៉ង់របស់អ្នក')}</h1><p className="mt-3 max-w-xl text-sm leading-7 text-(--text-secondary)">{t('Manage your clients, subscriptions, and platform access from one place.', 'គ្រប់គ្រងអតិថិជន ការជាវ និងសិទ្ធិចូលប្រើប្រព័ន្ធពីកន្លែងតែមួយ។')}</p><Link href="/platform/clients" className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-lg bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert)">{t('Manage clients', 'គ្រប់គ្រងអតិថិជន')}<ArrowRight size={17} /></Link></header>
    {failed && <PlatformSetupNotice />}
    <section aria-label={t('Platform metrics', 'សូចនាករប្រព័ន្ធ')} className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-5">{cards.map(({ label, value, icon: Icon, href }) => <Link key={label} href={href} className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6 hover:border-(--primary)"><Icon size={22} className="text-(--primary)" /><p className="mt-5 text-3xl font-semibold">{failed ? '—' : value ?? 0}</p><h2 className="mt-2 text-sm text-(--text-secondary)">{label}</h2></Link>)}</section>
    <p className="-mt-4 text-xs leading-5 text-(--text-secondary)">{t('Estimated monthly value uses active, unexpired system plans. Optional add-ons are excluded. It does not represent collected payments.', 'តម្លៃប្រចាំខែប៉ាន់ស្មានប្រើគម្រោងប្រព័ន្ធសកម្ម ដែលមិនទាន់ផុតកំណត់។ សេវាបន្ថែមស្រេចចិត្តមិនរាប់បញ្ចូលទេ។ វាមិនតំណាងឱ្យការទូទាត់ដែលបានប្រមូលទេ។')}</p>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"><section><h2 className="mb-4 text-xl font-semibold">{t('Platform management', 'ការគ្រប់គ្រងប្រព័ន្ធ')}</h2><div className="grid gap-4 sm:grid-cols-2">{platformNavigation.slice(1).map(({ href, label, description, icon: Icon }) => <Link key={href} href={href} className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6 hover:border-(--primary)"><Icon size={22} className="text-(--primary)" /><h3 className="mt-4 font-semibold">{t(label)}</h3><p className="mt-2 text-sm leading-6 text-(--text-secondary)">{t(description)}</p></Link>)}</div></section>
    <section className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6"><h2 className="text-lg font-semibold">{t('Recent platform activity', 'សកម្មភាពប្រព័ន្ធថ្មីៗ')}</h2>{!audit.data?.length ? <p className="mt-5 text-sm text-(--text-secondary)">{failed ? t('Activity is unavailable.', 'សកម្មភាពមិនអាចប្រើបានទេ។') : t('No platform changes recorded yet.', 'មិនទាន់មានការផ្លាស់ប្តូរប្រព័ន្ធត្រូវបានកត់ត្រាទេ។')}</p> : <ul className="mt-4 divide-y divide-(--bg-border)">{audit.data.map(row => <li key={row.id} className="py-4"><p className="text-sm capitalize">{row.entity} · {row.action}</p><p className="mt-1 break-all text-xs text-(--text-secondary)">{row.actor_email}</p><time className="mt-1 block text-xs text-(--text-secondary)">{formatCambodiaDateTime(row.created_at, lang)}</time></li>)}</ul>}<Link href="/platform/audit" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)">{t('View audit logs', 'មើលកំណត់ត្រាសវនកម្ម')}<ArrowRight size={15} /></Link></section></div>
  </div>
}
