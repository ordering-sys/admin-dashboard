'use client'

import { Fragment, useState } from 'react'
import { CalendarClock, ChevronDown, ChevronLeft, ChevronRight, Download, GitCommitVertical, Table2, FilePlus2, History, Pencil, ScrollText, Search, Trash2, Users } from 'lucide-react'
import { Select } from '@/components/Select'
import { downloadText, toCsv } from '@/lib/csv'
import { useI18n } from '@/components/LanguageProvider'
import { Avatar, Badge, Chips, EmptyState, Metric, PageHeading, SearchBox, card, ghostButton, type Tone } from '@/components/platform/PlatformUi'

export type AuditChange = { field: string; before: string; after: string }
export type AuditRow = {
  id: string; entity: string; action: string; actor: string; record: string; reason: string
  time: string; day: string; target: string; changes: AuditChange[]; raw: string
}

const ENTITY_LABELS: Record<string, { en: string; km: string }> = {
  clients: { en: 'Restaurants', km: 'ភោជនីយដ្ឋាន' }, plans: { en: 'Plans', km: 'គម្រោង' },
  subscriptions: { en: 'Subscriptions', km: 'ការជាវ' }, support: { en: 'Support', km: 'ជំនួយ' },
  settings: { en: 'Settings', km: 'ការកំណត់' }, rate_limits: { en: 'Rate limits', km: 'ដែនកំណត់សំណើ' },
  restaurant_extras: { en: 'Extra allowance', km: 'ចំនួនអនុញ្ញាតបន្ថែម' }, notices: { en: 'Notices', km: 'សេចក្តីជូនដំណឹង' },
}
const ACTION_LABELS: Record<string, { en: string; km: string }> = {
  create: { en: 'Created', km: 'បានបង្កើត' }, insert: { en: 'Created', km: 'បានបង្កើត' },
  update: { en: 'Updated', km: 'បានកែ' }, delete: { en: 'Deleted', km: 'បានលុប' },
  created: { en: 'Created', km: 'បានបង្កើត' }, updated: { en: 'Updated', km: 'បានកែ' }, deleted: { en: 'Deleted', km: 'បានលុប' },
}
/** Plain names for stored column names. */
const FIELD_LABELS: Record<string, { en: string; km: string }> = {
  plan_id: { en: 'Plan', km: 'គម្រោង' }, restaurant_id: { en: 'Restaurant', km: 'ភោជនីយដ្ឋាន' }, status: { en: 'Status', km: 'ស្ថានភាព' },
  period_end: { en: 'Period end', km: 'ថ្ងៃបញ្ចប់' }, billing_reference: { en: 'Payment reference', km: 'លេខយោងការទូទាត់' },
  price: { en: 'Price', km: 'តម្លៃ' }, monthly_price: { en: 'Monthly price', km: 'តម្លៃប្រចាំខែ' }, features: { en: 'Features', km: 'មុខងារ' },
  perks: { en: 'Plan permissions', km: 'សិទ្ធិគម្រោង' }, accent: { en: 'Card colour', km: 'ពណ៌កាត' }, card_style: { en: 'Card style', km: 'រចនាប័ទ្មកាត' },
  billing_interval: { en: 'Payment frequency', km: 'ភាពញឹកញាប់នៃការទូទាត់' }, offering_type: { en: 'Offer type', km: 'ប្រភេទការផ្តល់ជូន' },
  staff_limit: { en: 'Staff allowance', km: 'ចំនួនបុគ្គលិក' }, table_limit: { en: 'Table allowance', km: 'ចំនួនតុ' }, name: { en: 'Name', km: 'ឈ្មោះ' },
  contact_email: { en: 'Contact email', km: 'អ៊ីមែលទំនាក់ទំនង' }, operations_enabled: { en: 'Workspace enabled', km: 'កន្លែងធ្វើការបានបើក' },
  subject: { en: 'Subject', km: 'ប្រធានបទ' }, priority: { en: 'Priority', km: 'អាទិភាព' }, notes: { en: 'Details', km: 'ព័ត៌មានលម្អិត' },
  limit: { en: 'Limit', km: 'ដែនកំណត់' },
  extra_tables: { en: 'Extra tables', km: 'តុបន្ថែម' }, extra_staff: { en: 'Extra staff places', km: 'កន្លែងបុគ្គលិកបន្ថែម' },
  expires_on: { en: 'Last day', km: 'ថ្ងៃចុងក្រោយ' }, reason: { en: 'Reason', km: 'មូលហេតុ' },
  title_km: { en: 'Headline (Khmer)', km: 'ចំណងជើង (ខ្មែរ)' }, body_en: { en: 'Details (English)', km: 'ព័ត៌មានលម្អិត (អង់គ្លេស)' }, body_km: { en: 'Details (Khmer)', km: 'ព័ត៌មានលម្អិត (ខ្មែរ)' },
  tone: { en: 'Importance', km: 'កម្រិតសំខាន់' }, audience: { en: 'Who sees it', km: 'អ្នកដែលឃើញវា' }, shops: { en: 'Shops', km: 'ហាង' },
  starts_at: { en: 'Shows from', km: 'បង្ហាញចាប់ពី' }, ends_at: { en: 'Until', km: 'រហូតដល់' },
  support_email: { en: 'Support email', km: 'អ៊ីមែលជំនួយ' }, trial_days: { en: 'Trial days', km: 'ថ្ងៃសាកល្បង' }, onboarding: { en: 'Onboarding', km: 'ការចុះឈ្មោះ' },
}
function useFieldLabel() {
  const { t } = useI18n()
  return (field: string) => FIELD_LABELS[field] ? t(FIELD_LABELS[field]) : field.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())
}
const actionStyle = (action: string): { tone: Tone; icon: typeof Pencil } =>
  action.startsWith('delete') ? { tone: 'danger', icon: Trash2 } : action.startsWith('creat') || action === 'insert' ? { tone: 'ok', icon: FilePlus2 } : { tone: 'info', icon: Pencil }

