'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Utensils, Plus, Search, SlidersHorizontal, Layers3, Check, X, Pencil, Trash2, AlertCircle, RotateCcw } from 'lucide-react'
import type { MenuItem } from '@/lib/types'
import { saveMenuItem, deleteMenuItem, setMenuAvailability } from '@/types/menu/actions'
import MenuItemModal from './MenuItemModal'

const fieldClass = 'w-full rounded-lg border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3 py-2.5 text-[var(--text-primary)]'

export default function MenuClient({ items, restaurantName, sugarSetupNeeded = false }: { items: MenuItem[]; restaurantName: string; sugarSetupNeeded?: boolean }) {
  const router = useRouter()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [availability, setAvailability] = useState('all')
  const [editing, setEditing] = useState<MenuItem | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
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
      if (result.error) { setError(result.error); return }
      if (close) setEditing(undefined)
      setMessage(success)
      router.refresh()
    } catch {
      setError('Could not reach the server. Please try again.')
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
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div><span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-[var(--primary)]"><Utensils size={14} aria-hidden="true" /> {restaurantName}</span><h1 className="mt-2 text-3xl font-semibold tracking-tight">Menu items</h1><p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">Manage menu items for {restaurantName}.</p></div>
      <button disabled={busy} onClick={() => openEditor(null)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition-[filter] hover:brightness-110"><Plus size={18} aria-hidden="true" />Add menu item</button>
    </header>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[{ label: 'Total menu items', value: items.length, icon: Utensils, accent: 'amber' }, { label: 'Available to order', value: items.filter(item => item.available).length, icon: Check, accent: 'mint' }, { label: 'Menu categories', value: usedCategories.length, icon: Layers3, accent: 'amber' }].map(({ label, value, icon: Icon, accent }) => <div key={label} className="flex items-center gap-3 rounded-xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] p-4"><span data-accent={accent} className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)] data-[accent=mint]:bg-[var(--fresh-glow)] data-[accent=mint]:text-[var(--fresh)]"><Icon size={19} aria-hidden="true" /></span><div><p className="text-xs text-[var(--text-secondary)]">{label}</p><p className="mt-0.5 text-xl font-semibold tabular-nums">{value}</p></div></div>)}
    </div>

    {error && editing === undefined && <div role="alert" className="flex items-center gap-3 rounded-xl bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-4 text-sm text-[var(--danger)]"><AlertCircle size={18} className="shrink-0" aria-hidden="true" /><p className="flex-1">{error}</p><button onClick={() => setError('')} aria-label="Dismiss error" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--bg-elevated)]"><X size={18} /></button></div>}
    {sugarSetupNeeded && <p role="status" className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] p-4 text-sm leading-relaxed text-[var(--text-secondary)]">Menu items are loaded, but sugar choices are unavailable until the database migration is applied. Run <code className="font-semibold text-[var(--text-primary)]">SUGAR-LEVEL-SETUP.sql</code> in the shared Supabase SQL Editor.</p>}
    {message && <div role="status" className="flex items-center gap-3 rounded-xl bg-[var(--fresh-glow)] p-4 text-sm text-[var(--fresh)]"><Check size={18} className="shrink-0" aria-hidden="true" /><p className="flex-1">{message}</p><button onClick={() => setMessage('')} aria-label="Dismiss success message" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-[var(--bg-elevated)]"><X size={18} /></button></div>}

    {editing !== undefined && <MenuItemModal key={editing?.id ?? 'new'} item={editing} categories={categories} busy={busy} error={error} onSubmit={submit} onClose={() => { if (!busy) { setEditing(undefined); setError('') } }} />}

    <section aria-labelledby="menu-list-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h2 id="menu-list-heading" className="text-lg font-semibold">Your menu <span className="ml-1 text-sm font-normal text-[var(--text-secondary)]">({visible.length})</span></h2>{filtered && <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--primary)]"><RotateCcw size={14} aria-hidden="true" />Clear filters</button>}</div>
      <div className="grid gap-3 rounded-xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <label className="grid gap-2 text-xs sm:col-span-2 lg:col-span-1">Search menu<div className="relative"><Search size={17} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[var(--text-secondary)]" aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="English or Khmer name…" className="w-full pl-10!" /></div></label>
        <label className="grid gap-2 text-xs">Category<select value={category} onChange={event => setCategory(event.target.value)} className={fieldClass}><option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="grid gap-2 text-xs">Availability<select value={availability} onChange={event => setAvailability(event.target.value)} className={fieldClass}><option value="all">All items</option><option value="available">Available</option><option value="unavailable">Unavailable</option></select></label>
      </div>

      <div className="overflow-hidden rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-card)]">
        <div aria-hidden="true" className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_145px_96px] items-center gap-4 border-b border-[var(--bg-border)] bg-[var(--bg-elevated)] px-5 py-3 text-[9px] font-semibold uppercase tracking-widest text-[var(--text-secondary)] xl:grid"><span>Menu item</span><span>Category</span><span>Price</span><span>Availability</span><span className="text-right">Actions</span></div>
        <ul aria-label="Menu items" className="divide-y divide-[var(--bg-border)]">
          {visible.map(item => <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 p-5 transition-colors hover:bg-[var(--bg-hover)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_145px_96px]">
            <div className="col-span-2 flex min-w-0 items-center gap-3 xl:col-span-1"><span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><Utensils size={22} aria-hidden="true" />{item.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={item.image_url} src={item.image_url} alt="" width={56} height={56} loading="lazy" className="absolute inset-0 size-full object-cover" onError={event => { event.currentTarget.style.display = 'none' }} />
            )}</span><div className="min-w-0"><h3 className="break-words text-sm font-semibold leading-relaxed">{item.name_en}</h3><p lang="km" className="break-words text-xs leading-relaxed text-[var(--text-secondary)]">{item.name_km}</p>{item.sugar_levels?.length ? <p className="mt-1 text-[10px] font-medium leading-relaxed text-[var(--primary)]" aria-label={`Sugar selection enabled. Allowed levels: ${item.sugar_levels.join('%, ')}%. Default: ${item.default_sugar_level ?? 'not set'}%.`}>Sugar: {item.sugar_levels.join('%, ')}% <span className="text-[var(--text-secondary)]">· Default {item.default_sugar_level ?? '—'}%</span></p> : null}{item.description && <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-secondary)]" title={item.description}>{item.description}</p>}</div></div>
            <div className="min-w-0"><span className="sr-only">Category: </span><span className="inline-block max-w-full break-words rounded-md border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] px-2 py-1 text-[10px] text-[var(--text-secondary)]">{item.category}</span></div>
            <p className="text-right text-sm font-semibold tabular-nums xl:text-left"><span className="sr-only">Price: </span>${Number(item.price).toFixed(2)}</p>
            <div><button disabled={busy} aria-label={'Toggle availability for ' + item.name_en} aria-pressed={item.available} onClick={() => void mutate(() => setMenuAvailability(item.id, !item.available), 'Availability updated.')} className="inline-flex items-center gap-2 rounded-lg py-1 text-[11px] font-medium text-[var(--text-secondary)]"><span data-available={item.available} className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full bg-[var(--bg-border)] transition-colors data-[available=true]:bg-[var(--fresh)]"><span data-available={item.available} className="absolute left-0.5 size-4 rounded-full bg-[#ffffff] shadow-sm transition-transform data-[available=true]:translate-x-4 motion-reduce:transition-none" /></span>{item.available ? 'Available' : 'Unavailable'}</button></div>
            <div className="flex items-center justify-end gap-2"><button disabled={busy} aria-label={'Edit ' + item.name_en} title="Edit item" onClick={() => openEditor(item)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border-[1px] border-[var(--bg-border)] px-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--primary-glow)] hover:text-[var(--primary)]"><Pencil size={16} aria-hidden="true" /><span className="hidden sm:inline xl:sr-only">Edit</span></button><button disabled={busy} aria-label={'Delete ' + item.name_en} title="Delete item" onClick={() => { if (window.confirm('Delete "' + item.name_en + '"? This cannot be undone. You can mark it unavailable instead.')) void mutate(() => deleteMenuItem(item.id), 'Menu item deleted.', editing?.id === item.id) }} className="inline-flex items-center justify-center gap-1.5 rounded-lg border-[1px] border-[var(--bg-border)] px-2 text-xs text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] hover:text-[var(--danger)]"><Trash2 size={16} aria-hidden="true" /><span className="sr-only">Delete</span></button></div>
          </li>)}
        </ul>
        {!visible.length && <div className="px-6 py-14 text-center"><span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-[var(--primary-glow)] text-[var(--primary)]">{items.length ? <SlidersHorizontal size={25} aria-hidden="true" /> : <Utensils size={25} aria-hidden="true" />}</span><h3 className="text-lg font-semibold">{items.length ? 'No matching dishes' : 'Your menu starts here'}</h3><p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-secondary)]">{items.length ? 'Try a different name, category or availability filter.' : 'Add your first item with a name, price and photo for your guests to discover.'}</p><button disabled={busy} onClick={() => { if (items.length) clearFilters(); else openEditor(null) }} className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-3 text-xs font-semibold text-[var(--text-invert)]">{items.length ? 'Clear filters' : 'Add your first menu item'}</button></div>}
      </div>
    </section>
  </div>
}
