'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Pencil, X, ImageIcon, AlertCircle, LoaderCircle, Save } from 'lucide-react'
import type { MenuItem } from '@/lib/types'
import ImageField from './ImageField'
import SugarSettings from './SugarSettings'
import { categoryKey } from '@/lib/category'
import { collectFieldErrors } from '@/lib/form-validation'
import { useI18n } from '@/components/LanguageProvider'

const fieldClass = 'w-full rounded-lg border-[1px] border-(--bg-border) bg-(--bg-surface) px-4 py-2.5 text-(--text-primary) transition-[border-color,box-shadow] duration-150 focus:border-(--primary)! focus:outline-none! focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_18%,transparent)]'
const inputClass = `${fieldClass} h-12`

type MenuItemModalProps = {
  item: MenuItem | null
  categories: { category: string; category_km: string | null }[]
  /** False until MENU-CATEGORY-KHMER-SETUP.sql adds the Khmer category column. */
  categoryKhmerReady: boolean
  busy: boolean
  error: string
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClose: () => void
}

export default function MenuItemModal({ item, categories, categoryKhmerReady, busy, error, onSubmit, onClose }: MenuItemModalProps) {
  const { t } = useI18n()
  const [category, setCategory] = useState(item?.category ?? '')
  const [categoryKm, setCategoryKm] = useState(item?.category_km ?? '')
  // Picking an existing English category fills in its Khmer name (unless the owner typed one).
  function chooseCategory(value: string) {
    const previous = categories.find(entry => categoryKey(entry.category) === categoryKey(category))
    const match = categories.find(entry => categoryKey(entry.category) === categoryKey(value))
    setCategory(value)
    if (match?.category_km && (!categoryKm || categoryKm === previous?.category_km)) setCategoryKm(match.category_km)
  }
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const fieldError = (name: string) => fieldErrors[name] ? <span role="alert" className="text-xs font-medium text-(--danger)">{fieldErrors[name]}</span> : null
  function validateThenSubmit(event: FormEvent<HTMLFormElement>) {
    const { errors, first } = collectFieldErrors(event.currentTarget, t)
    setFieldErrors(errors)
    if (first) { event.preventDefault(); first.focus(); return }
    onSubmit(event)
  }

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
      className="menu-editor-sheet border-(--bg-border) bg-(--bg-surface) text-(--text-primary)">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-(--bg-border) bg-(--bg-card) px-5 py-5 sm:px-8 sm:py-6"><div className="flex items-center gap-3"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-(--primary-glow) text-(--primary)"><Pencil size={20} aria-hidden="true" /></span><div><h2 id="menu-editor-heading" className="text-xl font-semibold tracking-tight">{item ? t('Edit menu item', 'កែសម្រួលមុខម្ហូប') : t('Add menu item', 'បន្ថែមមុខម្ហូប')}</h2><p id="menu-editor-description" className="mt-1 text-xs text-(--text-secondary)">{item ? t('Update the details your guests will see.', 'ធ្វើបច្ចុប្បន្នភាពព័ត៌មានដែលភ្ញៀវនឹងឃើញ។') : t('Add the details, a photo and a little appetite appeal.', 'បន្ថែមព័ត៌មាន រូបថត និងភាពទាក់ទាញបន្តិច។')}</p></div></div><button type="button" disabled={busy} onClick={onClose} aria-label={t('Close menu editor', 'បិទកម្មវិធីកែម៉ឺនុយ')} className="grid size-11 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated)"><X size={20} /></button></div>
      <form key={item?.id ?? 'new'} noValidate onSubmit={validateThenSubmit} onInput={event => { const name = (event.target as HTMLInputElement).name; if (fieldErrors[name]) setFieldErrors(prev => { const next = { ...prev }; delete next[name]; return next }) }} className="rounded-none! border-0!">
        <fieldset disabled={busy} className="menu-editor-fields grid items-start gap-x-5 gap-y-6 p-5 sm:grid-cols-2 sm:px-8 sm:py-7">
          <legend className="sr-only">{t('Menu item details', 'ព័ត៌មានមុខម្ហូប')}</legend>
          <label className="flex flex-col gap-2!">{t('English name', 'ឈ្មោះជាភាសាអង់គ្លេស')}<input name="name_en" lang="en" autoFocus required maxLength={200} placeholder={t('e.g. Iced latte', 'ឧ. Iced latte')} defaultValue={item?.name_en ?? ''} className={inputClass} />{fieldError('name_en')}</label>
          <label className="flex flex-col gap-2!">{t('Khmer name', 'ឈ្មោះជាភាសាខ្មែរ')}<input name="name_km" lang="km" required maxLength={200} placeholder="ឈ្មោះមុខម្ហូប" defaultValue={item?.name_km ?? ''} className={inputClass} />{fieldError('name_km')}</label>
          <label className="flex flex-col gap-2! sm:col-span-2 sm:max-w-[calc(50%-10px)]">{t('Price (USD)', 'តម្លៃ (USD)')}<input name="price" type="number" required min="0" max="999999.99" step="0.01" placeholder="0.00" defaultValue={item?.price ?? ''} className={inputClass} />{fieldError('price')}</label>
          <div className="grid items-start gap-x-5 gap-y-2 sm:col-span-2 sm:grid-cols-2">
            <label className="flex flex-col gap-2!">{t('Category (English)', 'ប្រភេទ (អង់គ្លេស)')}<input name="category" lang="en" list="menu-categories" required maxLength={100} placeholder={t('e.g. Coffee, Drink, Dessert', 'ឧ. Coffee, Drink, Dessert')} value={category} onChange={event => chooseCategory(event.target.value)} className={inputClass} aria-describedby="menu-category-hint" /><datalist id="menu-categories">{categories.map(entry => <option key={entry.category} value={entry.category}>{entry.category_km ?? ''}</option>)}</datalist></label>
            <label className="flex flex-col gap-2! max-sm:mt-3">{t('Category (Khmer)', 'ប្រភេទ (ខ្មែរ)')}<input name="category_km" lang="km" maxLength={100} placeholder={t('e.g. កាហ្វេ — optional', 'ឧ. កាហ្វេ — ស្រេចចិត្ត')} value={categoryKm} onChange={event => setCategoryKm(event.target.value)} disabled={!categoryKhmerReady} className={`${inputClass} disabled:cursor-not-allowed disabled:opacity-50`} aria-describedby="menu-category-hint" />{fieldError('category')}</label>
            <p id="menu-category-hint" className="text-[11px] leading-relaxed text-(--text-secondary) sm:col-span-2">{categoryKhmerReady
              ? t('Choose an existing category or enter a new one. Guests see the Khmer name when they read in Khmer; it applies to every item in this category.', 'ជ្រើសរើសប្រភេទដែលមានស្រាប់ ឬបញ្ចូលប្រភេទថ្មី។ ភ្ញៀវឃើញឈ្មោះខ្មែរពេលអានជាភាសាខ្មែរ ហើយវាអនុវត្តចំពោះមុខម្ហូបទាំងអស់ក្នុងប្រភេទនេះ។')
              : t('Choose an existing category or enter a new one. Khmer category names are available after the database update (MENU-CATEGORY-KHMER-SETUP.sql).', 'ជ្រើសរើសប្រភេទដែលមានស្រាប់ ឬបញ្ចូលប្រភេទថ្មី។ ឈ្មោះប្រភេទជាភាសាខ្មែរអាចប្រើបានបន្ទាប់ពីធ្វើបច្ចុប្បន្នភាពមូលដ្ឋានទិន្នន័យ (MENU-CATEGORY-KHMER-SETUP.sql)។')}</p>
          </div>
          <SugarSettings item={item} category={category} />
          <label className="flex flex-col gap-2! sm:col-span-2">{t('Description', 'ការពិពណ៌នា')} <span className="text-[10px] font-normal text-(--text-secondary)">{t('Optional · help guests choose their favorite', 'ស្រេចចិត្ត · ជួយភ្ញៀវជ្រើសរើសមុខដែលចូលចិត្ត')}</span><textarea name="description" rows={3} maxLength={2000} placeholder={t('Ingredients, flavors or what makes it special…', 'គ្រឿងផ្សំ រសជាតិ ឬអ្វីដែលធ្វើឱ្យវាពិសេស…')} defaultValue={item?.description ?? ''} className={`${fieldClass} min-h-28 resize-y`} /></label>
          <div className="rounded-2xl border border-(--bg-border) bg-(--bg-elevated) p-4 sm:col-span-2 sm:p-5"><h3 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold"><ImageIcon size={17} className="text-(--primary)" aria-hidden="true" />{t('Item photo', 'រូបថតមុខម្ហូប')}</h3><ImageField initialUrl={item?.image_url} /></div>
          <label className="flex items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--fresh)_20%,var(--bg-border))] bg-(--fresh-glow) p-4 sm:col-span-2"><input name="available" type="checkbox" defaultChecked={item?.available ?? true} /><span><span className="block font-semibold">{t('Available to order', 'អាចកុម្ម៉ង់បាន')}</span><span className="mt-0.5 block text-xs font-normal text-(--text-secondary)">{t('Turn off to temporarily hide this item from the customer menu.', 'បិទ ដើម្បីលាក់មុខម្ហូបនេះពីម៉ឺនុយភ្ញៀវជាបណ្តោះអាសន្ន។')}</span></span></label>
        </fieldset>
        {error && <p role="alert" className="mx-5 mb-5 flex items-start gap-2 rounded-lg bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3 text-xs leading-relaxed text-(--danger) sm:mx-6"><AlertCircle size={17} className="shrink-0" aria-hidden="true" />{error}</p>}
        <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-3 border-t border-(--bg-border) bg-(--bg-card) px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8"><button type="button" disabled={busy} onClick={onClose} className="rounded-xl border-[1px] border-(--bg-border) px-5 py-3 text-sm font-medium hover:bg-(--bg-surface)">{t('Cancel', 'បោះបង់')}</button><button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert)">{busy ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{busy ? t('Saving item…', 'កំពុងរក្សាទុក…') : t('Save menu item', 'រក្សាទុកមុខម្ហូប')}</button></div>
      </form>
    </dialog>
  )
}