type View = 'timeline' | 'table'
type ActionKind = 'all' | 'created' | 'updated' | 'deleted'
/** created / updated / deleted, whatever spelling the entry used. */
const actionKind = (action: string): Exclude<ActionKind, 'all'> =>
  action.startsWith('delete') ? 'deleted' : action.startsWith('creat') || action === 'insert' ? 'created' : 'updated'
const dateField = 'min-h-11 w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) px-3 text-sm transition focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow)'
const PAGE_SIZES = [10, 25, 50, 0] as const // 0 = show all

export function PlatformAudit({ rows, today, weekStart, limit }: { rows: AuditRow[]; today: string; weekStart: string; limit: number }) {
  const { t } = useI18n()
  const fieldLabel = useFieldLabel()
  const [search, setSearch] = useState('')
  const [entity, setEntity] = useState('all')
  const [actor, setActor] = useState('all')
  const [kind, setKind] = useState<ActionKind>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [view, setView] = useState<View>('timeline')
  const [pageSize, setPageSize] = useState<number>(10)
  const [page, setPage] = useState(1)
  const label = (map: Record<string, { en: string; km: string }>, key: string) => map[key] ? t(map[key]) : key.replaceAll('_', ' ')
  const entities = [...new Set(rows.map(row => row.entity))].sort()
  const query = search.trim().toLowerCase()
  const actors = [...new Set(rows.map(row => row.actor).filter(Boolean))].sort()
  // A "to" date before "from" is read as the same range the other way round.
  const [rangeFrom, rangeTo] = from && to && from > to ? [to, from] : [from, to]
  const filtered = entity !== 'all' || actor !== 'all' || kind !== 'all' || !!from || !!to || !!search.trim()
  const visible = rows.filter(row => (entity === 'all' || row.entity === entity)
    && (actor === 'all' || row.actor === actor)
    && (kind === 'all' || actionKind(row.action) === kind)
    && (!rangeFrom || row.day >= rangeFrom) && (!rangeTo || row.day <= rangeTo)
    && `${row.actor} ${row.target} ${row.record} ${row.reason} ${row.action} ${row.changes.map(c => `${c.field} ${c.before} ${c.after}`).join(' ')}`.toLowerCase().includes(query))
  const pages = pageSize ? Math.max(1, Math.ceil(visible.length / pageSize)) : 1
  const current = Math.min(page, pages)
  const start = pageSize ? (current - 1) * pageSize : 0
  const shown = pageSize ? visible.slice(start, start + pageSize) : visible
  // Group consecutive events by Phnom Penh day; rows arrive newest first.
  const groups: { day: string; rows: AuditRow[] }[] = []
  for (const row of shown) {
    const last = groups.at(-1)
    if (last && last.day === row.day) last.rows.push(row); else groups.push({ day: row.day, rows: [row] })
  }
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  const dayLabel = (day: string) => day === today ? t('Today', 'ថ្ងៃនេះ') : day === yesterday ? t('Yesterday', 'ម្សិលមិញ') : day || t('Unknown date', 'មិនស្គាល់កាលបរិច្ឆេទ')
  const reset = (fn: () => void) => { fn(); setPage(1) }
  const clearAll = () => reset(() => { setSearch(''); setEntity('all'); setActor('all'); setKind('all'); setFrom(''); setTo('') })
  const exportCsv = () => {
    const header = [t('When (Phnom Penh)', 'ពេលណា (ភ្នំពេញ)'), t('Person', 'អ្នកធ្វើ'), t('Area', 'ផ្នែក'), t('What', 'អ្វី'), t('Action', 'សកម្មភាព'), t('Reason', 'មូលហេតុ'), t('Changes', 'ការផ្លាស់ប្តូរ'), t('Record ID', 'លេខសម្គាល់កំណត់ត្រា')]
    const lines = visible.map(row => [row.time, row.actor, label(ENTITY_LABELS, row.entity), row.target, label(ACTION_LABELS, row.action), row.reason,
      row.changes.map(change => `${fieldLabel(change.field)}: ${change.before ? `${change.before} → ` : ''}${change.after || '—'}`).join('\n'), row.record])
    const range = rangeFrom || rangeTo ? `${rangeFrom || 'start'}-to-${rangeTo || today}` : today
    downloadText(`audit-log-${range}.csv`, toCsv(header, lines))
  }
  const goTo = (next: number) => { setPage(next); document.getElementById('audit-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const tabs = [
    { id: 'timeline' as const, text: t('Timeline', 'បន្ទាត់ពេលវេលា'), Icon: GitCommitVertical },
    { id: 'table' as const, text: t('Table', 'តារាង'), Icon: Table2 },
  ]

  return <div className="grid gap-6">
    <PageHeading icon={ScrollText} title={t('Audit logs', 'កំណត់ត្រាសវនកម្ម')}
      description={t(`Every platform change, with who made it and what changed. Latest ${limit.toLocaleString('en-US')} events; times in Phnom Penh. Sensitive values are hidden.`, `រាល់ការផ្លាស់ប្តូរប្រព័ន្ធ ជាមួយអ្នកធ្វើ និងអ្វីដែលបានផ្លាស់ប្តូរ។ ព្រឹត្តិការណ៍ចុងក្រោយ ${limit.toLocaleString('en-US')}; ម៉ោងភ្នំពេញ។ តម្លៃរសើបត្រូវបានលាក់។`)}
      action={rows.length > 0 ? <button type="button" className={ghostButton} onClick={exportCsv} disabled={!visible.length}>
        <Download size={15} aria-hidden />{filtered ? t(`Export ${visible.length} (CSV)`, `នាំចេញ ${visible.length} (CSV)`) : t('Export all (CSV)', 'នាំចេញទាំងអស់ (CSV)')}
      </button> : undefined} />

    <section aria-label={t('Activity summary', 'សេចក្តីសង្ខេបសកម្មភាព')} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      <Metric icon={CalendarClock} label={t('Events today', 'ព្រឹត្តិការណ៍ថ្ងៃនេះ')} value={rows.filter(row => row.day === today).length} />
      <Metric icon={History} tone="info" label={t('Last 7 days', '7 ថ្ងៃចុងក្រោយ')} value={rows.filter(row => row.day >= weekStart).length} />
      <Metric icon={Users} tone="ok" label={t('People making changes', 'អ្នកធ្វើការផ្លាស់ប្តូរ')} value={new Set(rows.map(row => row.actor)).size} />
    </section>

    <section id="audit-list" className={`${card} min-w-0 scroll-mt-24`} aria-label={t('Audit events', 'ព្រឹត្តិការណ៍សវនកម្ម')}>
      <div role="tablist" aria-label={t('View', 'ទិដ្ឋភាព')} className="flex gap-6 border-b border-(--bg-border) px-4 sm:px-6">
        {tabs.map(({ id, text, Icon }) => <button key={id} id={`audit-tab-${id}`} type="button" role="tab" aria-selected={view === id} aria-controls="audit-panel" onClick={() => setView(id)}
          className={`-mb-px inline-flex min-h-12 items-center gap-2 border-b-2 text-sm font-semibold transition ${view === id ? 'border-(--primary) text-(--primary)' : 'border-transparent text-(--text-secondary) hover:text-(--text-primary)'}`}>
          <Icon size={16} aria-hidden />{text}
        </button>)}
      </div>

      <div className="grid gap-3 border-b border-(--bg-border) p-4 sm:p-5">
        <SearchBox value={search} onChange={value => reset(() => setSearch(value))} label={t('Search audit logs', 'ស្វែងរកកំណត់ត្រាសវនកម្ម')} placeholder={t('Search person, name, reason, or value', 'ស្វែងរកអ្នកធ្វើ ឈ្មោះ មូលហេតុ ឬតម្លៃ')} />
        <Chips label={t('Filter by area', 'តម្រងតាមផ្នែក')} value={entity} onChange={value => reset(() => setEntity(value))}
          items={[{ id: 'all', label: t('All', 'ទាំងអស់'), count: rows.length }, ...entities.map(item => ({ id: item, label: label(ENTITY_LABELS, item), count: rows.filter(row => row.entity === item).length }))]} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1.5 text-xs font-semibold">{t('Person', 'អ្នកធ្វើ')}
            <Select label={t('Person', 'អ្នកធ្វើ')} value={actor} onChange={value => reset(() => setActor(value))}
              options={[{ value: 'all', label: t('Everyone', 'គ្រប់គ្នា') }, ...actors.map(item => ({ value: item, label: item }))]} />
          </div>
          <div className="grid gap-1.5 text-xs font-semibold">{t('Action', 'សកម្មភាព')}
            <Select label={t('Action', 'សកម្មភាព')} value={kind} onChange={value => reset(() => setKind(value))}
              options={[{ value: 'all' as const, label: t('All actions', 'សកម្មភាពទាំងអស់') }, { value: 'created' as const, label: t('Created', 'បានបង្កើត') }, { value: 'updated' as const, label: t('Updated', 'បានកែ') }, { value: 'deleted' as const, label: t('Deleted', 'បានលុប') }]} />
          </div>
          <label className="grid gap-1.5 text-xs font-semibold">{t('From', 'ពី')}
            <input type="date" value={from} max={today} onChange={event => reset(() => setFrom(event.target.value))} className={dateField} />
          </label>
          <label className="grid gap-1.5 text-xs font-semibold">{t('To', 'ដល់')}
            <input type="date" value={to} max={today} onChange={event => reset(() => setTo(event.target.value))} className={dateField} />
          </label>
        </div>
        {filtered && <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-(--text-secondary)">
          <span role="status">{t(`${visible.length} of ${rows.length} events match`, `ព្រឹត្តិការណ៍ ${visible.length} ក្នុងចំណោម ${rows.length} ត្រូវគ្នា`)}</span>
          <button type="button" onClick={clearAll} className="min-h-9 rounded-lg px-2 font-semibold text-(--primary) hover:bg-(--primary-glow)">{t('Clear filters', 'សម្អាតតម្រង')}</button>
        </div>}
      </div>

      <div id="audit-panel" role="tabpanel" aria-labelledby={`audit-tab-${view}`}>
        {!visible.length
          ? <div className="p-4 sm:p-5">{rows.length
            ? <EmptyState icon={Search} title={t('No matches found', 'រកមិនឃើញលទ្ធផល')} text={t('Try another search or clear the filter.', 'សូមសាកល្បងការស្វែងរកផ្សេង ឬសម្អាតតម្រង។')} action={<button type="button" className={ghostButton} onClick={clearAll}>{t('Clear filters', 'សម្អាតតម្រង')}</button>} />
            : <EmptyState icon={ScrollText} title={t('No events yet', 'មិនទាន់មានព្រឹត្តិការណ៍')} text={t('Platform changes will appear here as they happen.', 'ការផ្លាស់ប្តូរប្រព័ន្ធនឹងបង្ហាញនៅទីនេះពេលវាកើតឡើង។')} />}</div>
          : view === 'timeline'
            ? <div className="p-4 sm:p-6">
              {groups.map((group, index) => <section key={`${group.day}-${index}`} aria-label={dayLabel(group.day)} className="mb-6 last:mb-0">
                <h2 className="mb-3 inline-flex rounded-full border border-(--bg-border) bg-(--bg-card) px-3 py-1 text-xs font-semibold text-(--text-secondary)">{dayLabel(group.day)} · {group.rows.length}</h2>
                <ol className="relative grid gap-3 border-l-2 border-(--bg-border) pl-5 sm:ml-5 sm:pl-7">
                  {group.rows.map(row => <AuditEvent key={row.id} row={row} entityLabel={label(ENTITY_LABELS, row.entity)} actionLabel={label(ACTION_LABELS, row.action)} />)}
                </ol>
              </section>)}
            </div>
            : <AuditTable rows={shown} dayLabel={dayLabel} entityLabel={key => label(ENTITY_LABELS, key)} actionLabel={key => label(ACTION_LABELS, key)} />}
      </div>

      {visible.length > 0 && <footer className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-(--bg-border) bg-(--bg-surface) px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-(--text-secondary)">
          <span role="status">{t(`${start + 1}–${start + shown.length} of ${visible.length}`, `${start + 1}–${start + shown.length} ក្នុងចំណោម ${visible.length}`)}</span>
          <div className="inline-flex items-center gap-2" role="group" aria-label={t('Rows per page', 'ជួរក្នុងមួយទំព័រ')}>
            <span aria-hidden>{t('Rows per page', 'ជួរក្នុងមួយទំព័រ')}</span>
            <span className="inline-flex rounded-lg border border-(--bg-border) bg-(--bg-card) p-0.5">
              {PAGE_SIZES.map(size => <button key={size} type="button" aria-pressed={pageSize === size} onClick={() => reset(() => setPageSize(size))}
                className={`min-h-8 min-w-9 rounded-md px-2.5 text-xs font-semibold transition ${pageSize === size ? 'bg-(--primary) text-(--text-invert)' : 'text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary)'}`}>{size ? size : t('All', 'ទាំងអស់')}</button>)}
            </span>
          </div>
        </div>
        {pages > 1 && <Pagination page={current} pages={pages} onChange={goTo} />}
      </footer>}
    </section>
  </div>
}

/** Page numbers with ellipses: 1 … 4 5 6 … 20. */
function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const { t } = useI18n()
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b)
  const btn = 'grid min-h-9 min-w-9 place-items-center rounded-lg px-2 text-xs font-semibold transition disabled:opacity-40'
  return <nav aria-label={t('Pagination', 'ការបែងចែកទំព័រ')} className="flex items-center gap-1">
    <button type="button" className={`${btn} hover:bg-(--bg-hover)`} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label={t('Previous page', 'ទំព័រមុន')}><ChevronLeft size={16} aria-hidden /></button>
    {numbers.map((n, i) => <span key={n} className="flex items-center gap-1">
      {i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden className="px-1 text-xs text-(--text-secondary)">…</span>}
      <button type="button" onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined} aria-label={t(`Page ${n}`, `ទំព័រ ${n}`)}
        className={`${btn} ${n === page ? 'bg-(--primary) text-(--text-invert)' : 'hover:bg-(--bg-hover)'}`}>{n}</button>
    </span>)}
    <button type="button" className={`${btn} hover:bg-(--bg-hover)`} disabled={page === pages} onClick={() => onChange(page + 1)} aria-label={t('Next page', 'ទំព័របន្ទាប់')}><ChevronRight size={16} aria-hidden /></button>
  </nav>
}

