'use client'

import { useState, type FormEvent } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, ChevronDown, LoaderCircle, UserPlus } from 'lucide-react'

const fieldClass = 'box-border h-12 w-full min-w-0 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3.5 py-0 text-base font-normal leading-normal text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] transition-colors hover:border-[var(--text-secondary)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary-glow)] sm:text-sm'
const labelClass = 'flex min-w-0 flex-col items-stretch gap-2 text-xs font-medium leading-5 text-[var(--text-secondary)]'

export function CreateUserForm({ canCreateAdmin = false, onCreated, onCancel, onBusyChange }: { canCreateAdmin?: boolean; onCreated?: () => void; onCancel?: () => void; onBusyChange?: (busy: boolean) => void }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setBusy(true)
    onBusyChange?.(true)
    const form = event.currentTarget
    const values = new FormData(form)
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(values)),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not create user')
      form.reset()
      setSuccess('Account created. Your staff member can now sign in.'); notify('success', 'Account created. Your staff member can now sign in.')
      router.refresh()
      onCreated?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create user')
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return (
    <form onSubmit={submit} aria-busy={busy} className="grid gap-5 rounded-2xl bg-[var(--bg-card)] p-5 sm:grid-cols-2 sm:p-6">
      <div className="flex items-start gap-3 pr-10 sm:col-span-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]">
          <UserPlus size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 id="create-user-heading" className="text-lg font-semibold">Create staff member</h2>
          <p id="create-user-description" className="mt-0.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            Create a secure account and choose what they can access.
          </p>
        </div>
      </div>

      <label className={labelClass}>
        Full name
        <input
          name="name"
          autoFocus
          type="text"
          autoComplete="name"
          placeholder="e.g. Dara Sok"
          required
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          required
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        Temporary password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          aria-describedby="create-user-password-help"
          placeholder="At least 8 characters"
          required
          className={fieldClass}
        />
        <span id="create-user-password-help" className="text-[11px] font-normal leading-relaxed">Share these credentials privately with your staff member.</span>
      </label>
      <label className={labelClass}>
        Workspace role
        <span className="relative block h-12">
          <select
            name="role"
            defaultValue="cashier"
            className={`${fieldClass} appearance-none pr-10!`}
          >
            <option value="cashier">Cashier — manage orders</option>
            <option value="chef">Chef — kitchen display</option>
            {canCreateAdmin && <option value="admin">Admin — full workspace access</option>}
          </select>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
          />
        </span>
      </label>

      {success && <p role="status" className="flex items-start gap-2 rounded-xl bg-[var(--fresh-glow)] p-3 text-sm text-[var(--fresh)] sm:col-span-2"><CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0" />{success}</p>}
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-[color-mix(in_srgb,var(--danger)_25%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3 text-sm text-[var(--danger)] sm:col-span-2">
          <AlertCircle size={17} className="shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-[var(--bg-border)] pt-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-end">
        {onCancel && <button type="button" disabled={busy} onClick={onCancel} className="rounded-xl border border-[var(--bg-border)] px-5 py-3 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]">Cancel</button>}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition-[filter] hover:brightness-110 disabled:cursor-wait sm:w-auto"
        >
          {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <UserPlus size={17} aria-hidden="true" />}
          {busy ? 'Creating account…' : 'Create staff member'}
        </button>
      </div>
    </form>
  )
}

