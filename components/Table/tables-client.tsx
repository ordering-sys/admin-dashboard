'use client'

import { openPrintWindow } from '@/lib/print-window'
import { notify } from '@/components/Toast'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Plus, Download, Trash2, RefreshCw, Eye, QrCode, MapPin, Search, X, ArrowUpRight, Printer, AlertCircle, LoaderCircle, Lock, Pause, Play } from 'lucide-react'
import QRCode from 'qrcode'
import LocationEditor from './location-editor'
import { addTable, listTables, removeTable, rotateTableToken, setTableActive } from '@/app/actions/tables'
import type { Table, TableAllowance } from '@/lib/types'
import { ownerSiteHref } from '@/lib/owner-site'
import { useI18n } from '@/components/LanguageProvider'
import { SkeletonRegion, TableCardBones } from '@/components/PageSkeleton'
import { useConfirm } from '@/components/platform/PlatformUi'
import { QuotaChip } from '@/components/QuotaChip'
import { ContactDialog } from '@/components/ContactDialog'
import type { SupportContact } from '@/lib/support-contact'
import type { PlanChoice, PlanSummary } from '@/lib/plan-summary'
import type { Bilingual } from '@/lib/i18n'

export default function TablesClient({ canPause = false, canPay = false, contact = null, restaurantName = '', plans = [], openRequest = null }: { canPause?: boolean; /** Owner only, Bakong set up: Pay with KHQR in the upgrade box. */ canPay?: boolean; plans?: PlanChoice[]; openRequest?: PlanSummary['openRequest']; /** Owner only: how to reach the platform to upgrade. */ contact?: SupportContact | null; restaurantName?: string }) {
  const { t } = useI18n()
  const [tables, setTables] = useState<Table[]>([])
  const [allowance, setAllowance] = useState<TableAllowance | null>(null)
  const [toggling, setToggling] = useState<string | null>(null)
  const [ask, confirmDialog] = useConfirm()
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [selectedTable, setSelectedTable] = useState<Table | null>(null)
  const [locationTable, setLocationTable] = useState<Table | null>(null)

  const [search, setSearch] = useState('')
  const [loadError, setLoadError] = useState<Bilingual | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  const loadTables = useCallback(() => {
    return listTables()
      .then(({ data, allowance, error }) => {
        if (error) throw error
        setTables(data || [])
        setAllowance(allowance ?? null)
        setLoadError(null)
      })
      .catch(error => {
        console.error('Failed to load tables:', error)
        setLoadError({ en: 'Unable to load tables. Please try again.', km: 'មិនអាចផ្ទុកតុបានទេ។ សូមព្យាយាមម្តងទៀត។' })
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    void loadTables()
  }, [loadTables])

  async function createTable(tableNumber: string) {
    if (creating) return
    setCreating(true)
    setCreateError('')
    
    try {
      const { data, error } = await addTable(tableNumber)

      if (error || !data) {
        setCreateError(error || t('Unable to create this table. Please try again.', 'មិនអាចបង្កើតតុនេះបានទេ។ សូមព្យាយាមម្តងទៀត។'))
        return
      }
      setTables(prev => [...prev, data])
      // Refresh counts and plan allowance (chip, locks) from the server.
      void loadTables()
      setShowAddModal(false)
      setLocationTable(data)
    } catch (error) {
      console.error('Failed to create table:', error)
      setCreateError(t('Unable to create this table. Please try again.', 'មិនអាចបង្កើតតុនេះបានទេ។ សូមព្យាយាមម្តងទៀត។'))
    } finally {
      setCreating(false)
    }
  }

  async function toggleTable(table: Table) {
    if (toggling) return
    setToggling(table.id)
    try {
      const result = await setTableActive(table.id, !table.active)
      if (result.error) { notify('error', result.error); return }
      notify('success', table.active ? t(`${table.number} is paused. Guests can't order there.`, `${table.number} ត្រូវបានផ្អាក។ ភ្ញៀវមិនអាចកុម្ម៉ង់នៅទីនោះបានទេ។`) : t(`${table.number} is open for orders again.`, `${table.number} បើកទទួលការកុម្ម៉ង់វិញហើយ។`))
      // Reload: pausing one table can unlock another that was over the allowance.
      await loadTables()
    } finally {
      setToggling(null)
    }
  }

  async function deleteTable(id: string) {
    const table = tables.find(item => item.id === id)
    if (!await ask({
      title: t(`Delete ${table?.number ?? 'this table'}?`, `លុប ${table?.number ?? 'តុនេះ'}?`),
      message: t('Its QR code stops working. This can’t be undone. To stop orders for a while, pause it instead.', 'កូដ QR របស់វានឹងលែងដំណើរការ។ មិនអាចត្រឡប់វិញបានទេ។ ដើម្បីបញ្ឈប់ការកុម្ម៉ង់មួយរយៈ សូមផ្អាកវាជំនួសវិញ។'),
      confirmLabel: t('Delete table', 'លុបតុ'), tone: 'danger', icon: Trash2,
    })) return

    try {
      const { error } = await removeTable(id)
      if (error) { notify('error', error); return }
      setTables(prev => prev.filter(item => item.id !== id))
      void loadTables()
      notify('success', t('Table deleted.', 'បានលុបតុ។'))
    } catch (error) {
      console.error('Failed to delete table:', error)
      notify('error', t('Unable to delete this table. Please try again.', 'មិនអាចលុបតុនេះបានទេ។ សូមព្យាយាមម្តងទៀត។'))
    }
  }

  async function regenerateToken(table: Table) {
    if (!await ask({
      title: t(`New QR code for ${table.number}?`, `កូដ QR ថ្មីសម្រាប់ ${table.number}?`),
      message: t('The printed QR code stops working. Print and place the new one.', 'កូដ QR ដែលបានបោះពុម្ពនឹងលែងដំណើរការ។ សូមបោះពុម្ព ហើយដាក់កូដថ្មី។'),
      confirmLabel: t('Make new QR code', 'បង្កើតកូដ QR ថ្មី'), tone: 'warn', icon: RefreshCw,
    })) return


    try {
      const { error, token: newToken } = await rotateTableToken(table.id)

      if (error || !newToken) throw new Error(error || 'Could not generate QR token')
      
      setTables(prev => prev.map(item =>
        item.id === table.id ? { ...item, token: newToken } : item
      ))
    } catch (error) {
      console.error('Failed to regenerate token:', error)
      notify('error', t('Unable to regenerate the QR code. Please try again.', 'មិនអាចបង្កើតកូដ QR ថ្មីបានទេ។ សូមព្យាយាមម្តងទៀត។'))
    }
  }

  // Paused tables don't count; locked ones do (they are still open, just over the allowance).
  const tablesFull = !!allowance && allowance.active >= allowance.limit
  const pausedCount = tables.filter(table => !table.active).length
  const lockedCount = tables.filter(table => table.locked).length
  const noLocationCount = tables.filter(table => table.active && (table.latitude == null || table.longitude == null)).length
  const filteredTables = tables.filter(table => table.number.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-(--primary)"><QrCode size={14} aria-hidden="true" /> {t('GUEST EXPERIENCE', 'បទពិសោធន៍ភ្ញៀវ')}</span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-(--text-primary)">{t('Tables & QR codes', 'តុ និងកូដ QR')}</h1>
          {!loading && (pausedCount > 0 || lockedCount > 0 || noLocationCount > 0) && <p className="mt-2 flex flex-wrap gap-x-3 text-sm text-(--text-secondary)">
            {pausedCount > 0 && <span>{t(`${pausedCount} paused`, `ផ្អាក ${pausedCount}`)}</span>}
            {lockedCount > 0 && <span className="text-(--warning,#d97706)">{t(`${lockedCount} locked`, `ចាក់សោ ${lockedCount}`)}</span>}
            {noLocationCount > 0 && <span className="text-(--danger)">{t(`${noLocationCount} need a location`, `${noLocationCount} ត្រូវការទីតាំង`)}</span>}
          </p>}
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-2">
            {allowance && <QuotaChip icon={QrCode} label={t('Tables', 'តុ')} used={allowance.active} limit={allowance.limit} />}
            <button onClick={() => { if (tablesFull) { setUpgradeOpen(true); return } setCreateError(''); setShowAddModal(true) }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) transition-[filter] hover:brightness-110">
              <Plus size={18} aria-hidden="true" /> {t('Add table', 'បន្ថែមតុ')}
            </button>
          </div>
        </div>
      </header>

      <section aria-labelledby="tables-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="tables-heading" className="text-lg font-semibold text-(--text-primary)">{t('Your tables', 'តុរបស់អ្នក')} {search.trim() && !loading && !loadError && <span className="ml-1 text-sm font-normal text-(--text-secondary)">{t(`${filteredTables.length} of ${tables.length}`, `${filteredTables.length} ក្នុង ${tables.length}`)}</span>}</h2>
          <div className="relative w-full sm:max-w-xs">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-(--text-secondary)" aria-hidden="true" />
            <input type="search" aria-label={t('Search tables', 'ស្វែងរកតុ')} placeholder={t('Search by table name…', 'ស្វែងរកតាមឈ្មោះតុ…')} value={search} onChange={event => setSearch(event.target.value)} className="w-full pl-10! pr-3! py-2.5!" />
          </div>
        </div>

        {loading ? <SkeletonRegion delayed={false} label={t('Loading tables…', 'កំពុងផ្ទុកតុ…')}><TableCardBones /></SkeletonRegion>
          : loadError ? <div role="alert" className="rounded-2xl border-[1px] border-(--bg-border) bg-(--bg-surface) p-8 text-center"><AlertCircle className="mx-auto mb-3 text-(--danger)" /><p>{t(loadError)}</p><button onClick={() => { setLoading(true); void loadTables() }} className="mt-3 text-sm font-semibold text-(--primary)">{t('Try again', 'ព្យាយាមម្តងទៀត')}</button></div>
          : filteredTables.length ? <>{allowance && allowance.active > allowance.limit && <PlanLimitNotice allowance={allowance} canPause={canPause} />}<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filteredTables.map(table => <TableCard key={table.id} table={table} canPause={canPause} busy={toggling === table.id} onToggle={() => void toggleTable(table)} onDelete={() => deleteTable(table.id)} onRegenerate={() => regenerateToken(table)} onView={() => table.latitude == null || table.longitude == null ? setLocationTable(table) : setSelectedTable(table)} onLocation={() => setLocationTable(table)} />)}</div></>
          : <div className="rounded-2xl border-[1px] border-dashed border-(--bg-border) bg-(--bg-surface) px-6 py-14 text-center"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-(--primary-glow) text-(--primary)"><QrCode size={27} aria-hidden="true" /></span><h3 className="text-lg font-semibold">{tables.length ? t('No matching tables', 'រកមិនឃើញតុដែលត្រូវគ្នា') : t('Welcome your first table', 'ស្វាគមន៍តុដំបូងរបស់អ្នក')}</h3><p className="mt-2 text-sm text-(--text-secondary)">{tables.length ? t('Try another table name or clear your search.', 'សូមសាកល្បងឈ្មោះតុផ្សេង ឬសម្អាតការស្វែងរក។') : t('Create a table, set its location and print a QR code for your guests.', 'បង្កើតតុ កំណត់ទីតាំង ហើយបោះពុម្ពកូដ QR សម្រាប់ភ្ញៀវរបស់អ្នក។')}</p><button onClick={() => { if (tables.length) setSearch(''); else { setCreateError(''); setShowAddModal(true) } }} className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert)">{tables.length ? t('Clear search', 'សម្អាតការស្វែងរក') : t('Add your first table', 'បន្ថែមតុដំបូង')}</button></div>}
      </section>

      {locationTable && <LocationEditor table={locationTable} onClose={() => setLocationTable(null)} onSaved={(latitude, longitude, radius) => {
        setTables(previous => previous.map(item => item.id === locationTable.id ? { ...item, latitude, longitude, radius_meters: radius } : item))
        setLocationTable(null)
      }} />}
      {confirmDialog}
      {upgradeOpen && allowance && <ContactDialog contact={canPause ? contact : null} plans={canPause ? plans : []} need="tables" canRequest={canPause} canPay={canPause && canPay} openRequest={openRequest} subject={`Upgrade plan: ${restaurantName}`} onClose={() => setUpgradeOpen(false)}
        title={t('Your plan is full', 'គម្រោងរបស់អ្នកពេញហើយ')}
        message={canPause
          ? t(`${allowance.planName} allows ${allowance.limit} open tables. Upgrade to add more, or pause a table you don’t use.`, `${allowance.planName} អនុញ្ញាតតុបើក ${allowance.limit}។ ដំឡើងគម្រោងដើម្បីបន្ថែម ឬផ្អាកតុដែលមិនប្រើ។`)
          : t(`${allowance.planName} allows ${allowance.limit} open tables.`, `${allowance.planName} អនុញ្ញាតតុបើក ${allowance.limit}។`)} />}
      {showAddModal && <AddTableModal onClose={() => setShowAddModal(false)} onCreate={createTable} busy={creating} error={createError} />}
      {selectedTable && <QRPreviewModal key={selectedTable.token} table={selectedTable} onClose={() => setSelectedTable(null)} />}
    </div>
  )
}

function TableDialog({ children, titleId, onClose }: { children: ReactNode; titleId: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog?.close(); document.body.style.overflow = previousOverflow }
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}
    className="fixed inset-0 m-auto max-h-[calc(90*var(--dvh))] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border-[1px] border-(--bg-border) bg-(--bg-surface) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm">
    {children}
  </dialog>
}

