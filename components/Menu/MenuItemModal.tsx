'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pencil, X, ImageIcon, AlertCircle, LoaderCircle, Save } from 'lucide-react'
import type { MenuItem } from '@/lib/types'
import ImageField from './ImageField'
import SugarSettings from './SugarSettings'

const fieldClass = 'w-full rounded-lg border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3 py-2.5 text-[var(--text-primary)] transition-[border-color,box-shadow] duration-150 focus:border-[var(--primary)]! focus:outline-none! focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]'
const inputClass = `${fieldClass} h-12`

type MenuItemModalProps = {
  item: MenuItem | null
  categories: string[]
  busy: boolean
  error: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}

export default function MenuItemModal({ item, categories, busy, error, onSubmit, onClose }: MenuItemModalProps) {
  const [category, setCategory] = useState(item?.category ?? '')
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby="menu-editor-heading" aria-describedby="menu-editor-description"
      onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
      onClick={event => { if (event.target === event.currentTarget && !busy) onClose() }}
      className="fixed inset-0 m-auto! max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-2xl overflow-y-auto rounded-2xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-[var(--bg-surface)] border-b border-[var(--bg-border)] px-5 py-5 sm:px-6"><div className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><Pencil size={20} aria-hidden="true" /></span><div><h2 id="menu-editor-heading" className="text-lg font-semibold">{item ? 'Edit menu item' : 'Add menu item'}</h2><p id="menu-editor-description" className="mt-1 text-xs text-[var(--text-secondary)]">{item ? 'Update the details your guests will see.' : 'Add the details, a photo and a little appetite appeal.'}</p></div></div><button type="button" disabled={busy} onClick={onClose} aria-label="Close menu editor" className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"><X size={20} /></button></div>
      <form key={item?.id ?? 'new'} onSubmit={onSubmit} className="rounded-none! border-0!">
        <fieldset disabled={busy} className="grid items-start gap-5 p-5 sm:grid-cols-2 sm:p-6">
          <legend className="sr-only">Menu item details</legend>
          <label className="flex flex-col gap-2!">English name<input name="name_en" autoFocus required maxLength={200} placeholder="e.g. Iced latte" defaultValue={item?.name_en ?? ''} className={inputClass} /></label>
          <label className="flex flex-col gap-2!">Khmer name<input name="name_km" lang="km" required maxLength={200} placeholder="ឈ្មោះមុខម្ហូប" defaultValue={item?.name_km ?? ''} className={inputClass} /></label>
          <div className="grid items-start gap-x-5 gap-y-2 sm:col-span-2 sm:grid-cols-2">
            <label className="flex flex-col gap-2!">Price (USD)<input name="price" type="number" required min="0" max="999999.99" step="0.01" placeholder="0.00" defaultValue={item?.price ?? ''} className={inputClass} /></label>
            <label className="flex flex-col gap-2! max-sm:mt-3">Category<input name="category" list="menu-categories" required maxLength={100} placeholder="e.g. Coffee, Tea, Desserts" value={category} onChange={event => setCategory(event.target.value)} className={inputClass} aria-describedby="menu-category-hint" /><datalist id="menu-categories">{categories.map(value => <option key={value} value={value} />)}</datalist></label>
            <p id="menu-category-hint" className="text-[11px] leading-relaxed text-[var(--text-secondary)] sm:col-start-2">Choose an existing category or type a new one. New categories appear after saving.</p>
          </div>
          <SugarSettings item={item} category={category} />
          <label className="flex flex-col gap-2! sm:col-span-2">Description <span className="text-[10px] font-normal text-[var(--text-secondary)]">Optional · help guests choose their favorite</span><textarea name="description" rows={3} maxLength={2000} placeholder="Ingredients, flavors or what makes it special…" defaultValue={item?.description ?? ''} className={`${fieldClass} min-h-28 resize-y`} /></label>
          <div className="border-t border-[var(--bg-border)] pt-5 sm:col-span-2"><h3 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold"><ImageIcon size={17} className="text-[var(--primary)]" aria-hidden="true" />Item photo</h3><ImageField initialUrl={item?.image_url} /></div>
          <label className="flex items-center gap-3 rounded-xl bg-[var(--fresh-glow)] p-4 sm:col-span-2"><input name="available" type="checkbox" defaultChecked={item?.available ?? true} /><span><span className="block font-semibold">Available to order</span><span className="mt-0.5 block text-xs font-normal text-[var(--text-secondary)]">Turn off to temporarily hide this item from the customer menu.</span></span></label>
        </fieldset>
        {error && <p role="alert" className="mx-5 mb-5 flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3 text-xs leading-relaxed text-[var(--danger)] sm:mx-6"><AlertCircle size={17} className="shrink-0" aria-hidden="true" />{error}</p>}
        <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-[var(--bg-border)] bg-[var(--bg-elevated)] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6"><button type="button" disabled={busy} onClick={onClose} className="rounded-lg border-[1px] border-[var(--bg-border)] px-5 py-3 text-xs font-medium hover:bg-[var(--bg-surface)]">Cancel</button><button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-3 text-xs font-semibold text-[var(--text-invert)]">{busy ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{busy ? 'Saving item…' : 'Save menu item'}</button></div>
      </form>
    </dialog>
  )
}
