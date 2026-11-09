'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Utensils, Plus, Search, SlidersHorizontal, Pencil, Trash2, RotateCcw, LayoutGrid, List } from 'lucide-react'
import type { MenuItem } from '@/lib/types'
import { saveMenuItem, deleteMenuItem, setMenuAvailability } from '@/types/menu/actions'
import { notify } from '@/components/Toast'
import MenuItemModal from './MenuItemModal'
import { AvailabilityFilter } from './AvailabilityFilter'


export default function MenuClient({ items, restaurantName, sugarSetupNeeded = false }: { items: MenuItem[]; restaurantName: string; sugarSetupNeeded?: boolean }) {
  const router = useRouter()
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availability, setAvailability] = useState('all')
  const [editing, setEditing] = useState<MenuItem | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [, setMessage] = useState('')
  const usedCategories = [...new Set(items.map(item => item.category))]
  const categories = [...new Set(['Coffee', ...usedCategories])].sort()
  const visible = items.filter(item =>
    `${item.name_en} ${item.name_km}`.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!category || item.category === category) &&
    (availability === 'all' || item.available === (availability === 'available'))
  )
  const filtered = Boolean(search || category || availability !== 'all')

  async function mutate(action: () => Promise<{ error?: string; success?: boolean }>, success: string, close = false) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await action()
      if (result.error) { setError(result.error); if (!close) notify('error', result.error); return }
      if (close) setEditing(undefined)
      notify('success', success)
      router.refresh()
    } catch {
      setError('Could not reach the server. Please try again.'); if (!close) notify('error', 'Could not reach the server. Please try again.')
    } finally { setBusy(false) }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void mutate(() => saveMenuItem(editing?.id ?? null, form), editing ? 'Menu item updated.' : 'Menu item created.', true)
  }

  function openEditor(item: MenuItem | null) {
    setEditing(item)
    setError('')
    setMessage('')
  }

  function clearFilters() { setSearch(''); setCategory(''); setAvailability('all') }

  return <div className="mx-auto max-w-7xl space-y-6 text-[var(--text-primary)]">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-semibold tracking-tight">Menu items</h1><p className="mt-2 text-sm text-[var(--text-secondary)]">Browse and manage the menu for {restaurantName}.</p></div>
      <button disabled={busy} onClick={() => openEditor(null)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition-opacity hover:opacity-90"><Plus size={18} aria-hidden="true" />Add menu item</button>
    </header>
    {sugarSetupNeeded && <p role="status" className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] p-4 text-sm leading-relaxed text-[var(--text-secondary)]">Menu items are loaded, but sugar choices are unavailable until the database migration is applied. Run <code className="font-semibold text-[var(--text-primary)]">SUGAR-LEVEL-SETUP.sql</code> in the shared Supabase SQL Editor.</p>}
    {editing !== undefined && <MenuItemModal key={editing?.id ?? 'new'} item={editing} categories={categories} busy={busy} error={error} onSubmit={submit} onClose={() => { if (!busy) { setEditing(undefined); setError('') } }} />}
    <section aria-labelledby="menu-list-heading" className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
      <div className="grid gap-3 border-b border-[var(--bg-border)] p-4 sm:grid-cols-[minmax(0,1fr)_minmax(150px,200px)] sm:p-5">
        <label className="relative block"><span className="sr-only">Search menu</span><Search size={18} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search menu items" className="w-full pl-11!" /></label>
        <AvailabilityFilter value={availability} onChange={setAvailability} />
      </div>
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
          {[{ value: '', label: 'All items' }, ...usedCategories.sort().map(value => ({ value, label: value }))].map(option => <button type="button" key={option.value} aria-pressed={category === option.value} onClick={() => setCategory(option.value)} className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors ${category === option.value ? 'bg-[var(--primary)] text-[var(--text-invert)]' : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>{option.label}</button>)}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><h2 id="menu-list-heading" className="text-sm font-semibold">Your menu <span className="ml-1 font-normal text-[var(--text-secondary)]">({visible.length})</span></h2><div className="flex items-center gap-2">{filtered && <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)]"><RotateCcw size={14} aria-hidden="true" />Clear filters</button>}<div role="group" aria-label="Menu layout" className="flex rounded-lg border border-[var(--bg-border)] bg-[var(--bg-elevated)] p-1">{([{ value: 'grid', label: 'Grid view', icon: LayoutGrid }, { value: 'list', label: 'List view', icon: List }] as const).map(({ value, label, icon: Icon }) => <button type="button" key={value} aria-label={label} title={label} aria-pressed={view === value} onClick={() => setView(value)} className={`grid h-10 w-10 min-h-10! min-w-10! place-items-center rounded-md transition-colors ${view === value ? 'bg-[var(--bg-card)] text-[var(--primary)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}><Icon size={17} aria-hidden="true" /></button>)}</div></div></div>
        {visible.length ? <ul aria-label="Menu items" className={`mt-4 grid gap-3 ${view === 'grid' ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5' : 'grid-cols-1'}`}>
          {visible.map(item => <li key={item.id} className={`flex min-w-0 overflow-hidden rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] transition-shadow hover:shadow-[var(--shadow)] ${view === 'list' ? 'flex-row' : 'flex-col'}`}>
            <div className={`relative grid h-28 shrink-0 place-items-center overflow-hidden bg-[var(--bg-elevated)] text-[var(--text-secondary)] ${view === 'list' ? 'h-auto min-h-32 w-24 sm:w-32' : ''}`}><Utensils size={30} aria-hidden="true" />{item.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" onError={event => { event.currentTarget.style.display = 'none' }} />
            )}<span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[10px] font-semibold ${item.available ? 'bg-white text-[var(--fresh)]' : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'}`}>{item.available ? 'Available' : 'Unavailable'}</span></div>
            <div className="flex min-w-0 flex-1 flex-col p-3"><div className="mt-1 flex items-start justify-between gap-2"><h3 className="min-w-0 break-words text-sm font-semibold">{item.name_en}</h3><p className="shrink-0 text-sm font-semibold tabular-nums text-[var(--primary)]">${Number(item.price).toFixed(2)}</p></div>{item.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-[var(--text-secondary)]">{item.description}</p>}
              <div className="mt-auto flex items-center gap-0 border-t border-[var(--bg-border)] pt-2"><button disabled={busy} aria-label={'Toggle availability for ' + item.name_en} aria-pressed={item.available} onClick={() => void mutate(() => setMenuAvailability(item.id, !item.available), 'Availability updated.')} className="mr-auto inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]"><span data-available={item.available} className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-[var(--bg-border)] transition-colors data-[available=true]:bg-[var(--fresh)]"><span data-available={item.available} className="absolute left-0.5 size-4 rounded-full bg-white shadow-sm transition-transform data-[available=true]:translate-x-4 motion-reduce:transition-none" /></span>{item.available ? 'On' : 'Off'}</button><button disabled={busy} aria-label={'Edit ' + item.name_en} title="Edit item" onClick={() => openEditor(item)} className="grid place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--primary-glow)] hover:text-[var(--primary)]"><Pencil size={16} aria-hidden="true" /></button><button disabled={busy} aria-label={'Delete ' + item.name_en} title="Delete item" onClick={() => { if (window.confirm('Delete "' + item.name_en + '"? This cannot be undone. You can mark it unavailable instead.')) void mutate(() => deleteMenuItem(item.id), 'Menu item deleted.') }} className="grid place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] hover:text-[var(--danger)]"><Trash2 size={16} aria-hidden="true" /></button></div>
            </div>
          </li>)}
        </ul> : <div className="px-6 py-14 text-center"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[var(--primary-glow)] text-[var(--primary)]">{items.length ? <SlidersHorizontal size={25} aria-hidden="true" /> : <Utensils size={25} aria-hidden="true" />}</span><h3 className="text-lg font-semibold">{items.length ? 'No matching dishes' : 'Your menu starts here'}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">{items.length ? 'Try a different name, category or availability filter.' : 'Add your first item with a name, price and photo.'}</p><button disabled={busy} onClick={() => { if (items.length) clearFilters(); else openEditor(null) }} className="mt-5 rounded-lg bg-[var(--primary)] px-5 py-3 text-xs font-semibold text-[var(--text-invert)]">{items.length ? 'Clear filters' : 'Add your first menu item'}</button></div>}
      </div>
    </section>
  </div>
}
