'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useConfirm } from '@/components/platform/PlatformUi'
import { collectFieldErrors } from '@/lib/form-validation'
import { optionLabel, type FormField, type FormState } from '@/lib/platform-schema'
import { useI18n } from '@/components/LanguageProvider'
import { Select, type SelectOption } from '@/components/Select'
import { DatePicker } from '@/components/DatePicker'
import { PasswordInput } from '@/components/PasswordInput'
import { notify } from '@/components/Toast'

/** Lets password managers fill the current password and suggest a new one (HTML autocomplete keywords, not secrets). */
// safe-anything:ignore secret.hardcoded-password
const passwordAutocomplete = (name: string) => (name.startsWith('current_') ? 'current-password' : 'new-password')

export function PlatformForm({ action, fields, values = {}, lookups = {}, label, disabled = false, tone = 'primary', confirmMessage, onSuccess }: {
  action: (state: FormState, data: FormData) => Promise<FormState>
  fields: FormField[]
  /** Runs after a successful save, e.g. to close the dialog the form is in. */
  onSuccess?: () => void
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
    const { errors: next, first } = collectFieldErrors(form, t)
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
    <fieldset disabled={pending || disabled} className="m-0 grid min-w-0 gap-5 border-0 p-0 disabled:opacity-60">
      {fields.map(field => offeringType === 'addon' && ['staff_limit', 'table_limit'].includes(field.name) ? <input key={field.name} type="hidden" name={field.name} value="1" /> : <label key={field.name} className="grid min-w-0 gap-1.5 text-sm font-semibold">{t(field.label)}
        {field.type === 'select' ? <FormSelect name={field.name} label={t(field.label)}
          initial={lookups[field.name] ? String(values[field.name] ?? '') : String(values[field.name] ?? field.options?.[0] ?? '')}
          placeholder={t(`Choose ${field.label.en.toLowerCase()}`, `ជ្រើសរើស${field.label.km}`)}
          options={lookups[field.name] ? lookups[field.name].map(row => ({ value: row.id, label: row.name })) : (field.options ?? []).map(option => ({ value: option, label: t(optionLabel(option)) }))}
          onChange={field.name === 'offering_type' ? setOfferingType : undefined} /> : field.type === 'date' ? <FormDate name={field.name} label={t(field.label)} initial={String(values[field.name] ?? '')} /> : field.type === 'textarea' ? <textarea name={field.name} defaultValue={String(values[field.name] ?? '')} required={field.required} maxLength={4000} rows={3} aria-invalid={errors[field.name] ? true : undefined} className={`${fieldClass} ${errors[field.name] ? 'border-(--danger)' : ''}`} /> : field.type === 'password' ?
          <PasswordInput name={field.name} required={field.required} minLength={8} maxLength={72} autoComplete={passwordAutocomplete(field.name)} aria-invalid={errors[field.name] ? true : undefined} className={`${fieldClass} ${errors[field.name] ? 'border-(--danger)' : ''}`} /> :
          <span className="relative block"><input name={field.name} type={field.type ?? 'text'} defaultValue={String(values[field.name] ?? '')} placeholder={field.placeholder ? t(field.placeholder) : undefined} required={field.required} min={field.min} max={field.max} step={['monthly_price', 'price'].includes(field.name) ? '0.01' : '1'} maxLength={field.type === 'number' ? undefined : 200} aria-invalid={errors[field.name] ? true : undefined} className={`${fieldClass} font-normal placeholder:text-(--text-secondary)/70 ${field.suffix ? 'pr-16' : ''} ${errors[field.name] ? 'border-(--danger)' : ''}`} />{field.suffix && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-sm font-normal text-(--text-secondary)">{t(field.suffix)}</span>}</span>}
        {field.hint && !errors[field.name] && <span className="text-xs font-normal leading-5 text-(--text-secondary)">{t(field.hint)}</span>}
        {errors[field.name] && <span role="alert" className="text-xs font-medium text-(--danger)">{errors[field.name]}</span>}
      </label>)}
      <button className={`mt-1 min-h-11 rounded-lg px-6 py-2 text-sm font-semibold transition-opacity hover:opacity-90 sm:min-w-44 sm:justify-self-start text-(--text-invert) ${tone === 'danger' ? 'bg-(--danger)' : 'bg-(--primary)'}`}>{pending ? (tone === 'danger' ? t('Working…', 'កំពុងដំណើរការ…') : t('Saving…', 'កំពុងរក្សាទុក…')) : label ?? t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ')}</button>
    </fieldset>
    <FormToast state={state} onSuccess={onSuccess} />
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

/** Shows the result of a save in the shared corner toast (components/Toast.tsx), above open dialogs. */
function FormToast({ state, onSuccess }: { state: FormState; onSuccess?: () => void }) {
  useEffect(() => {
    if (state.error) notify('error', state.error)
    else if (state.success) { notify('success', state.success); onSuccess?.() }
    // Only a new result should fire this, not a new onSuccess function on re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
  return null
}
