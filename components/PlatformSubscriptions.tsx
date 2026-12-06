'use client'

import { useActionState, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CalendarClock, CheckCircle2, Clock3, CreditCard, Pencil, Plus, ReceiptText, RefreshCw, Search, X } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { renewSubscription, savePlatformRecord } from '@/app/platform/actions'
import { optionLabel, type FormField } from '@/lib/platform-schema'
import { useI18n } from '@/components/LanguageProvider'
import { useConfirm, Avatar, Badge, Chips, EmptyState, Metric, PageHeading, SearchBox, card, ghostButton, primaryButton, toneBar, type Tone } from '@/components/platform/PlatformUi'

export type SubscriptionRow = {
  id: string; restaurant_id: string; plan_id: string; status: string
  period_end: string; billing_reference: string; restaurant: string; plan: string; price: number | null
}
type Lookups = Record<string, { id: string; name: string }[]>
type Filter = 'all' | 'active' | 'trial' | 'soon' | 'attention' | 'cancelled'
type Item = ReturnType<typeof enrich>

const SOON_DAYS = 7

/** Whole days from today to a YYYY-MM-DD date (negative when it has passed). */
function daysUntil(today: string, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const toUtc = (value: string) => { const [y, m, d] = value.split('-').map(Number); return Date.UTC(y, m - 1, d) }
  return Math.round((toUtc(date) - toUtc(today)) / 86_400_000)
}

function enrich(row: SubscriptionRow, today: string) {
  const days = daysUntil(today, row.period_end.slice(0, 10))
  const usable = row.status === 'active' || row.status === 'trial'
  const expired = usable && days !== null && days < 0
  const soon = usable && days !== null && days >= 0 && days <= SOON_DAYS
  const attention = expired || row.status === 'past_due'
  const tone: Tone = attention ? 'danger' : row.status === 'cancelled' ? 'muted' : soon ? 'warn' : row.status === 'active' ? 'ok' : 'primary'
  return { row, days, expired, soon, attention, tone }
}

