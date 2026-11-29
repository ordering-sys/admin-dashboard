'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { useConfirm } from '@/components/platform/PlatformUi'
import { optionLabel, type FormField, type FormState } from '@/lib/platform-schema'
import { useI18n } from '@/components/LanguageProvider'
import { Select, type SelectOption } from '@/components/Select'
import { DatePicker } from '@/components/DatePicker'

export function PlatformForm({ action, fields, values = {}, lookups = {}, label, disabled = false, tone = 'primary', confirmMessage }: {
  action: (state: FormState, data: FormData) => Promise<FormState>
  fields: FormField[]
  values?: Record<string, string | number | boolean | null>
  lookups?: Record<string, { id: string; name: string }[]>
  label?: string
  disabled?: boolean
  /** danger = red button for destructive actions. */
  tone?: 'primary' | 'danger'
  /** Asks for confirmation in a styled dialog before submitting. */
  confirmMessage?: string
}) {
  const { t } = useI18n()
  const [state, submit, pending] = useActionState(action, {})
  const [offeringType, setOfferingType] = useState(String(values.offering_type ?? 'system'))
  const [ask, confirmDialog] = useConfirm()
  // Set once the person confirms, so the re-submitted form passes straight through.
  const confirmed = useRef(false)
  // Our own inline messages replace the browser's validation bubbles.
  const [errors, setErrors] = useState<Record<string, string>>({})
  const validate = (form: HTMLFormElement) => {
    const next: Record<string, string> = {}
    let first: HTMLElement | null = null
    for (const el of Array.from(form.elements)) {
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.name || el.type === 'hidden' || el.validity.valid) continue
      const v = el.validity
      next[el.name] = v.valueMissing ? t('This field is required.', 'ត្រូវបំពេញប្រអប់នេះ។')
        : v.tooShort ? t(`Use at least ${el.minLength} characters.`, `សូមប្រើយ៉ាងហោចណាស់ ${el.minLength} តួអក្សរ។`)
        : v.typeMismatch ? t('Enter a valid email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលត្រឹមត្រូវ។')
        : v.rangeUnderflow || v.rangeOverflow ? t('This number is out of range.', 'លេខនេះលើសដែនកំណត់។')
        : t('Check this value.', 'សូមពិនិត្យតម្លៃនេះ។')
      first ??= el
    }
    setErrors(next)
    first?.focus()
    return !first
  }
  const fieldClass = 'min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm'
  return <form action={submit} noValidate onInput={event => {
    const name = (event.target as HTMLInputElement).name
    if (errors[name]) setErrors(prev => { const next = { ...prev }; delete next[name]; return next })
  }} onSubmit={event => {
    if (confirmed.current) { confirmed.current = false; return }
    const form = event.currentTarget
    if (!validate(form)) { event.preventDefault(); return }
    if (!confirmMessage) return
    event.preventDefault()
    void ask({
      title: tone === 'danger' ? t('Are you sure?', 'តើអ្នកប្រាកដទេ?') : t('Please confirm', 'សូមបញ្ជាក់'),
      message: confirmMessage, confirmLabel: label ?? t('Confirm', 'បញ្ជាក់'), tone: tone === 'danger' ? 'danger' : 'primary',
    }).then(ok => { if (ok) { confirmed.current = true; form.requestSubmit() } })
  }} className="grid gap-4">
    <fieldset disabled={pending || disabled} className="grid gap-4 disabled:opacity-60">
      {fields.map(field => offeringType === 'addon' && ['staff_limit', 'table_limit'].includes(field.name) ? <input key={field.name} type="hidden" name={field.name} value="1" /> : <label key={field.name} className="grid gap-1.5 text-xs font-semibold">{t(field.label)}
        {field.type === 'select' ? <FormSelect name={field.name} label={t(field.label)}
          initial={lookups[field.name] ? String(values[field.name] ?? '') : String(values[field.name] ?? field.options?.[0] ?? '')}
          placeholder={t(`Choose ${field.label.en.toLowerCase()}`, `ជ្រើសរើស${field.label.km}`)}
          options={lookups[field.name] ? lookups[field.name].map(row => ({ value: row.id, label: row.name })) : (field.options ?? []).map(option => ({ value: option, label: t(optionLabel(option)) }))}
          onChange={field.name === 'offering_type' ? setOfferingType : undefined} /> : field.type === 'date' ? <FormDate name={field.name} label={t(field.label)} initial={String(values[field.name] ?? '')} /> : field.type === 'textarea' ? <textarea name={field.name} defaultValue={String(values[field.name] ?? '')} required={field.required} maxLength={4000} rows={3} aria-invalid={errors[field.name] ? true : undefined} className={`${fieldClass} ${errors[field.name] ? 'border-(--danger)' : ''}`} /> :
          <input name={field.name} type={field.type ?? 'text'} defaultValue={String(values[field.name] ?? '')} required={field.required} min={field.min} max={field.max} step={['monthly_price', 'price'].includes(field.name) ? '0.01' : '1'} minLength={field.type === 'password' ? 8 : undefined} maxLength={field.type === 'password' ? 72 : field.type === 'number' ? undefined : 200} autoComplete={field.type === 'password' ? 'new-password' : undefined} aria-invalid={errors[field.name] ? true : undefined} className={`${fieldClass} ${errors[field.name] ? 'border-(--danger)' : ''}`} />}
        {errors[field.name] && <span role="alert" className="text-xs font-medium text-(--danger)">{errors[field.name]}</span>}
      </label>)}
      <button className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold text-(--text-invert) ${tone === 'danger' ? 'bg-(--danger)' : 'bg-(--primary)'}`}>{pending ? (tone === 'danger' ? t('Working…', 'កំពុងដំណើរការ…') : t('Saving…', 'កំពុងរក្សាទុក…')) : label ?? t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ')}</button>
    </fieldset>
    <FormToast state={state} />
    {confirmDialog}
  </form>
}

/** Admin-styled dropdown that posts its value with the form, like the native select it replaces. */
function FormSelect({ name, label, initial, placeholder, options, onChange }: {
  name: string; label: string; initial: string; placeholder: string
  options: SelectOption<string>[]; onChange?: (value: string) => void
}) {
  const [value, setValue] = useState(initial)
  return <Select name={name} label={label} placeholder={placeholder} options={options}
    value={value || null} onChange={next => { setValue(next); onChange?.(next) }} />
}

/** Admin calendar in place of the native date input; renewal shortcuts suit billing period ends. */
function FormDate({ name, label, initial }: { name: string; label: string; initial: string }) {
  const [value, setValue] = useState(initial.slice(0, 10))
  return <DatePicker name={name} label={label} value={value} onChange={setValue} shortcuts />
}

/**
 * Shows the result of a save as a toast. It uses the popover top layer so it
 * stays visible above an open modal dialog, and closes itself after a few seconds.
 */
function FormToast({ state }: { state: FormState }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!state.error && !state.success) return
    const el = ref.current
    if (el && !el.matches(':popover-open')) el.showPopover?.()
    const timer = window.setTimeout(() => { if (el?.matches(':popover-open')) el.hidePopover() }, state.error ? 7000 : 4000)
    return () => window.clearTimeout(timer)
  }, [state])
  const error = Boolean(state.error)
  return <div ref={ref} popover="manual" role={error ? 'alert' : 'status'}
    className={`fixed inset-auto bottom-6 left-1/2 m-0 w-[min(92%,420px)] -translate-x-1/2 rounded-xl border bg-(--bg-surface) p-0 text-(--text-primary) shadow-xl ${error ? 'border-(--danger)/40' : 'border-(--fresh)/40'}`}>
    <div className="flex items-start gap-3 px-4 py-3">
      <span className={`mt-0.5 shrink-0 ${error ? 'text-(--danger)' : 'text-(--fresh)'}`}>{error ? <CircleAlert size={18} aria-hidden /> : <CircleCheck size={18} aria-hidden />}</span>
      <p className="min-w-0 flex-1 text-sm leading-5">{state.error ?? state.success}</p>
      <button type="button" onClick={() => ref.current?.hidePopover()} aria-label={t('Dismiss', 'បិទ')} className="shrink-0 rounded-md p-0.5 text-(--text-secondary) hover:text-(--text-primary)"><X size={16} /></button>
    </div>
  </div>
}
