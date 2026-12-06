'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Utensils, Plus, Search, SlidersHorizontal, Pencil, Trash2, RotateCcw, LayoutGrid, List } from 'lucide-react'
import { useConfirm } from '@/components/platform/PlatformUi'
import type { MenuItem } from '@/lib/types'
import { saveMenuItem, deleteMenuItem, setMenuAvailability } from '@/types/menu/actions'
import { notify } from '@/components/Toast'
import MenuItemModal from './MenuItemModal'
import { categoryLabel, categoryList } from '@/lib/category'
import { AvailabilityFilter } from './AvailabilityFilter'
import { useI18n } from '@/components/LanguageProvider'


export default function MenuClient({ items, restaurantName, sugarSetupNeeded = false, categoryKhmerReady = true }: { items: MenuItem[]; restaurantName: string; sugarSetupNeeded?: boolean; categoryKhmerReady?: boolean }) {
  const router = useRouter()
  const { lang, t } = useI18n()
  const [ask, confirmDialog] = useConfirm()
  const displayName = (item: MenuItem) => (lang === 'km' && item.name_km) ? item.name_km : item.name_en
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availability, setAvailability] = useState('all')
  const [editing, setEditing] = useState<MenuItem | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  // Item whose On/Off or delete is in flight; other items stay usable.
  const [pendingId, setPendingId] = useState<string | null>(null)
  // On/Off shows at once; the server confirms (or the change is rolled back).
  const [availableOverride, setAvailableOverride] = useState<Record<string, boolean>>({})
  const [error, setError] = useState('')
  const isAvailable = (item: MenuItem) => availableOverride[item.id] ?? item.available
  const soldOut = items.filter(item => !isAvailable(item)).length
  const usedCategories = categoryList(items)
  // Coffee is suggested even before the shop has one.
  const categories = usedCategories.some(entry => entry.category === 'Coffee') ? usedCategories : [...usedCategories, { category: 'Coffee', category_km: 'កាហ្វេ' }]
  const visible = items.filter(item =>
    `${item.name_en} ${item.name_km}`.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!category || item.category === category) &&
    (availability === 'all' || isAvailable(item) === (availability === 'available'))
  )
  const filtered = Boolean(search || category || availability !== 'all')

  async function toggleAvailable(item: MenuItem) {
    if (pendingId) return
    const next = !isAvailable(item)
    setPendingId(item.id)
    setAvailableOverride(prev => ({ ...prev, [item.id]: next }))
    try {
      const result = await setMenuAvailability(item.id, next)
      if (result.error) throw new Error(result.error)
      notify('success', next ? t(`${displayName(item)} is on sale.`, `${displayName(item)} មានលក់។`) : t(`${displayName(item)} is sold out.`, `${displayName(item)} អស់ពីលក់។`))
      router.refresh()
    } catch (cause) {
      setAvailableOverride(prev => { const copy = { ...prev }; delete copy[item.id]; return copy })
      notify('error', cause instanceof Error && cause.message ? cause.message : t('Could not update. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពបានទេ។ សូមព្យាយាមម្តងទៀត។'))
    } finally { setPendingId(null) }
  }

  async function mutate(action: () => Promise<{ error?: string; success?: boolean }>, success: string, close = false, itemId?: string) {
    if (busy || pendingId) return
    if (itemId) setPendingId(itemId); else setBusy(true)
    setError('')
    try {
      const result = await action()
      if (result.error) { setError(result.error); if (!close) notify('error', result.error); return }
      if (close) setEditing(undefined)
      notify('success', success)
      router.refresh()
    } catch {
      const message = t('Could not reach the server. Please try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។')
      setError(message); if (!close) notify('error', message)
    } finally { setBusy(false); setPendingId(null) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void mutate(() => saveMenuItem(editing?.id ?? null, form), editing ? t('Menu item updated.', 'បានធ្វើបច្ចុប្បន្នភាពមុខម្ហូប។') : t('Menu item created.', 'បានបង្កើតមុខម្ហូប។'), true)
  }

  function openEditor(item: MenuItem | null) {
    setEditing(item)
    setError('')
  }

  function clearFilters() { setSearch(''); setCategory(''); setAvailability('all') }

  return <div className="mx-auto max-w-7xl space-y-6 text-(--text-primary)">
    {confirmDialog}
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-semibold tracking-tight">{t('Menu items', 'មុខម្ហូប')}</h1><p className="mt-2 text-sm text-(--text-secondary)">{t(`${items.length} item${items.length === 1 ? '' : 's'}`, `${items.length} មុខ`)}{soldOut > 0 && <span className="text-(--danger)">{t(` · ${soldOut} sold out`, ` · អស់ ${soldOut}`)}</span>}{restaurantName && <span>{` · ${restaurantName}`}</span>}</p></div>
      <button disabled={busy} onClick={() => openEditor(null)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) transition-opacity hover:opacity-90"><Plus size={18} aria-hidden="true" />{t('Add menu item', 'បន្ថែមមុខម្ហូប')}</button>
    </header>
    {sugarSetupNeeded && <p role="status" className="rounded-xl border border-(--bg-border) bg-(--bg-elevated) p-4 text-sm leading-relaxed text-(--text-secondary)">{t('Menu items are loaded, but sugar choices are unavailable until the database migration is applied. Run', 'មុខម្ហូបត្រូវបានផ្ទុករួច ប៉ុន្តែជម្រើសកម្រិតស្ករមិនទាន់អាចប្រើបាន រហូតដល់មានការអនុវត្តការផ្លាស់ប្តូរមូលដ្ឋានទិន្នន័យ។ សូមដំណើរការ')} <code className="font-semibold text-(--text-primary)">SUGAR-LEVEL-SETUP.sql</code> {t('in the shared Supabase SQL Editor.', 'នៅក្នុង Supabase SQL Editor ដែលប្រើរួមគ្នា។')}</p>}
    {editing !== undefined && <MenuItemModal key={editing?.id ?? 'new'} item={editing} categories={categories} categoryKhmerReady={categoryKhmerReady} busy={busy} error={error} onSubmit={submit} onClose={() => { if (!busy) { setEditing(undefined); setError('') } }} />}
    <section aria-labelledby="menu-list-heading" className="overflow-hidden rounded-2xl border border-(--bg-border) bg-(--bg-card)">
      <div className="grid gap-3 border-b border-(--bg-border) p-4 sm:grid-cols-[minmax(0,1fr)_minmax(150px,200px)] sm:p-5">
        <label className="relative block"><span className="sr-only">{t('Search menu', 'ស្វែងរកម៉ឺនុយ')}</span><Search size={18} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-(--text-secondary)" aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('Search menu items', 'ស្វែងរកមុខម្ហូប')} className="w-full pl-11!" /></label>
        <AvailabilityFilter value={availability} onChange={setAvailability} />
      </div>
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('Filter by category', 'ត្រងតាមប្រភេទ')}>
          {[{ value: '', label: t('All items', 'ទាំងអស់') }, ...usedCategories.map(entry => ({ value: entry.category, label: categoryLabel(entry, lang) }))].map(option => <button type="button" key={option.value} aria-pressed={category === option.value} onClick={() => setCategory(option.value)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${category === option.value ? 'bg-(--primary) text-(--text-invert)' : 'bg-(--bg-elevated) text-(--text-secondary) hover:text-(--text-primary)'}`}>{option.label}<span className="tabular-nums opacity-70">{option.value ? items.filter(item => item.category === option.value).length : items.length}</span></button>)}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h2 id="menu-list-heading" className="text-sm font-semibold">{t('Your menu', 'ម៉ឺនុយរបស់អ្នក')} <span className="ml-1 font-normal text-(--text-secondary)">({visible.length})</span></h2><div className="flex items-center gap-2">{filtered && <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-medium text-(--primary)"><RotateCcw size={14} aria-hidden="true" />{t('Clear filters', 'សម្អាតតម្រង')}</button>}<div role="group" aria-label={t('Menu layout', 'ប្លង់ម៉ឺនុយ')} className="flex rounded-lg border border-(--bg-border) bg-(--bg-elevated) p-1">{([{ value: 'grid', label: t('Grid view', 'បង្ហាញជាក្រឡា'), icon: LayoutGrid }, { value: 'list', label: t('List view', 'បង្ហាញជាបញ្ជី'), icon: List }] as const).map(({ value, label, icon: Icon }) => <button type="button" key={value} aria-label={label} title={label} aria-pressed={view === value} onClick={() => setView(value)} className={`grid h-10 w-10 min-h-10! min-w-10! place-items-center rounded-md transition-colors ${view === value ? 'bg-(--bg-card) text-(--primary) shadow-sm' : 'text-(--text-secondary) hover:text-(--text-primary)'}`}><Icon size={17} aria-hidden="true" /></button>)}</div></div></div>
        {visible.length ? <ul aria-label={t('Menu items', 'មុខម្ហូប')} className={`mt-4 grid gap-3 ${view === 'grid' ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5' : 'grid-cols-1'}`}>
          {visible.map(item => <li key={item.id} className={`flex min-w-0 overflow-hidden rounded-xl border border-(--bg-border) bg-(--bg-surface) transition-shadow hover:shadow-(--shadow) ${view === 'list' ? 'flex-row' : 'flex-col'}`}>
            <div className={`relative grid h-28 shrink-0 place-items-center overflow-hidden bg-(--bg-elevated) text-(--text-secondary) ${view === 'list' ? 'h-auto min-h-32 w-24 sm:w-32' : ''}`}><Utensils size={30} aria-hidden="true" />{item.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image_url} alt="" loading="lazy" className={`absolute inset-0 size-full object-cover transition ${isAvailable(item) ? '' : 'opacity-50 grayscale'}`} onError={event => { event.currentTarget.style.display = 'none' }} />
            )}{!isAvailable(item) && <span className="absolute left-3 top-3 rounded-full bg-(--danger) px-2.5 py-1 text-[10px] font-semibold text-white">{t('Sold out', 'អស់')}</span>}</div>
            <div className="flex min-w-0 flex-1 flex-col p-3"><div className="mt-1 flex items-start justify-between gap-2"><h3 className="min-w-0 wrap-break-word text-sm font-semibold" lang={displayName(item) === item.name_km ? 'km' : 'en'}>{displayName(item)}</h3><p className="shrink-0 text-sm font-semibold tabular-nums text-(--primary)">${Number(item.price).toFixed(2)}</p></div>{item.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-(--text-secondary)">{item.description}</p>}
              <div className="mt-auto flex items-center gap-0 border-t border-(--bg-border) pt-2"><button disabled={busy || pendingId === item.id} aria-label={t(`On sale: ${displayName(item)}`, `មានលក់៖ ${displayName(item)}`)} aria-pressed={isAvailable(item)} onClick={() => void toggleAvailable(item)} className="mr-auto inline-flex min-h-10 items-center gap-2 text-xs text-(--text-secondary)"><span data-available={isAvailable(item)} className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-(--bg-border) transition-colors data-[available=true]:bg-(--fresh)"><span data-available={isAvailable(item)} className="absolute left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform data-[available=true]:translate-x-4 motion-reduce:transition-none" /></span>{isAvailable(item) ? t('On sale', 'មានលក់') : t('Sold out', 'អស់')}</button><button disabled={busy} aria-label={t(`Edit ${displayName(item)}`, `កែសម្រួល ${displayName(item)}`)} title={t('Edit item', 'កែសម្រួលមុខម្ហូប')} onClick={() => openEditor(item)} className="grid size-10 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--primary-glow) hover:text-(--primary)"><Pencil size={16} aria-hidden="true" /></button><button disabled={busy} aria-label={t(`Delete ${displayName(item)}`, `លុប ${displayName(item)}`)} title={t('Delete item', 'លុបមុខម្ហូប')} onClick={() => void ask({ title: t(`Delete ${displayName(item)}?`, `លុប ${displayName(item)}?`), message: t('This can’t be undone. To hide it for now, turn it Off instead.', 'មិនអាចត្រឡប់វិញបានទេ។ ដើម្បីលាក់វាមួយរយៈ សូមបិទវាជំនួសវិញ។'), confirmLabel: t('Delete item', 'លុបមុខម្ហូប'), tone: 'danger', icon: Trash2 }).then(ok => { if (ok) void mutate(() => deleteMenuItem(item.id), t('Menu item deleted.', 'បានលុបមុខម្ហូប។'), false, item.id) })} className="grid size-10 place-items-center rounded-lg text-(--text-secondary) hover:bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] hover:text-(--danger)"><Trash2 size={16} aria-hidden="true" /></button></div>
            </div>
          </li>)}
        </ul> : <div className="px-6 py-14 text-center"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-(--primary-glow) text-(--primary)">{items.length ? <SlidersHorizontal size={25} aria-hidden="true" /> : <Utensils size={25} aria-hidden="true" />}</span><h3 className="text-lg font-semibold">{items.length ? t('No matching dishes', 'រកមិនឃើញមុខម្ហូបដែលត្រូវគ្នា') : t('Your menu starts here', 'ម៉ឺនុយរបស់អ្នកចាប់ផ្តើមនៅទីនេះ')}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-(--text-secondary)">{items.length ? t('Try a different name, category or availability filter.', 'សូមសាកល្បងឈ្មោះ ប្រភេទ ឬតម្រងស្ថានភាពលក់ផ្សេង។') : t('Add your first item with a name, price and photo.', 'បន្ថែមមុខម្ហូបដំបូងរបស់អ្នក ជាមួយឈ្មោះ តម្លៃ និងរូបថត។')}</p><button disabled={busy} onClick={() => { if (items.length) clearFilters(); else openEditor(null) }} className="mt-5 rounded-lg bg-(--primary) px-5 py-3 text-xs font-semibold text-(--text-invert)">{items.length ? t('Clear filters', 'សម្អាតតម្រង') : t('Add your first menu item', 'បន្ថែមមុខម្ហូបដំបូង')}</button></div>}
      </div>
    </section>
  </div>
}