/** Shown when a downgrade left more open tables than the plan allows. */
function PlanLimitNotice({ allowance, canPause }: { allowance: TableAllowance; canPause: boolean }) {
  const { t } = useI18n()
  const over = allowance.active - allowance.limit
  return <div role="status" className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--warning,#d97706)_40%,var(--bg-border))] bg-[color-mix(in_srgb,var(--warning,#d97706)_8%,var(--bg-card))] p-4 text-sm">
    <Lock size={18} className="mt-0.5 shrink-0 text-(--warning,#d97706)" aria-hidden="true" />
    <div className="min-w-0 leading-relaxed">
      <p className="font-semibold">{t(`Your ${allowance.planName} plan allows ${allowance.limit} open tables. You have ${allowance.active}.`, `គម្រោង ${allowance.planName} អនុញ្ញាតតុបើក ${allowance.limit}។ អ្នកមាន ${allowance.active}។`)}</p>
      <p className="mt-1 text-(--text-secondary)">{canPause
        ? t(`The ${over} newest table${over === 1 ? ' is' : 's are'} locked, so guests can't order there. Pause tables you don't need to choose which stay open, or upgrade your plan.`, `តុថ្មីបំផុត ${over} ត្រូវបានចាក់សោ ដូច្នេះភ្ញៀវមិនអាចកុម្ម៉ង់បានទេ។ សូមផ្អាកតុដែលមិនត្រូវការ ដើម្បីជ្រើសរើសតុដែលនៅបើក ឬដំឡើងគម្រោង។`)
        : t(`The ${over} newest table${over === 1 ? ' is' : 's are'} locked, so guests can't order there. Ask the owner to choose which tables stay open.`, `តុថ្មីបំផុត ${over} ត្រូវបានចាក់សោ ដូច្នេះភ្ញៀវមិនអាចកុម្ម៉ង់បានទេ។ សូមឱ្យម្ចាស់ជ្រើសរើសតុដែលនៅបើក។`)}</p>
    </div>
  </div>
}