function AuditTable({ rows, dayLabel, entityLabel, actionLabel }: { rows: AuditRow[]; dayLabel: (day: string) => string; entityLabel: (key: string) => string; actionLabel: (key: string) => string }) {
  const { t } = useI18n()
  const fieldLabel = useFieldLabel()
  const [openId, setOpenId] = useState<string | null>(null)
  const th = 'px-4 py-3 text-left text-xs font-semibold text-(--text-secondary)'
  return <div className="overflow-x-auto">
    <table className="w-full min-w-190 text-sm">
      <thead className="bg-(--bg-surface)"><tr className="border-b border-(--bg-border)">
        <th scope="col" className={th}>{t('When', 'ពេលណា')}</th>
        <th scope="col" className={th}>{t('Person', 'អ្នកធ្វើ')}</th>
        <th scope="col" className={th}>{t('What', 'អ្វី')}</th>
        <th scope="col" className={th}>{t('Action', 'សកម្មភាព')}</th>
        <th scope="col" className={th}>{t('Changes', 'ការផ្លាស់ប្តូរ')}</th>
        <th scope="col" className={th}><span className="sr-only">{t('Details', 'ព័ត៌មានលម្អិត')}</span></th>
      </tr></thead>
      <tbody>
        {rows.map(row => {
          const { tone } = actionStyle(row.action)
          const open = openId === row.id
          return <Fragment key={row.id}>
            <tr className={`border-b border-(--bg-border) align-top transition hover:bg-(--bg-hover) ${open ? 'bg-(--bg-hover)' : ''}`}>
              <td className="whitespace-nowrap px-4 py-3"><span className="block text-xs font-semibold">{dayLabel(row.day)}</span><span className="text-xs tabular-nums text-(--text-secondary)">{row.time.split(' · ').at(-1)}</span></td>
              <td className="max-w-56 px-4 py-3"><span className="block truncate font-medium" title={row.actor}>{row.actor || t('Unknown', 'មិនស្គាល់')}</span></td>
              <td className="max-w-56 px-4 py-3"><span className="block truncate font-medium" title={row.target}>{row.target || `#${row.record.slice(0, 8)}`}</span><span className="text-xs text-(--text-secondary)">{entityLabel(row.entity)}</span></td>
              <td className="px-4 py-3"><Badge tone={tone}>{actionLabel(row.action)}</Badge></td>
              <td className="max-w-72 px-4 py-3 text-xs text-(--text-secondary)">
                {row.changes.length ? <span className="grid gap-1">{row.changes.slice(0, 2).map(c => <span key={c.field} className="block truncate"><span className="font-semibold text-(--text-primary)">{fieldLabel(c.field)}:</span> {c.before && <span className="line-through">{c.before}</span>}{c.before && ' → '}<span className="text-(--fresh)">{c.after || '—'}</span></span>)}{row.changes.length > 2 && <span>{t(`+${row.changes.length - 2} more`, `+${row.changes.length - 2} ទៀត`)}</span>}</span> : '—'}
                {row.reason && <span className="mt-1 block truncate italic" title={row.reason}>“{row.reason}”</span>}
              </td>
              <td className="px-4 py-3 text-right">
                <button type="button" onClick={() => setOpenId(open ? null : row.id)} aria-expanded={open} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-(--primary) hover:bg-(--primary-glow)">
                  {open ? t('Hide', 'លាក់') : t('View', 'មើល')}<ChevronDown size={14} aria-hidden className={`transition ${open ? 'rotate-180' : ''}`} />
                </button>
              </td>
            </tr>
            {open && <tr className="border-b border-(--bg-border) bg-(--bg-surface)"><td colSpan={6} className="px-4 py-4">
              {row.changes.length > 0 && <dl className="grid gap-2 text-xs sm:grid-cols-2">
                {row.changes.map(change => <div key={change.field} className="rounded-lg bg-(--bg-card) px-3 py-2">
                  <dt className="font-semibold">{fieldLabel(change.field)}</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-1.5 break-all">
                    {change.before && <><span className="rounded bg-(--danger)/10 px-1.5 py-0.5 text-(--danger) line-through decoration-1">{change.before}</span><span aria-hidden>→</span></>}
                    <span className="sr-only">{t(' changed to ', ' ប្តូរទៅ ')}</span>
                    <span className="rounded bg-(--fresh-glow) px-1.5 py-0.5 text-(--fresh)">{change.after || '—'}</span>
                  </dd>
                </div>)}
              </dl>}
              <details className="mt-3"><summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-semibold text-(--primary)">{t('View full record', 'មើលកំណត់ត្រាពេញ')}</summary><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-(--bg-card) p-3 text-[11px] leading-5">{row.raw}</pre></details>
            </td></tr>}
          </Fragment>
        })}
      </tbody>
    </table>
  </div>
}