export function PlatformSubscriptions({ rows, fields, lookups, today, guide }: {
  rows: SubscriptionRow[]; fields: FormField[]; lookups: Lookups; today: string; guide: ReactNode
}) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [showCreate, setShowCreate] = useState(false)
  const items = rows.map(row => enrich(row, today))
    // Most urgent first: needs attention, then soonest period end.
    .sort((a, b) => Number(b.attention) - Number(a.attention) || (a.days ?? 1e9) - (b.days ?? 1e9))
  const tests: Record<Filter, (item: Item) => boolean> = {
    all: () => true,
    active: i => i.row.status === 'active' && !i.expired,
    trial: i => i.row.status === 'trial' && !i.expired,
    soon: i => i.soon,
    attention: i => i.attention,
    cancelled: i => i.row.status === 'cancelled',
  }
  const count = (id: Filter) => items.filter(tests[id]).length
  const monthly = items.filter(i => i.row.status === 'active' && !i.expired).reduce((sum, i) => sum + (i.row.price ?? 0), 0)
  const query = search.trim().toLowerCase()
  const visible = items.filter(item => tests[filter](item) && `${item.row.restaurant} ${item.row.plan} ${item.row.billing_reference}`.toLowerCase().includes(query))
  const toggle = (id: Filter) => setFilter(filter === id ? 'all' : id)
  const createForm = <PlatformForm key="subscriptions-create" action={savePlatformRecord.bind(null, 'subscriptions', null)} fields={fields} lookups={lookups} label={t('Create subscription', 'បង្កើតការជាវ')} />

  return <div className="grid gap-6">
    <PageHeading icon={CreditCard} title={t('Subscriptions & billing', 'ការជាវ និងវិក្កយបត្រ')}
      description={t('Track each restaurant’s plan and when it ends. Recording a subscription or renewal does not charge a payment method.', 'តាមដានគម្រោង និងថ្ងៃបញ្ចប់របស់ភោជនីយដ្ឋាននីមួយៗ។ ការកត់ត្រាការជាវ ឬការបន្តមិនកាត់ប្រាក់ពីវិធីទូទាត់ទេ។')}
      action={<button type="button" onClick={() => setShowCreate(open => !open)} aria-expanded={showCreate} className={`${primaryButton} xl:hidden`}>{showCreate ? <X size={17} aria-hidden /> : <Plus size={17} aria-hidden />}{showCreate ? t('Close', 'បិទ') : t('Add subscription', 'បន្ថែមការជាវ')}</button>} />

    <section aria-label={t('Subscription summary', 'សេចក្តីសង្ខេបការជាវ')} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Metric icon={CheckCircle2} tone="ok" label={t('Active', 'សកម្ម')} value={count('active')} hint={t(`$${monthly.toFixed(2)} / month`, `$${monthly.toFixed(2)} / ខែ`)} pressed={filter === 'active'} onClick={() => toggle('active')} />
      <Metric icon={Clock3} tone="info" label={t('On trial', 'កំពុងសាកល្បង')} value={count('trial')} hint={t('Convert before they end', 'បំប្លែងមុនពេលបញ្ចប់')} pressed={filter === 'trial'} onClick={() => toggle('trial')} />
      <Metric icon={CalendarClock} tone="warn" label={t('Ending soon', 'ជិតបញ្ចប់')} value={count('soon')} hint={t(`Within ${SOON_DAYS} days`, `ក្នុងរយៈពេល ${SOON_DAYS} ថ្ងៃ`)} pressed={filter === 'soon'} onClick={() => toggle('soon')} />
      <Metric icon={AlertTriangle} tone="danger" label={t('Needs attention', 'ត្រូវការយកចិត្តទុកដាក់')} value={count('attention')} hint={t('Expired or past due', 'ផុតកំណត់ ឬហួសកំណត់')} pressed={filter === 'attention'} onClick={() => toggle('attention')} />
    </section>

    {showCreate && <section className={`${card} p-5 xl:hidden`} aria-label={t('Add subscription', 'បន្ថែមការជាវ')}>{createForm}</section>}

    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className={`${card} min-w-0`} aria-label={t('Subscriptions', 'ការជាវ')}>
        <div className="grid gap-3 border-b border-(--bg-border) p-4 sm:p-5">
          <SearchBox value={search} onChange={setSearch} label={t('Search subscriptions', 'ស្វែងរកការជាវ')} placeholder={t('Search restaurant, plan, or reference', 'ស្វែងរកភោជនីយដ្ឋាន គម្រោង ឬលេខយោង')} />
          <Chips label={t('Filter by status', 'តម្រងតាមស្ថានភាព')} value={filter} onChange={setFilter} items={[
            { id: 'all', label: t('All', 'ទាំងអស់'), count: rows.length },
            { id: 'active', label: t('Active', 'សកម្ម'), count: count('active') },
            { id: 'trial', label: t('Trial', 'សាកល្បង'), count: count('trial') },
            { id: 'soon', label: t('Ending soon', 'ជិតបញ្ចប់'), count: count('soon') },
            { id: 'attention', label: t('Needs attention', 'ត្រូវការយកចិត្តទុកដាក់'), count: count('attention') },
            { id: 'cancelled', label: t('Cancelled', 'បានបោះបង់'), count: count('cancelled') },
          ]} />
        </div>

        {!visible.length
          ? <div className="p-4 sm:p-5">{rows.length
            ? <EmptyState icon={Search} title={t('No matches found', 'រកមិនឃើញលទ្ធផល')} text={t('Try another search or clear the filter.', 'សូមសាកល្បងការស្វែងរកផ្សេង ឬសម្អាតតម្រង។')} action={<button type="button" className={ghostButton} onClick={() => { setSearch(''); setFilter('all') }}>{t('Clear filters', 'សម្អាតតម្រង')}</button>} />
            : <EmptyState icon={ReceiptText} title={t('No subscriptions yet', 'មិនទាន់មានការជាវទេ')} text={t('Assign a monthly plan to a restaurant to start tracking its billing period.', 'កំណត់គម្រោងប្រចាំខែឱ្យភោជនីយដ្ឋាន ដើម្បីចាប់ផ្តើមតាមដានរយៈពេលវិក្កយបត្រ។')} />}</div>
          : <ul className="divide-y divide-(--bg-border)">{visible.map(item => <SubscriptionCard key={item.row.id} item={item} fields={fields} lookups={lookups} />)}</ul>}

        <footer className="flex flex-wrap justify-between gap-2 rounded-b-2xl border-t border-(--bg-border) bg-(--bg-surface) px-5 py-3 text-xs text-(--text-secondary)">
          <span role="status">{t(`${visible.length} of ${rows.length} subscriptions`, `${visible.length} ក្នុងចំណោម ${rows.length} ការជាវ`)}</span>
          <span>{t('Sorted by urgency', 'តម្រៀបតាមភាពបន្ទាន់')}</span>
        </footer>
      </section>

      <aside className="hidden gap-6 xl:sticky xl:top-24 xl:grid">
        <section className={`${card} p-6`} aria-labelledby="add-subscription">
          <h2 id="add-subscription" className="text-base font-semibold">{t('Add subscription', 'បន្ថែមការជាវ')}</h2>
          <p className="mb-5 mt-1 text-xs leading-5 text-(--text-secondary)">{t('Only monthly or yearly system plans can be assigned. Invoice add-on services separately.', 'អាចកំណត់បានតែគម្រោងប្រព័ន្ធប្រចាំខែ ឬប្រចាំឆ្នាំប៉ុណ្ណោះ។ សូមចេញវិក្កយបត្រសេវាបន្ថែមដាច់ដោយឡែក។')}</p>
          {createForm}
        </section>
      </aside>
    </div>

    <details className={`${card} group p-5 sm:p-6`}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">{t('How subscriptions & billing work', 'របៀបដែលការជាវ និងវិក្កយបត្រដំណើរការ')}<span aria-hidden className="text-(--text-secondary) transition group-open:rotate-45">+</span></summary>
      <div className="mt-4">{guide}</div>
    </details>
  </div>
}