function TableCard({ table, canPause, busy, onToggle, onDelete, onRegenerate, onView, onLocation }: {
  table: Table; canPause: boolean; busy: boolean; onToggle: () => void; onDelete: () => void; onRegenerate: () => void; onLocation: () => void; onView: () => void
}) {
  const { t } = useI18n()
  const hasLocation = table.latitude != null && table.longitude != null
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border-[1px] border-(--bg-border) bg-(--bg-card) p-5 transition-[border-color,box-shadow] hover:border-[color-mix(in_srgb,var(--primary)_30%,var(--bg-border))] hover:shadow-(--shadow) motion-reduce:transition-none">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><QrCode size={22} aria-hidden="true" /></span><div className="min-w-0"><p className="text-[10px] font-semibold tracking-widest text-(--text-secondary)">{t('TABLE', 'តុ')}</p><h3 className="wrap-break-word text-xl font-semibold leading-snug text-(--text-primary)">{table.number}</h3></div></div>
        {table.locked
          ? <span title={t('Over your plan’s table allowance', 'លើសចំនួនតុដែលគម្រោងអនុញ្ញាត')} className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--warning,#d97706)_14%,transparent)] px-2.5 py-1 text-[10px] font-semibold text-(--warning,#d97706)"><Lock size={11} aria-hidden="true" />{t('Locked · plan limit', 'ចាក់សោ · កម្រិតគម្រោង')}</span>
          : <span className={'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium ' + (table.active ? 'bg-(--fresh-glow) text-(--fresh)' : 'bg-(--bg-elevated) text-(--text-secondary)')}><span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{table.active ? t('Open', 'បើក') : t('Paused', 'បានផ្អាក')}</span>}
      </div>
      <button onClick={onLocation} className="mb-4 flex w-full items-start gap-2.5 rounded-xl border-[1px] border-(--bg-border) bg-(--bg-elevated) p-3 text-left transition-colors hover:border-(--primary)" aria-label={t(`Edit location for ${table.number}`, `កែទីតាំងសម្រាប់ ${table.number}`)}>
        <MapPin size={17} className="mt-0.5 shrink-0 text-(--primary)" aria-hidden="true" />
        <span className="min-w-0 flex-1"><span className={'block text-xs font-semibold ' + (hasLocation ? 'text-(--text-primary)' : 'text-(--primary)')}>{hasLocation ? t('Location configured', 'បានកំណត់ទីតាំង') : t('Set location to enable ordering', 'កំណត់ទីតាំង ដើម្បីបើកការកុម្ម៉ង់')}</span><span className="mt-1 block wrap-break-word text-[11px] leading-relaxed text-(--text-secondary)">{hasLocation ? table.latitude!.toFixed(5) + ', ' + table.longitude!.toFixed(5) + ' · ' + t(`${table.radius_meters} m radius`, `កាំ ${table.radius_meters} ម`) : t('Choose your shop on the map and set a radius.', 'ជ្រើសរើសហាងរបស់អ្នកនៅលើផែនទី ហើយកំណត់កាំ។')}</span></span><ArrowUpRight size={14} className="shrink-0 text-(--text-secondary)" aria-hidden="true" />
      </button>
      <details className="mb-5 text-[11px] text-(--text-secondary)"><summary className="cursor-pointer rounded py-1 focus-visible:outline-2 focus-visible:outline-(--primary)">{t('QR token', 'QR token')}</summary><code className="mt-1 block break-all rounded-lg bg-(--bg-elevated) p-2">{table.token}</code></details>
      <div className="mt-auto flex items-center gap-2 border-t border-(--bg-border) pt-4">
        <button onClick={onView} className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-lg bg-(--primary) px-3 py-2.5 text-xs font-semibold text-(--text-invert) transition-[filter] hover:brightness-110">{hasLocation ? <Eye size={16} aria-hidden="true" /> : <MapPin size={16} aria-hidden="true" />}{hasLocation ? t('View QR code', 'មើលកូដ QR') : t('Set location', 'កំណត់ទីតាំង')}</button>
        {canPause && <button onClick={onToggle} disabled={busy} title={table.active ? t('Pause table', 'ផ្អាកតុ') : t('Resume table', 'បើកតុវិញ')} aria-label={table.active ? t(`Pause table ${table.number}`, `ផ្អាកតុ ${table.number}`) : t(`Resume table ${table.number}`, `បើកតុ ${table.number} វិញ`)} className="grid size-11 shrink-0 place-items-center rounded-lg border-[1px] border-(--bg-border) text-(--text-secondary) transition-colors hover:bg-(--bg-elevated) hover:text-(--primary) disabled:opacity-50">{busy ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" /> : table.active ? <Pause size={16} /> : <Play size={16} />}</button>}
        <button onClick={onRegenerate} title={t('Regenerate QR code', 'បង្កើតកូដ QR ថ្មី')} aria-label={t(`Regenerate QR code for ${table.number}`, `បង្កើតកូដ QR ថ្មីសម្រាប់ ${table.number}`)} className="grid size-11 shrink-0 place-items-center rounded-lg border-[1px] border-(--bg-border) text-(--text-secondary) transition-colors hover:bg-(--bg-elevated) hover:text-(--primary)"><RefreshCw size={16} /></button>
        <button onClick={onDelete} title={t('Delete table', 'លុបតុ')} aria-label={t(`Delete table ${table.number}`, `លុបតុ ${table.number}`)} className="grid size-11 shrink-0 place-items-center rounded-lg border-[1px] border-(--bg-border) text-(--text-secondary) transition-colors hover:bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] hover:text-(--danger)"><Trash2 size={16} /></button>
      </div>
    </article>
  )
}

function AddTableModal({ onClose, onCreate, busy, error }: {
  onClose: () => void; onCreate: (tableNumber: string) => Promise<void>; busy: boolean; error: string
}) {
  const { t } = useI18n()
  const [tableNumber, setTableNumber] = useState('')
  return (
    <TableDialog titleId="add-table-title" onClose={() => { if (!busy) onClose() }}>
      <div className="flex items-start justify-between gap-4 border-b border-(--bg-border) px-6 py-5">
        <div><span className="mb-3 grid size-11 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><QrCode size={22} aria-hidden="true" /></span><h2 id="add-table-title" className="text-xl font-semibold">{t('Add a new table', 'បន្ថែមតុថ្មី')}</h2><p className="mt-1 text-xs leading-relaxed text-(--text-secondary)">{t('Give your guests a place to start.', 'ផ្តល់កន្លែងចាប់ផ្តើមដល់ភ្ញៀវរបស់អ្នក។')}</p></div>
        <button onClick={onClose} disabled={busy} aria-label={t('Close add table', 'បិទការបន្ថែមតុ')} className="grid size-11 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated)"><X size={20} /></button>
      </div>
      <form noValidate onSubmit={event => { event.preventDefault(); if (!busy && tableNumber.trim()) void onCreate(tableNumber.trim()) }} className="rounded-none! border-0! p-6">
        <label htmlFor="table-name" className="mb-2 block text-sm font-semibold">{t('Table name', 'ឈ្មោះតុ')}</label>
        <input id="table-name" type="text" value={tableNumber} onChange={event => setTableNumber(event.target.value)} placeholder={t('e.g. T1, Table 5, VIP-A', 'ឧ. T1, តុ 5, VIP-A')} className="w-full" autoFocus required disabled={busy} aria-describedby="table-name-hint" />
        <p id="table-name-hint" className="mt-2 text-xs text-(--text-secondary)">{t('This name appears on the printed QR code.', 'ឈ្មោះនេះបង្ហាញនៅលើកូដ QR ដែលបានបោះពុម្ព។')}</p>
        <p className="mt-5 flex items-start gap-2 rounded-lg bg-(--primary-glow) p-3 text-xs leading-relaxed text-(--text-secondary)"><MapPin size={16} className="mt-0.5 shrink-0 text-(--primary)" aria-hidden="true" />{t('Next, choose the shop location and ordering radius for this table.', 'បន្ទាប់មក ជ្រើសរើសទីតាំងហាង និងកាំនៃការកុម្ម៉ង់សម្រាប់តុនេះ។')}</p>
        {error && <p role="alert" className="mt-4 text-xs text-(--danger)">{error}</p>}
        <div className="mt-6 flex gap-3"><button type="button" onClick={onClose} disabled={busy} className="flex-1 rounded-lg border-[1px] border-(--bg-border) px-4 py-3 text-sm hover:bg-(--bg-elevated)">{t('Cancel', 'បោះបង់')}</button><button type="submit" disabled={busy || !tableNumber.trim()} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 py-3 text-sm font-semibold text-(--text-invert)">{busy && <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}{busy ? t('Creating…', 'កំពុងបង្កើត…') : t('Create table', 'បង្កើតតុ')}</button></div>
      </form>
    </TableDialog>
  )
}

function QRPreviewModal({ 
  table, 
  onClose 
}: { 
  table: Table
  onClose: () => void
}) {
  const { t } = useI18n()
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [qrUrl, setQrUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [qrError, setQrError] = useState<Bilingual | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    const orderUrl = ownerSiteHref('/order')
    if (!orderUrl) {
      queueMicrotask(() => { if (!cancelled) { setQrError({ en: 'Set NEXT_PUBLIC_OWNER_SITE_URL to the owner public website URL, rebuild the admin app, and try again.', km: 'សូមកំណត់ NEXT_PUBLIC_OWNER_SITE_URL ទៅ URL គេហទំព័រសាធារណៈរបស់ហាង បង្កើតកម្មវិធីអ្នកគ្រប់គ្រងឡើងវិញ ហើយព្យាយាមម្តងទៀត។' }); setLoading(false) } })
      return () => { cancelled = true }
    }
    const url = orderUrl + '?' + new URLSearchParams({ table: table.number, token: table.token })
    QRCode.toDataURL(url, { width: 400, margin: 2, color: { dark: '#92400E', light: '#FFFFFF' } })
      .then(dataUrl => {
        if (cancelled) return
        setQrDataUrl(dataUrl)
        setQrUrl(url)
        setLoading(false)
      })
      .catch(error => {
        if (cancelled) return
        console.error('QR generation failed:', error)
        setQrError({ en: 'Unable to generate the QR code. Please try again.', km: 'មិនអាចបង្កើតកូដ QR បានទេ។ សូមព្យាយាមម្តងទៀត។' })
        setLoading(false)
      })
    return () => { cancelled = true }
  }, [table.number, table.token, attempt])

  async function downloadQR() {
    const link = document.createElement('a')
    link.download = `QR-${table.number}.png`
    link.href = qrDataUrl
    link.click()
  }

  async function printQR() {
    const escapedNumber = table.number.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
    const opened = openPrintWindow(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR - ${escapedNumber}</title>
          <style>
            body {
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              font-family: system-ui, -apple-system, 'Noto Sans Khmer', 'Khmer UI', sans-serif;
            }
            .qr-container {
              text-align: center;
              padding: 40px;
              border: 2px solid #ddd;
              border-radius: 12px;
            }
            h1 {
              font-size: 48px;
              margin-bottom: 20px;
              color: #92400E;
            }
            p {
              font-size: 24px;
              margin-bottom: 30px;
              color: #666;
            }
            img {
              max-width: 400px;
            }
            @media print {
              body { margin: 0; }
              .qr-container { border: none; }
            }
          </style>
        </head>
        <body>
          <div class="qr-container">
            <h1>${escapedNumber}</h1>
            <p>Scan to Order</p>
            <p style="font-size: 18px;">ស្កេនដើម្បីកុម្ម៉ង់</p>
            <img src="${qrDataUrl}" alt="QR Code" />
          </div>
        </body>
      </html>
    `)
    if (!opened) { notify('error', t('Allow pop-ups in your browser to print the QR code.', 'សូមអនុញ្ញាតផ្ទាំងលោត (pop-up) ក្នុងកម្មវិធីរុករក ដើម្បីបោះពុម្ពកូដ QR។')); return }
  }

  return (
    <TableDialog titleId="qr-preview-title" onClose={onClose}>
      <div className="flex items-start justify-between gap-3 border-b border-(--bg-border) px-6 py-5">
        <div><span className="text-[10px] font-semibold tracking-widest text-(--primary)">{t('READY TO WELCOME', 'ត្រៀមស្វាគមន៍')}</span><h2 id="qr-preview-title" className="mt-1 wrap-break-word text-xl font-semibold">{t('QR code', 'កូដ QR')} · {table.number}</h2><p className="mt-1 text-xs text-(--text-secondary)">{t('Download or print for your table.', 'ទាញយក ឬបោះពុម្ពសម្រាប់តុរបស់អ្នក។')}</p></div>
        <button onClick={onClose} aria-label={t('Close QR preview', 'បិទការមើលកូដ QR')} className="grid size-11 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated)"><X size={20} /></button>
      </div>
      <div className="space-y-5 p-6">
        {loading ? <div role="status" className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl bg-(--bg-elevated) text-sm text-(--text-secondary)"><LoaderCircle size={24} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />{t('Generating your QR code…', 'កំពុងបង្កើតកូដ QR…')}</div>
          : qrError ? <div role="alert" className="rounded-xl bg-(--bg-elevated) p-8 text-center"><p className="text-sm text-(--danger)">{t(qrError)}</p><button onClick={() => { setQrError(null); setLoading(true); setAttempt(value => value + 1) }} className="mt-3 text-sm font-semibold text-(--primary)">{t('Try again', 'ព្យាយាមម្តងទៀត')}</button></div>
          : <div className="rounded-xl border-[1px] border-(--bg-border) bg-(--bg-elevated) p-5 text-center">
            <p className="mb-3 wrap-break-word text-lg font-semibold">{table.number}</p>
            <div className="mx-auto max-w-64 overflow-hidden rounded-xl bg-[#ffffff] p-2">
              {/* A data URL QR must preserve its exact pixels and white background. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt={t(`Ordering QR code for table ${table.number}`, `កូដ QR សម្រាប់កុម្ម៉ង់នៅតុ ${table.number}`)} width={400} height={400} className="block h-auto w-full" />
            </div>
            <p className="mt-4 text-sm font-semibold">Scan to order</p><p className="mt-1 text-xs text-(--text-secondary)">ស្កេនដើម្បីកុម្ម៉ង់</p>
          </div>}
        <p className="flex items-center justify-center gap-2 text-xs text-(--text-secondary)"><MapPin size={15} className="shrink-0 text-(--primary)" aria-hidden="true" />{t(`Location access required · ${table.radius_meters} m radius`, `ត្រូវការសិទ្ធិចូលប្រើទីតាំង · កាំ ${table.radius_meters} ម`)}</p>
        {qrUrl && <details className="text-xs text-(--text-secondary)"><summary className="cursor-pointer rounded py-1">{t('View ordering link', 'មើលតំណកុម្ម៉ង់')}</summary><p className="mt-2 break-all rounded-lg bg-(--bg-elevated) p-3 font-mono text-[11px]">{qrUrl}</p></details>}
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <button onClick={downloadQR} disabled={loading || !!qrError || !qrDataUrl} className="inline-flex items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 py-3 text-xs font-semibold text-(--text-invert)"><Download size={17} aria-hidden="true" />{t('Download PNG', 'ទាញយក PNG')}</button>
          <button onClick={printQR} disabled={loading || !!qrError || !qrDataUrl} className="inline-flex items-center justify-center gap-2 rounded-lg border-[1px] border-(--bg-border) px-4 py-3 text-xs font-semibold hover:bg-(--bg-elevated)"><Printer size={17} aria-hidden="true" />{t('Print QR code', 'បោះពុម្ពកូដ QR')}</button>
        </div>
      </div>
    </TableDialog>
  )
}

