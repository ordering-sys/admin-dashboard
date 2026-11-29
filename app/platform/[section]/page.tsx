import { notFound } from 'next/navigation'
import { requirePlatformOwner, isPlatformSection, platformSections, loadPlatformRows, platformToday, usableSubscriptionStatuses, type Field, type PlatformRow } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { PlatformForm } from '@/components/PlatformForm'
import { PlatformSetupNotice } from '@/components/PlatformSetupNotice'
import { savePlatformRecord, createClientAdmin, setClientAdminAccess, deletePlan } from '../actions'
import { PlatformClients } from '@/components/PlatformClients'
import { SubscriptionSetupGuide } from '@/components/SubscriptionSetupGuide'
import { PlatformPlans } from '@/components/Plans/PlatformPlans'
import { isCardStyle, toAccent } from '@/components/Plans/plan-format'
import { PERK_CUSTOM_COLORS, templatesFromPerks } from '@/lib/perks'
import { getLang } from '@/lib/i18n-server'
import { createT, type Lang, type Translate } from '@/lib/i18n'
import { optionLabel } from '@/lib/platform-schema'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { adminMainDomain, adminSubdomainRoot } from '@/lib/admin-domains'

const panel = 'rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6'
const date = (lang: Lang, value: string) => formatCambodiaDateTime(value, lang)

