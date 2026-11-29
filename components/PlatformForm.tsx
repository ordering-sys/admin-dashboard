'use client'

import { useActionState, useState } from 'react'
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
  /** Asks the browser to confirm before submitting. */
  confirmMessage?: string
}) {
  const { t } = useI18n()
  const [state, submit, pending] = useActionState(action, {})
  const [offeringType, setOfferingType] = useState(String(values.offering_type ?? 'system'))
  const fieldClass = 'min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm'
  return <form action={submit} onSubmit={confirmMessage ? event => { if (!window.confirm(confirmMessage)) event.preventDefault() } : undefined} className="grid gap-4">
    <fieldset disabled={pending || disabled} className="grid gap-4 disabled:opacity-60">
      {fields.map(field => offeringType === 'addon' && ['staff_limit', 'table_limit'].includes(field.name) ? <input key={field.name} type="hidden" name={field.name} value="1" /> : <label key={field.name} className="grid gap-1.5 text-xs font-semibold">{t(field.label)}
        {field.type === 'select' ? <FormSelect name={field.name} label={t(field.label)}
          initial={lookups[field.name] ? String(values[field.name] ?? '') : String(values[field.name] ?? field.options?.[0] ?? '')}
          placeholder={t(`Choose ${field.label.en.toLowerCase()}`, `ជ្រើសរើស${field.label.km}`)}
          options={lookups[field.name] ? lookups[field.name].map(row => ({ value: row.id, label: row.name })) : (field.options ?? []).map(option => ({ value: option, label: t(optionLabel(option)) }))}
          onChange={field.name === 'offering_type' ? setOfferingType : undefined} /> : field.type === 'date' ? <FormDate name={field.name} label={t(field.label)} initial={String(values[field.name] ?? '')} /> : field.type === 'textarea' ? <textarea name={field.name} defaultValue={String(values[field.name] ?? '')} required={field.required} maxLength={4000} rows={3} className={fieldClass} /> :
          <input name={field.name} type={field.type ?? 'text'} defaultValue={String(values[field.name] ?? '')} required={field.required} min={field.min} max={field.max} step={['monthly_price', 'price'].includes(field.name) ? '0.01' : '1'} minLength={field.type === 'password' ? 8 : undefined} maxLength={field.type === 'password' ? 72 : field.type === 'number' ? undefined : 200} autoComplete={field.type === 'password' ? 'new-password' : undefined} className={fieldClass} />}
      </label>)}
      <button className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold text-(--text-invert) ${tone === 'danger' ? 'bg-(--danger)' : 'bg-(--primary)'}`}>{pending ? (tone === 'danger' ? t('Deleting…', 'កំពុងលុប…') : t('Saving…', 'កំពុងរក្សាទុក…')) : label ?? t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ')}</button>
    </fieldset>
    {state.error && <p role="alert" className="text-sm text-(--danger)">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-(--fresh)">{state.success}</p>}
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
