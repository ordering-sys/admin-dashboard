'use client'

import { useActionState, useState } from 'react'
import type { FormField, FormState } from '@/lib/platform-schema'

export function PlatformForm({ action, fields, values = {}, lookups = {}, label = 'Save changes', disabled = false, tone = 'primary', confirmMessage }: {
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
  const [state, submit, pending] = useActionState(action, {})
  const [offeringType, setOfferingType] = useState(String(values.offering_type ?? 'system'))
  const fieldClass = 'min-h-11 w-full rounded-lg border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-2 text-sm'
  return <form action={submit} onSubmit={confirmMessage ? event => { if (!window.confirm(confirmMessage)) event.preventDefault() } : undefined} className="grid gap-4">
    <fieldset disabled={pending || disabled} className="grid gap-4 disabled:opacity-60">
      {fields.map(field => offeringType === 'addon' && ['staff_limit', 'table_limit'].includes(field.name) ? <input key={field.name} type="hidden" name={field.name} value="1" /> : <label key={field.name} className="grid gap-1.5 text-xs font-semibold">{field.label}
        {field.type === 'select' ? <select name={field.name} defaultValue={String(values[field.name] ?? field.options?.[0] ?? '')} onChange={field.name === 'offering_type' ? event => setOfferingType(event.target.value) : undefined} required={field.required} className={fieldClass}>
          {lookups[field.name] ? <><option value="">Choose {field.label.toLowerCase()}</option>{lookups[field.name].map(row => <option value={row.id} key={row.id}>{row.name}</option>)}</> : field.options?.map(option => <option key={option} value={option}>{option.replaceAll('_', ' ')}</option>)}
        </select> : field.type === 'textarea' ? <textarea name={field.name} defaultValue={String(values[field.name] ?? '')} required={field.required} maxLength={4000} rows={3} className={fieldClass} /> :
          <input name={field.name} type={field.type ?? 'text'} defaultValue={String(values[field.name] ?? '')} required={field.required} min={field.min} max={field.max} step={['monthly_price', 'price'].includes(field.name) ? '0.01' : '1'} minLength={field.type === 'password' ? 8 : undefined} maxLength={field.type === 'password' ? 72 : field.type === 'number' ? undefined : 200} autoComplete={field.type === 'password' ? 'new-password' : undefined} className={fieldClass} />}
      </label>)}
      <button className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold text-[var(--text-invert)] ${tone === 'danger' ? 'bg-[var(--danger)]' : 'bg-[var(--primary)]'}`}>{pending ? (tone === 'danger' ? 'Deleting…' : 'Saving…') : label}</button>
    </fieldset>
    {state.error && <p role="alert" className="text-sm text-[var(--danger)]">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-[var(--fresh)]">{state.success}</p>}
  </form>
}
