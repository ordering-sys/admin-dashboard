import Link from 'next/link'
import { ArrowRight, Building2, CreditCard, DollarSign, LifeBuoy, ShieldCheck } from 'lucide-react'
import { requirePlatformOwner, loadPlatformRows } from '@/lib/platform'
import { platformNavigation } from '@/lib/admin-navigation'
import { PlatformSetupNotice } from '@/components/PlatformSetupNotice'
import { createAdminClient } from '@/lib/supabase/admin'

export default async function PlatformOverview() {
  await requirePlatformOwner()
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
    { label: 'Client restaurants', value: restaurants.count, icon: Building2, href: '/platform/clients' },
    { label: 'Active restaurants', value: active.count, icon: ShieldCheck, href: '/platform/clients' },
    { label: 'Current paid plans', value: subscriptions.count, icon: CreditCard, href: '/platform/subscriptions' },
    { label: 'Open support requests', value: support.count, icon: LifeBuoy, href: '/platform/support' },
    { label: 'Estimated monthly value (USD)', value: `$${Number(recurring.data ?? 0).toFixed(2)}`, icon: DollarSign, href: '/platform/subscriptions' },
  ]
  return <div className="grid gap-8">
    <header className="rounded-2xl border border-[var(--bg-border)] bg-[radial-gradient(ellipse_at_top_right,var(--primary-glow),transparent)] p-7 sm:p-10"><span className="admin-eyebrow">SYSTEM OWNER WORKSPACE</span><h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{String(settings.rows[0]?.name ?? 'Your ordering platform')}</h1><p className="mt-3 max-w-xl text-sm leading-7 text-[var(--text-secondary)]">Manage your clients, subscriptions, and platform access from one place.</p><Link href="/platform/clients" className="mt-6 inline-flex min-h-11 items-center gap-3 rounded-lg bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)]">Manage clients<ArrowRight size={17} /></Link></header>
    {failed && <PlatformSetupNotice />}
    <section aria-label="Platform metrics" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-5">{cards.map(({ label, value, icon: Icon, href }) => <Link key={label} href={href} className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-6 hover:border-[var(--primary)]"><Icon size={22} className="text-[var(--primary)]" /><p className="mt-5 text-3xl font-semibold">{failed ? '—' : value ?? 0}</p><h2 className="mt-2 text-sm text-[var(--text-secondary)]">{label}</h2></Link>)}</section>
    <p className="-mt-4 text-xs leading-5 text-[var(--text-secondary)]">Estimated monthly value uses monthly equivalents for active, unexpired recurring system plans. One-time builds and optional add-ons are excluded. It does not represent collected payments.</p>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"><section><h2 className="mb-4 text-xl font-semibold">Platform management</h2><div className="grid gap-4 sm:grid-cols-2">{platformNavigation.slice(1).map(({ href, label, description, icon: Icon }) => <Link key={href} href={href} className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-6 hover:border-[var(--primary)]"><Icon size={22} className="text-[var(--primary)]" /><h3 className="mt-4 font-semibold">{label}</h3><p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">{description}</p></Link>)}</div></section>
    <section className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-6"><h2 className="text-lg font-semibold">Recent platform activity</h2>{!audit.data?.length ? <p className="mt-5 text-sm text-[var(--text-secondary)]">{failed ? 'Activity is unavailable.' : 'No platform changes recorded yet.'}</p> : <ul className="mt-4 divide-y divide-[var(--bg-border)]">{audit.data.map(row => <li key={row.id} className="py-4"><p className="text-sm capitalize">{row.entity} · {row.action}</p><p className="mt-1 break-all text-xs text-[var(--text-secondary)]">{row.actor_email}</p><time className="mt-1 block text-xs text-[var(--text-secondary)]">{new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(row.created_at))}</time></li>)}</ul>}<Link href="/platform/audit" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--primary)]">View audit logs<ArrowRight size={15} /></Link></section></div>
  </div>
}