export default async function PlatformSectionPage({ params }: { params: Promise<{ section: string }> }) {
  await requirePlatformOwner()
  const { section } = await params
  const lang = await getLang()
  const t = createT(lang)
  if (section === 'audit') {
    const { rows, error } = await loadPlatformRows('platform_audit_logs')
    return <div className="grid gap-6"><Header t={t} title={t('Audit logs', 'កំណត់ត្រាសវនកម្ម')} description={t('Platform changes, recorded with the actor and before / after values. Latest 500 events; times shown in Phnom Penh.', 'ការផ្លាស់ប្តូរប្រព័ន្ធ ដែលកត់ត្រាជាមួយអ្នកធ្វើ និងតម្លៃមុន / ក្រោយ។ ព្រឹត្តិការណ៍ចុងក្រោយ 500; ម៉ោងបង្ហាញតាមភ្នំពេញ។')} />
      {error ? <PlatformSetupNotice /> : !rows.length ? <Empty t={t} /> : rows.map(row => <article key={row.id} className={panel}>
        <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold capitalize">{String(row.entity)} · {String(row.action)}</h2><time className="text-xs text-(--text-secondary)">{date(lang, String(row.created_at))}</time></div>
        <p className="mt-2 break-all text-sm text-(--text-secondary)">{String(row.actor_email)} · {t('Record', 'កំណត់ត្រា')} {row.record_id}</p>
        {row.reason && <p className="mt-2 text-sm">{t('Reason', 'មូលហេតុ')}: {String(row.reason)}</p>}
        <details className="mt-4 text-sm"><summary className="cursor-pointer text-(--primary)">{t('View changes', 'មើលការផ្លាស់ប្តូរ')}</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all text-xs">{JSON.stringify({ before: row.before_data, after: row.after_data }, null, 2)}</pre></details>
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
      if (!currentSubscription.has(row.restaurant_id)) currentSubscription.set(row.restaurant_id, { plan: names.get(row.plan_id) ?? t('Plan', 'គម្រោង'), status: String(row.status), period_end: String(row.period_end) })
    }
    return <PlatformClients restaurants={records.rows.map(row => ({ id: row.id, name: String(row.name ?? ''), contact_email: String(row.contact_email ?? ''), status: String(row.status ?? 'pending'), operations_enabled: row.operations_enabled === true, admin_domain: typeof row.admin_custom_domain === 'string' ? row.admin_custom_domain : null, subscription: currentSubscription.get(row.id) ?? null }))} accounts={(accounts.data ?? []).map(row => ({ id: row.id, name: row.name ?? '', email: row.email, restaurant_id: row.restaurant_id, active: row.active !== false }))} restaurantFields={fields} adminDomainRoot={adminSubdomainRoot()} adminMainDomain={adminMainDomain()} />
  }
  if (section === 'plans' && !failed && !pricingSchema.error) {
    // Card style columns come from PLAN-STYLE-SETUP.sql; until then the form hides the style picker.
    const styleColumns = await createAdminClient().from('platform_plans').select('card_style').limit(1)
    const perkColumns = await createAdminClient().from('platform_plans').select('perks').limit(1)
    return <PlatformPlans pricingUrl={publicPricingUrl()} styleReady={!styleColumns.error} perksReady={!perkColumns.error} plans={records.rows.map(row => ({
      id: row.id,
      name: String(row.name ?? ''),
      offering_type: row.offering_type === 'addon' ? 'addon' : 'system',
      billing_interval: row.billing_interval === 'yearly' || row.billing_interval === 'one_time' ? row.billing_interval : 'monthly',
      price: Number(row.price ?? row.monthly_price ?? 0),
      staff_limit: Number(row.staff_limit ?? 1),
      table_limit: Number(row.table_limit ?? 1),
      features: String(row.features ?? ''),
      status: row.status === 'archived' ? 'archived' : 'active',
      card_style: isCardStyle(row.card_style) ? row.card_style : 'standard',
      accent: toAccent(row.accent),
      custom_colors: Array.isArray(row.perks) && (row.perks as unknown[]).includes(PERK_CUSTOM_COLORS),
      seasonal_templates: Array.isArray(row.perks) ? templatesFromPerks(row.perks as string[]) : [],
      subscriptions: subscriptionCount.get(row.id) ?? 0,
    }))} />
  }
  function title(row: PlatformRow) { return String(row.name ?? row.subject ?? names.get(String(row.restaurant_id)) ?? row.id) }
  return <div className="grid gap-7">
    <Header t={t} title={t(config.title)} description={t(config.description)} />
    {['plans', 'subscriptions', 'settings'].includes(section) && <SubscriptionSetupGuide />}
    {failed ? <PlatformSetupNotice /> : pricingSchema.error ? <div role="alert" className={panel}><h2 className="font-semibold">{t('Plan pricing update required', 'ត្រូវការធ្វើបច្ចុប្បន្នភាពតម្លៃគម្រោង')}</h2><p className="mt-3 text-sm leading-7 text-(--text-secondary)">{t('Apply database/PLAN-PRICING-SETUP.sql from the admin-dashboard project in the Supabase SQL editor. It adds one-time payments and optional add-on services, and preserves existing plans as monthly system plans.', 'សូមអនុវត្ត database/PLAN-PRICING-SETUP.sql ពីគម្រោង admin-dashboard នៅក្នុង Supabase SQL editor។ វាបន្ថែមការទូទាត់ម្តង និងសេវាបន្ថែមស្រេចចិត្ត ហើយរក្សាគម្រោងដែលមានស្រាប់ជាគម្រោងប្រព័ន្ធប្រចាំខែ។')}</p></div> : <>
      {section === 'clients' && <p className="rounded-xl border border-(--bg-border) p-4 text-sm text-(--text-secondary)">{t('Pending and suspended restaurants cannot sign in. New restaurants also require a tenant data migration before operational access can be enabled. Until then, their client accounts remain blocked from the shared restaurant workspace.', 'ភោជនីយដ្ឋានដែលកំពុងរង់ចាំ និងបានផ្អាកមិនអាចចូលបានទេ។ ភោជនីយដ្ឋានថ្មីក៏ត្រូវការការផ្លាស់ប្តូរទិន្នន័យ មុនពេលអាចបើកការចូលប្រើប្រតិបត្តិការ។ រហូតដល់ពេលនោះ គណនីអតិថិជនរបស់ពួកគេនៅតែត្រូវបានរារាំង។')}</p>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="grid min-w-0 gap-4" aria-label={t('Existing records', 'កំណត់ត្រាដែលមានស្រាប់')}>
          {!records.rows.length && <Empty t={t} />}
          {records.rows.map(row => <article key={row.id} className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">{title(row)}</h2>{row.status && <span className="rounded-full bg-(--primary-glow) px-3 py-1 text-xs text-(--primary)">{t(optionLabel(String(row.status)))}</span>}</div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">{fields.filter(field => !['name', 'notes', 'features'].includes(field.name) && !(row.offering_type === 'addon' && ['staff_limit', 'table_limit'].includes(field.name))).map(field => <div key={field.name}><dt className="text-xs text-(--text-secondary)">{t(field.label)}</dt><dd className="mt-1 wrap-break-word">{names.get(String(row[field.name])) ?? (field.options && row[field.name] != null ? t(optionLabel(String(row[field.name]))) : String(row[field.name] ?? '—').replaceAll('_', ' '))}</dd></div>)}{section === 'clients' && <div><dt className="text-xs text-(--text-secondary)">{t('Restaurant workspace', 'កន្លែងធ្វើការភោជនីយដ្ឋាន')}</dt><dd className="mt-1">{row.operations_enabled ? t('Enabled', 'បានបើក') : t('Awaiting tenant migration', 'កំពុងរង់ចាំការផ្លាស់ប្តូរទិន្នន័យ')}</dd></div>}</dl>
            <details className="mt-5 border-t border-(--bg-border) pt-4"><summary className="cursor-pointer text-sm font-semibold text-(--primary)">{section === 'settings' ? t('Edit settings', 'កែការកំណត់') : t('Edit record', 'កែកំណត់ត្រា')}</summary><div className="mt-4"><PlatformForm action={savePlatformRecord.bind(null, section, row.id)} fields={fields} values={row} lookups={lookups} /></div></details>
            {section === 'plans' && <DeletePlan t={t} id={row.id} name={title(row)} subscriptions={subscriptionCount.get(row.id) ?? 0} />}
          </article>)}
          {records.rows.length >= 500 && <p className="text-sm text-(--text-secondary)">{t('Showing the latest 500 records.', 'បង្ហាញកំណត់ត្រាចុងក្រោយ 500។')}</p>}
        </section>
        <aside className="grid gap-6">
          {(section !== 'settings' || !records.rows.length) && <section className={panel}><h2 className="mb-5 text-base font-semibold">{section === 'settings' ? t('Configure platform', 'កំណត់រចនាសម្ព័ន្ធប្រព័ន្ធ') : section === 'clients' ? t('Add restaurant', 'បន្ថែមភោជនីយដ្ឋាន') : section === 'support' ? t('Add support request', 'បន្ថែមសំណើជំនួយ') : section === 'plans' ? t('Add plan', 'បន្ថែមគម្រោង') : t('Add subscription', 'បន្ថែមការជាវ')}</h2><PlatformForm key={`${section}-create`} action={savePlatformRecord.bind(null, section, null)} fields={fields} lookups={lookups} label={t('Create record', 'បង្កើតកំណត់ត្រា')} /></section>}
          {section === 'clients' && <section className={panel}><h2 className="mb-2 text-base font-semibold">{t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន')}</h2><p className="mb-5 text-sm text-(--text-secondary)">{t('Assign the restaurant owner to a registered restaurant.', 'ភ្ជាប់ម្ចាស់ភោជនីយដ្ឋានទៅភោជនីយដ្ឋានដែលបានចុះឈ្មោះ។')}</p><PlatformForm action={createClientAdmin} fields={[
            { name: 'restaurant_id', label: { en: 'Restaurant', km: 'ភោជនីយដ្ឋាន' }, type: 'select', required: true },
            { name: 'name', label: { en: 'Full name', km: 'ឈ្មោះពេញ' }, required: true },
            { name: 'email', label: { en: 'Email', km: 'អ៊ីមែល' }, type: 'email', required: true },
            { name: 'password', label: { en: 'Initial password', km: 'ពាក្យសម្ងាត់ដំបូង' }, type: 'password', required: true },
          ]} lookups={lookups} label={t('Create client admin', 'បង្កើតអ្នកគ្រប់គ្រងអតិថិជន')} /></section>}
        </aside>
      </div>
      {section === 'clients' && <section className={panel}><h2 className="mb-4 text-lg font-semibold">{t('Client admin accounts', 'គណនីអ្នកគ្រប់គ្រងអតិថិជន')}</h2><div className="grid gap-4">{!accounts.data?.length && <p className="text-sm text-(--text-secondary)">{t('No client admins yet.', 'មិនទាន់មានអ្នកគ្រប់គ្រងអតិថិជនទេ។')}</p>}{accounts.data?.map(account => <article key={account.id} className="rounded-xl border border-(--bg-border) p-4"><h3 className="font-semibold">{account.name} · {account.active === false ? t('Disabled', 'បានបិទ') : t('Enabled', 'បានបើក')}</h3><p className="mt-1 break-all text-sm text-(--text-secondary)">{account.email} · {names.get(account.restaurant_id) ?? t('Legacy account — restaurant not assigned', 'គណនីចាស់ — មិនទាន់ភ្ជាប់ភោជនីយដ្ឋាន')}</p><details className="mt-3"><summary className="cursor-pointer text-sm text-(--primary)">{t('Manage access', 'គ្រប់គ្រងសិទ្ធិ')}</summary><div className="mt-4 max-w-md"><PlatformForm action={setClientAdminAccess.bind(null, account.id, account.active === false)} fields={[{ name: 'reason', label: { en: 'Reason for access change', km: 'មូលហេតុនៃការផ្លាស់ប្តូរសិទ្ធិ' }, required: true }]} label={account.active === false ? t('Enable account', 'បើកគណនី') : t('Disable account', 'បិទគណនី')} /></div></details></article>)}</div></section>}
    </>}
  </div>
}

/** The public website's Plans page, when NEXT_PUBLIC_SITE_URL is configured. */
function publicPricingUrl() {
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? '')
    return ['http:', 'https:'].includes(site.protocol) ? new URL('/pricing', site).href : null
  } catch { return null }
}

