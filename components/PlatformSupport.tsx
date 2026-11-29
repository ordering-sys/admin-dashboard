'use client'

import { useActionState, useState } from 'react'
import { AlertTriangle, CheckCircle2, CircleDot, LifeBuoy, Loader2, Pencil, Play, Plus, RotateCcw, Search, X } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { savePlatformRecord, setSupportStatus } from '@/app/platform/actions'
import { optionLabel, type FormField } from '@/lib/platform-schema'
import { useI18n } from '@/components/LanguageProvider'
import { Avatar, Badge, Chips, EmptyState, Metric, PageHeading, SearchBox, card, ghostButton, primaryButton, toneBar, type Tone } from '@/components/platform/PlatformUi'

export type SupportRow = {
  id: string; restaurant_id: string; subject: string; priority: string; status: string
  notes: string; restaurant: string; created: string
}
type Lookups = Record<string, { id: string; name: string }[]>
type Filter = 'all' | 'open' | 'in_progress' | 'urgent' | 'resolved'

const priorityRank: Record<string, number> = { urgent: 0, high: 1, normal: 2 }
const statusRank: Record<string, number> = { open: 0, in_progress: 1, resolved: 2 }
const priorityTone = (row: SupportRow): Tone => row.status === 'resolved' ? 'ok' : row.priority === 'urgent' ? 'danger' : row.priority === 'high' ? 'warn' : 'info'