function SubscriptionCard({ item, fields, lookups }: { item: Item; fields: FormField[]; lookups: Lookups }) {
  const { t } = useI18n()
  const [panel, setPanel] = useState<'renew' | 'edit' | null>(null)
  const { row, days, expired, tone } = item
  // Bar shows how much of a ~month remains; full once 30+ days are left.
  const remaining = days === null || row.status === 'cancelled' ? 0 : Math.max(0, Math.min(1, days / 30))
  const timeLeft = row.status === 'cancelled' || days === null ? t('Not running', 'មិនដំណើរការ')
    : days < 0 ? t(`${-days} days overdue`, `ហួស ${-days} ថ្ងៃ`) : days === 0 ? t('Ends today', 'បញ្ចប់ថ្ងៃនេះ') : t(`${days} days left`, `នៅសល់ ${days} ថ្ងៃ`)
  return <li className="relative p-4 transition hover:bg-(--bg-hover) sm:p-5">
    <span aria-hidden className={`absolute inset-y-4 left-0 w-1 rounded-r-full ${toneBar[tone]}`} />
    <div className="flex flex-wrap items-start gap-3">
      <Avatar name={row.restaurant} tone={tone} />
      <div className="min-w-0 flex-1">
        <h3 className="wrap-break-word font-semibold">{row.restaurant}</h3>
        <p className="mt-0.5 text-sm text-(--text-secondary)">{row.plan}{row.price !== null && <> · <span className="font-medium text-(--text-primary)">${row.price.toFixed(2)}</span>{t('/mo', '/ខែ')}</>}</p>
      </div>
      <Badge tone={tone} icon={tone === 'danger' ? AlertTriangle : row.status === 'active' ? CheckCircle2 : Clock3}>{expired ? t('Expired', 'ផុតកំណត់') : t(optionLabel(row.status))}</Badge>
    </div>

    <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end sm:pl-13">
      <div className="min-w-0">
        <div className="flex flex-wrap justify-between gap-2 text-xs">
          <span className="text-(--text-secondary)">{t('Ends', 'បញ្ចប់')} <span className="font-semibold tabular-nums text-(--text-primary)">{row.period_end.slice(0, 10) || '—'}</span></span>
          <span className={`font-semibold ${tone === 'danger' ? 'text-(--danger)' : tone === 'warn' ? 'text-(--primary)' : 'text-(--text-secondary)'}`}>{timeLeft}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--bg-elevated)" role="presentation"><div className={`h-full rounded-full ${toneBar[tone]}`} style={{ width: `${Math.round(remaining * 100)}%` }} /></div>
        {row.billing_reference && <p className="mt-2 truncate text-xs text-(--text-secondary)" title={row.billing_reference}><ReceiptText size={12} className="mr-1 inline" aria-hidden />{row.billing_reference}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {row.status !== 'cancelled' && <button type="button" className={panel === 'renew' ? primaryButton : ghostButton} aria-expanded={panel === 'renew'} onClick={() => setPanel(panel === 'renew' ? null : 'renew')}><RefreshCw size={15} aria-hidden />{t('Renew', 'បន្ត')}</button>}
        <button type="button" className={ghostButton} aria-expanded={panel === 'edit'} onClick={() => setPanel(panel === 'edit' ? null : 'edit')}><Pencil size={15} aria-hidden />{t('Edit', 'កែ')}<span className="sr-only"> {row.restaurant}</span></button>
      </div>
    </div>

    {panel && <div className="mt-4 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-4 sm:ml-13">
      {panel === 'renew' ? <RenewForm id={row.id} restaurant={row.restaurant} /> : <PlatformForm action={savePlatformRecord.bind(null, 'subscriptions', row.id)} fields={fields} values={row} lookups={lookups} />}
    </div>}
  </li>
}