function AuditEvent({ row, entityLabel, actionLabel }: { row: AuditRow; entityLabel: string; actionLabel: string }) {
  const { t } = useI18n()
  const fieldLabel = useFieldLabel()
  const [open, setOpen] = useState(false)
  const { tone, icon: Icon } = actionStyle(row.action)
  const timeOnly = row.time.split(' · ').at(-1) ?? row.time
  return <li className="relative">
    <span aria-hidden className={`absolute -left-8.25 top-4 grid size-6 place-items-center rounded-full border-2 border-(--bg-card) sm:-left-10.25 ${tone === 'danger' ? 'bg-(--danger)' : tone === 'ok' ? 'bg-(--fresh)' : 'bg-(--info)'} text-(--text-invert)`}><Icon size={11} /></span>
    <article className="rounded-xl border border-(--bg-border) bg-(--bg-surface) p-4 transition hover:border-(--primary)/40">
      <div className="flex flex-wrap items-start gap-3">
        <Avatar name={row.actor || '?'} tone="muted" />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-6"><span className="text-(--text-secondary)">{entityLabel} ·</span> <span className="font-semibold">{row.target || `#${row.record.slice(0, 8)}`}</span></p>
          <p className="text-xs text-(--text-secondary)"><span className="break-all font-medium text-(--text-primary)">{row.actor || t('Unknown', 'មិនស្គាល់')}</span> {actionLabel.toLowerCase()}{row.changes.length > 0 && t(` ${row.changes.length} field${row.changes.length === 1 ? '' : 's'}`, ` ${row.changes.length} វាល`)}</p>
          <p className="mt-0.5 text-xs text-(--text-secondary)"><time title={row.time} className="tabular-nums">{timeOnly}</time></p>
        </div>
        <Badge tone={tone}>{actionLabel}</Badge>
      </div>
      {row.reason && <p className="mt-3 rounded-lg border-l-2 border-(--primary) bg-(--bg-card) px-3 py-2 text-sm"><span className="text-(--text-secondary)">{t('Reason', 'មូលហេតុ')}:</span> {row.reason}</p>}
      {row.changes.length > 0 && <dl className="mt-3 grid gap-2 text-xs">
        {row.changes.slice(0, open ? undefined : 4).map(change => <div key={change.field} className="grid gap-1 rounded-lg bg-(--bg-card) px-3 py-2 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-3">
          <dt className="font-semibold">{fieldLabel(change.field)}</dt>
          <dd className="flex min-w-0 flex-wrap items-center gap-1.5 break-all">
            {change.before && <span className="rounded bg-(--danger)/10 px-1.5 py-0.5 text-(--danger) line-through decoration-1">{change.before}</span>}
            {change.before && <span aria-hidden className="text-(--text-secondary)">→</span>}
            <span className="sr-only">{t(' changed to ', ' ប្តូរទៅ ')}</span>
            <span className="rounded bg-(--fresh-glow) px-1.5 py-0.5 text-(--fresh)">{change.after || '—'}</span>
          </dd>
        </div>)}
      </dl>}
      <div className="mt-2 flex flex-wrap gap-x-4">
        {row.changes.length > 4 && <button type="button" onClick={() => setOpen(value => !value)} className="min-h-9 text-xs font-semibold text-(--primary)">{open ? t('Show fewer fields', 'បង្ហាញវាលតិច') : t(`Show ${row.changes.length - 4} more fields`, `បង្ហាញ ${row.changes.length - 4} វាលទៀត`)}</button>}
        <details className="w-full"><summary className="inline-flex min-h-9 cursor-pointer items-center text-xs font-semibold text-(--primary)">{t('View full record', 'មើលកំណត់ត្រាពេញ')}</summary><pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-(--bg-card) p-3 text-[11px] leading-5">{row.raw}</pre></details>
      </div>
    </article>
  </li>
}