export function PlatformSupport({ rows, fields, lookups }: { rows: SupportRow[]; fields: FormField[]; lookups: Lookups }) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [showCreate, setShowCreate] = useState(false)
  const tests: Record<Filter, (row: SupportRow) => boolean> = {
    all: () => true,
    open: row => row.status === 'open',
    in_progress: row => row.status === 'in_progress',
    urgent: row => row.status !== 'resolved' && (row.priority === 'urgent' || row.priority === 'high'),
    resolved: row => row.status === 'resolved',
  }
  const count = (id: Filter) => rows.filter(tests[id]).length
  // Unresolved first, then by priority; newest first within a group (rows arrive newest first).
  const sorted = rows.map((row, index) => ({ row, index })).sort((a, b) =>
    (statusRank[a.row.status] ?? 3) - (statusRank[b.row.status] ?? 3) || (priorityRank[a.row.priority] ?? 3) - (priorityRank[b.row.priority] ?? 3) || a.index - b.index).map(item => item.row)
  const query = search.trim().toLowerCase()
  const visible = sorted.filter(row => tests[filter](row) && `${row.restaurant} ${row.subject} ${row.notes}`.toLowerCase().includes(query))
  const toggle = (id: Filter) => setFilter(filter === id ? 'all' : id)
  const createForm = <PlatformForm key="support-create" action={savePlatformRecord.bind(null, 'support', null)} fields={fields} lookups={lookups} label={t('Create request', 'បង្កើតសំណើ')} />

  return <div className="grid gap-6">
    <PageHeading icon={LifeBuoy} title={t('Support', 'ជំនួយ')}
      description={t('Record client requests, set priority, and track them to resolution.', 'កត់ត្រាសំណើអតិថិជន កំណត់អាទិភាព និងតាមដានរហូតដល់ដោះស្រាយ។')}
      action={<button type="button" onClick={() => setShowCreate(open => !open)} aria-expanded={showCreate} className={`${primaryButton} xl:hidden`}>{showCreate ? <X size={17} aria-hidden /> : <Plus size={17} aria-hidden />}{showCreate ? t('Close', 'បិទ') : t('New request', 'សំណើថ្មី')}</button>} />

    <section aria-label={t('Support summary', 'សេចក្តីសង្ខេបជំនួយ')} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Metric icon={CircleDot} tone="info" label={t('Open', 'បើក')} value={count('open')} hint={t('Waiting for a reply', 'កំពុងរង់ចាំការឆ្លើយតប')} pressed={filter === 'open'} onClick={() => toggle('open')} />
      <Metric icon={Loader2} tone="warn" label={t('In progress', 'កំពុងដំណើរការ')} value={count('in_progress')} hint={t('Being worked on', 'កំពុងដោះស្រាយ')} pressed={filter === 'in_progress'} onClick={() => toggle('in_progress')} />
      <Metric icon={AlertTriangle} tone="danger" label={t('High & urgent', 'ខ្ពស់ និងបន្ទាន់')} value={count('urgent')} hint={t('Unresolved', 'មិនទាន់ដោះស្រាយ')} pressed={filter === 'urgent'} onClick={() => toggle('urgent')} />
      <Metric icon={CheckCircle2} tone="ok" label={t('Resolved', 'បានដោះស្រាយ')} value={count('resolved')} hint={t('Closed requests', 'សំណើដែលបានបិទ')} pressed={filter === 'resolved'} onClick={() => toggle('resolved')} />
    </section>

    {showCreate && <section className={`${card} p-5 xl:hidden`} aria-label={t('New request', 'សំណើថ្មី')}>{createForm}</section>}

    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className={`${card} min-w-0`} aria-label={t('Support requests', 'សំណើជំនួយ')}>
        <div className="grid gap-3 border-b border-(--bg-border) p-4 sm:p-5">
          <SearchBox value={search} onChange={setSearch} label={t('Search requests', 'ស្វែងរកសំណើ')} placeholder={t('Search restaurant, subject, or details', 'ស្វែងរកភោជនីយដ្ឋាន ប្រធានបទ ឬព័ត៌មានលម្អិត')} />
          <Chips label={t('Filter by status', 'តម្រងតាមស្ថានភាព')} value={filter} onChange={setFilter} items={[
            { id: 'all', label: t('All', 'ទាំងអស់'), count: rows.length },
            { id: 'open', label: t('Open', 'បើក'), count: count('open') },
            { id: 'in_progress', label: t('In progress', 'កំពុងដំណើរការ'), count: count('in_progress') },
            { id: 'urgent', label: t('High & urgent', 'ខ្ពស់ និងបន្ទាន់'), count: count('urgent') },
            { id: 'resolved', label: t('Resolved', 'បានដោះស្រាយ'), count: count('resolved') },
          ]} />
        </div>

        {!visible.length
          ? <div className="p-4 sm:p-5">{rows.length
            ? <EmptyState icon={Search} title={t('No matches found', 'រកមិនឃើញលទ្ធផល')} text={t('Try another search or clear the filter.', 'សូមសាកល្បងការស្វែងរកផ្សេង ឬសម្អាតតម្រង។')} action={<button type="button" className={ghostButton} onClick={() => { setSearch(''); setFilter('all') }}>{t('Clear filters', 'សម្អាតតម្រង')}</button>} />
            : <EmptyState icon={LifeBuoy} title={t('All quiet', 'គ្មានសំណើ')} text={t('No support requests yet. Record one when a client contacts you.', 'មិនទាន់មានសំណើជំនួយទេ។ កត់ត្រាមួយនៅពេលអតិថិជនទាក់ទងមកអ្នក។')} />}</div>
          : <ul className="divide-y divide-(--bg-border)">{visible.map(row => <TicketCard key={row.id} row={row} fields={fields} lookups={lookups} />)}</ul>}

        <footer className="flex flex-wrap justify-between gap-2 rounded-b-2xl border-t border-(--bg-border) bg-(--bg-surface) px-5 py-3 text-xs text-(--text-secondary)">
          <span role="status">{t(`${visible.length} of ${rows.length} requests`, `${visible.length} ក្នុងចំណោម ${rows.length} សំណើ`)}</span>
          <span>{rows.length >= 500 ? t('Showing the latest 500', 'បង្ហាញ 500 ចុងក្រោយ') : t('Unresolved and urgent first', 'មិនទាន់ដោះស្រាយ និងបន្ទាន់មុន')}</span>
        </footer>
      </section>

      <aside className="hidden xl:sticky xl:top-24 xl:block">
        <section className={`${card} p-6`} aria-labelledby="add-request">
          <h2 id="add-request" className="text-base font-semibold">{t('Add support request', 'បន្ថែមសំណើជំនួយ')}</h2>
          <p className="mb-5 mt-1 text-xs leading-5 text-(--text-secondary)">{t('Log what the client asked for. Update the details with the resolution later.', 'កត់ត្រាអ្វីដែលអតិថិជនស្នើ។ ធ្វើបច្ចុប្បន្នភាពព័ត៌មានលម្អិតជាមួយដំណោះស្រាយនៅពេលក្រោយ។')}</p>
          {createForm}
        </section>
      </aside>
    </div>
  </div>
}