function RenewForm({ id, restaurant }: { id: string; restaurant: string }) {
  const { t } = useI18n()
  const [state, submit, pending] = useActionState(renewSubscription.bind(null, id), {})
  const [ask, confirmDialog] = useConfirm()
  const confirmed = useRef(false)
  return <form action={submit} onSubmit={event => {
    if (confirmed.current) { confirmed.current = false; return }
    event.preventDefault()
    const form = event.currentTarget
    void ask({
      icon: RefreshCw,
      title: t(`Renew ${restaurant}?`, `បន្ត ${restaurant}?`),
      message: t('This records one paid billing period (a month, or a year for yearly plans) and moves the period end forward. It does not charge any payment method.', 'វាកត់ត្រាការទូទាត់មួយរយៈពេល (មួយខែ ឬមួយឆ្នាំសម្រាប់គម្រោងប្រចាំឆ្នាំ) ហើយពន្យារថ្ងៃបញ្ចប់។ វាមិនកាត់ប្រាក់ពីវិធីទូទាត់ណាមួយទេ។'),
      confirmLabel: t('Renew one period', 'បន្តមួយរយៈពេល'),
    }).then(ok => { if (ok) { confirmed.current = true; form.requestSubmit() } })
  }} className="grid gap-3">
    <p className="text-sm font-semibold">{t('Record a payment · +1 month (yearly plans +1 year)', 'កត់ត្រាការទូទាត់ · +1 ខែ (គម្រោងប្រចាំឆ្នាំ +1 ឆ្នាំ)')}</p>
    <p className="-mt-2 text-xs leading-5 text-(--text-secondary)">{t('Extends from the current end date, or from today if it has passed, and sets the status to Active.', 'ពន្យារពីថ្ងៃបញ្ចប់បច្ចុប្បន្ន ឬពីថ្ងៃនេះ ប្រសិនបើវាបានកន្លងផុត ហើយកំណត់ស្ថានភាពជា សកម្ម។')}</p>
    <label className="grid gap-1.5 text-xs font-semibold">{t('Invoice or payment reference (optional)', 'លេខយោងវិក្កយបត្រ ឬការទូទាត់ (ស្រេចចិត្ត)')}
      <input name="billing_reference" maxLength={200} disabled={pending} autoComplete="off" className="min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 py-2 text-sm font-normal" />
    </label>
    <button disabled={pending} className={`${primaryButton} min-h-11`}><RefreshCw size={15} aria-hidden className={pending ? 'animate-spin motion-reduce:animate-none' : ''} />{pending ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Renew one period', 'បន្តមួយរយៈពេល')}</button>
    {state.error && <p role="alert" className="text-sm text-(--danger)">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-(--fresh)">{state.success}</p>}
    {confirmDialog}
  </form>
}