function Header({ t, title, description }: { t: Translate; title: string; description: string }) {
  return <header><span className="admin-eyebrow">{t('SYSTEM OWNER', 'ម្ចាស់ប្រព័ន្ធ')}</span><h1 className="mt-3 text-3xl font-semibold">{title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-(--text-secondary)">{description}</p></header>
}
function DeletePlan({ t, id, name, subscriptions }: { t: Translate; id: string; name: string; subscriptions: number }) {
  return <details className="mt-4 border-t border-(--bg-border) pt-4"><summary className="cursor-pointer text-sm font-semibold text-(--danger)">{t('Delete plan', 'លុបគម្រោង')}</summary><div className="mt-4 max-w-md">
    {subscriptions > 0
      ? <p className="text-sm leading-6 text-(--text-secondary)">{t(`This plan has ${subscriptions} subscription record${subscriptions === 1 ? '' : 's'}, so it can’t be deleted without losing billing history. To hide it from the public Plans page, edit it and set Publication to “archived”.`, `គម្រោងនេះមានកំណត់ត្រាការជាវ ${subscriptions} ដូច្នេះមិនអាចលុបបានទេ បើមិនចង់បាត់ប្រវត្តិវិក្កយបត្រ។ ដើម្បីលាក់វាពីទំព័រគម្រោងសាធារណៈ សូមកែវា ហើយកំណត់ការផ្សព្វផ្សាយជា “បានទុកក្នុងបណ្ណសារ”។`)}</p>
      : <><p className="mb-4 text-sm leading-6 text-(--text-secondary)">{t('Permanently removes this plan from the dashboard and the public Plans page. This can’t be undone. The audit log keeps a copy.', 'លុបគម្រោងនេះជាអចិន្ត្រៃយ៍ពីផ្ទាំងគ្រប់គ្រង និងទំព័រគម្រោងសាធារណៈ។ មិនអាចត្រឡប់វិញបានទេ។ កំណត់ត្រាសវនកម្មរក្សាច្បាប់ចម្លងមួយ។')}</p>
        <PlatformForm action={deletePlan.bind(null, id)} fields={[{ name: 'reason', label: { en: 'Reason for deleting', km: 'មូលហេតុនៃការលុប' }, required: true }]} label={t('Delete plan permanently', 'លុបគម្រោងជាអចិន្ត្រៃយ៍')} tone="danger" confirmMessage={t(`Delete the plan "${name}" permanently? This can’t be undone.`, `លុបគម្រោង "${name}" ជាអចិន្ត្រៃយ៍? មិនអាចត្រឡប់វិញបានទេ។`)} /></>}
  </div></details>
}
function Empty({ t }: { t: Translate }) { return <p className={`${panel} text-sm text-(--text-secondary)`}>{t('No records yet. New records will appear here.', 'មិនទាន់មានកំណត់ត្រាទេ។ កំណត់ត្រាថ្មីនឹងបង្ហាញនៅទីនេះ។')}</p> }