function TicketCard({ row, fields, lookups }: { row: SupportRow; fields: FormField[]; lookups: Lookups }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const tone = priorityTone(row)
  const long = row.notes.length > 220
  return <li className={`relative p-4 transition hover:bg-(--bg-hover) sm:p-5 ${row.status === 'resolved' ? 'opacity-75 hover:opacity-100' : ''}`}>
    <span aria-hidden className={`absolute inset-y-4 left-0 w-1 rounded-r-full ${toneBar[tone]}`} />
    <div className="flex flex-wrap items-start gap-3">
      <Avatar name={row.restaurant} tone={tone} />
      <div className="min-w-0 flex-1">
        <h3 className={`wrap-break-word font-semibold ${row.status === 'resolved' ? 'line-through decoration-(--text-secondary)/50' : ''}`}>{row.subject}</h3>
        <p className="mt-0.5 text-xs text-(--text-secondary)">{row.restaurant}{row.created && <> · <time>{row.created}</time></>}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={row.priority === 'urgent' ? 'danger' : row.priority === 'high' ? 'warn' : 'muted'} icon={row.priority === 'normal' ? undefined : AlertTriangle}>{t(optionLabel(row.priority))}</Badge>
        <Badge tone={row.status === 'resolved' ? 'ok' : row.status === 'in_progress' ? 'warn' : 'info'}>{t(optionLabel(row.status))}</Badge>
      </div>
    </div>

    {row.notes && <div className="mt-3 sm:pl-13">
      <p className={`whitespace-pre-wrap wrap-break-word text-sm leading-6 text-(--text-secondary) ${expanded ? '' : 'line-clamp-3'}`}>{row.notes}</p>
      {long && <button type="button" onClick={() => setExpanded(open => !open)} className="mt-1 min-h-9 text-xs font-semibold text-(--primary)">{expanded ? t('Show less', 'បង្ហាញតិច') : t('Show more', 'បង្ហាញបន្ថែម')}</button>}
    </div>}

    <div className="mt-3 flex flex-wrap gap-2 sm:pl-13">
      {row.status === 'open' && <StatusButton id={row.id} status="in_progress" icon={Play} label={t('Start working', 'ចាប់ផ្តើមធ្វើ')} />}
      {row.status !== 'resolved' && <StatusButton id={row.id} status="resolved" icon={CheckCircle2} label={t('Mark resolved', 'សម្គាល់ថាបានដោះស្រាយ')} primary />}
      {row.status === 'resolved' && <StatusButton id={row.id} status="open" icon={RotateCcw} label={t('Reopen', 'បើកឡើងវិញ')} />}
      <button type="button" className={ghostButton} aria-expanded={editing} onClick={() => setEditing(open => !open)}><Pencil size={15} aria-hidden />{t('Edit', 'កែ')}<span className="sr-only"> {row.subject}</span></button>
    </div>

    {editing && <div className="mt-4 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-4 sm:ml-13">
      <PlatformForm action={savePlatformRecord.bind(null, 'support', row.id)} fields={fields} values={row} lookups={lookups} />
    </div>}
  </li>
}

function StatusButton({ id, status, label, icon: Icon, primary }: { id: string; status: string; label: string; icon: typeof Play; primary?: boolean }) {
  const { t } = useI18n()
  const [state, submit, pending] = useActionState(setSupportStatus.bind(null, id, status), {})
  return <form action={submit} className="contents">
    <button disabled={pending} className={primary ? primaryButton : ghostButton}><Icon size={15} aria-hidden />{pending ? t('Saving…', 'កំពុងរក្សាទុក…') : label}</button>
    {state.error && <span role="alert" className="basis-full text-xs text-(--danger)">{state.error}</span>}
  </form>
}
