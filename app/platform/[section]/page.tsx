import { notFound } from 'next/navigation'
import { requirePlatformOwner, isPlatformSection, platformSections, loadPlatformRows, platformToday, usableSubscriptionStatuses, type Field, type PlatformRow } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { PlatformForm } from '@/components/PlatformForm'
import { PlatformSetupNotice } from '@/components/PlatformSetupNotice'
import { savePlatformRecord, createClientAdmin, setClientAdminAccess, deletePlan } from '../actions'
import { PlatformClients } from '@/components/PlatformClients'
import { SubscriptionSetupGuide } from '@/components/SubscriptionSetupGuide'

const panel = 'rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-6'
const date = (value: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Phnom_Penh' }).format(new Date(value))

export default async function PlatformSectionPage({ params }: { params: Promise<{ section: string }> }) {
  await requirePlatformOwner()
  const { section } = await params
  if (section === 'audit') {
    const { rows, error } = await loadPlatformRows('platform_audit_logs')
    return <div className="grid gap-6"><Header title="Audit logs" description="Platform changes, recorded with the actor and before / after values. Latest 500 events; times shown in Phnom Penh." />
      {error ? <PlatformSetupNotice /> : !rows.length ? <Empty /> : rows.map(row => <article key={row.id} className={panel}>
        <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold capitalize">{String(row.entity)} · {String(row.action)}</h2><time className="text-xs text-[var(--text-secondary)]">{date(String(row.created_at))}</time></div>
        <p className="mt-2 break-all text-sm text-[var(--text-secondary)]">{String(row.actor_email)} · Record {row.record_id}</p>
        {row.reason && <p className="mt-2 text-sm">Reason: {String(row.reason)}</p>}
        <details className="mt-4 text-sm"><summary className="cursor-pointer text-[var(--primary)]">View changes</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify({ before: row.before_data, after: row.after_data }, null, 2)}</pre></details>
      </article>)}
    </div>
  }
  if (!isPlatformSection(section)) notFound()
  const config = platformSections[section]
  const [records, clients, plans, accounts, pricingSchema, subscriptions, planUsage] = await Promise.all([
    loadPlatformRows(config.table),
    loadPlatformRows('platform_restaurants'),
    loadPlatformRows('platform_plans'),
    section === 'clients' ? createAdminClient().from('admin_users').select('id, name, email, restaurant_id, active').eq('role', 'admin').order('created_at', { ascending: false }).limit(500) : Promise.resolve({ data: [], error: null }),
    ['plans', 'subscriptions'].includes(section) ? createAdminClient().from('platform_plans').select('price, billing_interval, offering_type').limit(1) : Promise.resolve({ error: null }),
    section === 'clients' ? createAdminClient().from('platform_subscriptions').select('restaurant_id, plan_id, status, period_end').in('status', usableSubscriptionStatuses).gte('period_end', platformToday()).order('period_end', { ascending: false }).limit(1000) : Promise.resolve({ data: [], error: null }),
    // Plans with any subscription record (current or past) cannot be deleted.
    section === 'plans' ? createAdminClient().from('platform_subscriptions').select('plan_id').limit(10000) : Promise.resolve({ data: [], error: null }),
  ])
  const fields: Field[] = config.fields
  const failed = records.error || clients.error || plans.error || !!accounts.error || !!subscriptions.error || !!planUsage.error
  const subscriptionCount = new Map<string, number>()
  for (const row of planUsage.data ?? []) subscriptionCount.set(String(row.plan_id), (subscriptionCount.get(String(row.plan_id)) ?? 0) + 1)
  const lookups = {
    restaurant_id: clients.rows.map(row => ({ id: row.id, name: String(row.name) })),
    plan_id: plans.rows.filter(row => row.offering_type === 'system' && ['monthly', 'yearly'].includes(String(row.billing_interval))).map(row => ({ id: row.id, name: String(row.name) })),
  }
  const names = new Map([...clients.rows, ...plans.rows].map(row => [row.id, String(row.name)]))
  if (section === 'clients' && !failed) {
    // Rows are ordered by latest period end, so the first one per restaurant is its current subscription.
    const currentSubscription = new Map<string, { plan: string; status: string; period_end: string }>()
    for (const row of subscriptions.data ?? []) {
      if (!currentSubscription.has(row.restaurant_id)) currentSubscription.set(row.restaurant_id, { plan: names.get(row.plan_id) ?? 'Plan', status: String(row.status), period_end: String(row.period_end) })
    }
    return <PlatformClients restaurants={records.rows.map(row => ({ id: row.id, name: String(row.name ?? ''), contact_email: String(row.contact_email ?? ''), status: String(row.status ?? 'pending'), operations_enabled: row.operations_enabled === true, subscription: currentSubscription.get(row.id) ?? null }))} accounts={(accounts.data ?? []).map(row => ({ id: row.id, name: row.name ?? '', email: row.email, restaurant_id: row.restaurant_id, active: row.active !== false }))} restaurantFields={fields} />
  }
  function title(row: PlatformRow) { return String(row.name ?? row.subject ?? names.get(String(row.restaurant_id)) ?? row.id) }
  return <div className="grid gap-7">
    <Header title={config.title} description={config.description} />
    {['plans', 'subscriptions', 'settings'].includes(section) && <SubscriptionSetupGuide />}
    {failed ? <PlatformSetupNotice /> : pricingSchema.error ? <div role="alert" className={panel}><h2 className="font-semibold">Plan pricing update required</h2><p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">Apply database/PLAN-PRICING-SETUP.sql from the admin-dashboard project in the Supabase SQL editor. It adds one-time payments and optional add-on services, and preserves existing plans as monthly system plans.</p></div> : <>
      {section === 'clients' && <p className="rounded-xl border border-[var(--bg-border)] p-4 text-sm text-[var(--text-secondary)]">Pending and suspended restaurants cannot sign in. New restaurants also require a tenant data migration before operational access can be enabled. Until then, their client accounts remain blocked from the shared restaurant workspace.</p>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid min-w-0 gap-4" aria-label="Existing records">
          {!records.rows.length && <Empty />}
          {records.rows.map(row => <article key={row.id} className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">{title(row)}</h2>{row.status && <span className="rounded-full bg-[var(--primary-glow)] px-3 py-1 text-xs capitalize text-[var(--primary)]">{String(row.status).replaceAll('_', ' ')}</span>}</div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">{fields.filter(field => !['name', 'notes', 'features'].includes(field.name) && !(row.offering_type === 'addon' && ['staff_limit', 'table_limit'].includes(field.name))).map(field => <div key={field.name}><dt className="text-xs text-[var(--text-secondary)]">{field.label}</dt><dd className="mt-1 break-words">{names.get(String(row[field.name])) ?? String(row[field.name] ?? '—').replaceAll('_', ' ')}</dd></div>)}{section === 'clients' && <div><dt className="text-xs text-[var(--text-secondary)]">Restaurant workspace</dt><dd className="mt-1">{row.operations_enabled ? 'Enabled' : 'Awaiting tenant migration'}</dd></div>}</dl>
            <details className="mt-5 border-t border-[var(--bg-border)] pt-4"><summary className="cursor-pointer text-sm font-semibold text-[var(--primary)]">Edit {section === 'settings' ? 'settings' : 'record'}</summary><div className="mt-4"><PlatformForm action={savePlatformRecord.bind(null, section, row.id)} fields={fields} values={row} lookups={lookups} /></div></details>
            {section === 'plans' && <DeletePlan id={row.id} name={title(row)} subscriptions={subscriptionCount.get(row.id) ?? 0} />}
          </article>)}
          {records.rows.length >= 500 && <p className="text-sm text-[var(--text-secondary)]">Showing the latest 500 records.</p>}
        </section>
        <aside className="grid gap-6">
          {(section !== 'settings' || !records.rows.length) && <section className={panel}><h2 className="mb-5 text-base font-semibold">{section === 'settings' ? 'Configure platform' : `Add ${section === 'clients' ? 'restaurant' : section === 'support' ? 'support request' : section === 'plans' ? 'plan' : 'subscription'}`}</h2><PlatformForm key={`${section}-create`} action={savePlatformRecord.bind(null, section, null)} fields={fields} lookups={lookups} label="Create record" /></section>}
          {section === 'clients' && <section className={panel}><h2 className="mb-2 text-base font-semibold">Create client admin</h2><p className="mb-5 text-sm text-[var(--text-secondary)]">Assign the restaurant owner to a registered restaurant.</p><PlatformForm action={createClientAdmin} fields={[
            { name: 'restaurant_id', label: 'Restaurant', type: 'select', required: true },
            { name: 'name', label: 'Full name', required: true },
            { name: 'email', label: 'Email', type: 'email', required: true },
            { name: 'password', label: 'Initial password', type: 'password', required: true },
          ]} lookups={lookups} label="Create client admin" /></section>}
        </aside>
      </div>
      {section === 'clients' && <section className={panel}><h2 className="mb-4 text-lg font-semibold">Client admin accounts</h2><div className="grid gap-4">{!accounts.data?.length && <p className="text-sm text-[var(--text-secondary)]">No client admins yet.</p>}{accounts.data?.map(account => <article key={account.id} className="rounded-xl border border-[var(--bg-border)] p-4"><h3 className="font-semibold">{account.name} · {account.active === false ? 'Disabled' : 'Enabled'}</h3><p className="mt-1 break-all text-sm text-[var(--text-secondary)]">{account.email} · {names.get(account.restaurant_id) ?? 'Legacy account — restaurant not assigned'}</p><details className="mt-3"><summary className="cursor-pointer text-sm text-[var(--primary)]">Manage access</summary><div className="mt-4 max-w-md"><PlatformForm action={setClientAdminAccess.bind(null, account.id, account.active === false)} fields={[{ name: 'reason', label: 'Reason for access change', required: true }]} label={account.active === false ? 'Enable account' : 'Disable account'} /></div></details></article>)}</div></section>}
    </>}
  </div>
}

function Header({ title, description }: { title: string; description: string }) {
  return <header><span className="admin-eyebrow">SYSTEM OWNER</span><h1 className="mt-3 text-3xl font-semibold">{title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--text-secondary)]">{description}</p></header>
}
function DeletePlan({ id, name, subscriptions }: { id: string; name: string; subscriptions: number }) {
  return <details className="mt-4 border-t border-[var(--bg-border)] pt-4"><summary className="cursor-pointer text-sm font-semibold text-[var(--danger)]">Delete plan</summary><div className="mt-4 max-w-md">
    {subscriptions > 0
      ? <p className="text-sm leading-6 text-[var(--text-secondary)]">This plan has {subscriptions} subscription record{subscriptions === 1 ? '' : 's'}, so it can’t be deleted without losing billing history. To hide it from the public Plans page, edit it and set Publication to <strong>archived</strong>.</p>
      : <><p className="mb-4 text-sm leading-6 text-[var(--text-secondary)]">Permanently removes this plan from the dashboard and the public Plans page. This can’t be undone. The audit log keeps a copy.</p>
        <PlatformForm action={deletePlan.bind(null, id)} fields={[{ name: 'reason', label: 'Reason for deleting', required: true }]} label="Delete plan permanently" tone="danger" confirmMessage={`Delete the plan "${name}" permanently? This can’t be undone.`} /></>}
  </div></details>
}
function Empty() { return <p className={`${panel} text-sm text-[var(--text-secondary)]`}>No records yet. New records will appear here.</p> }
