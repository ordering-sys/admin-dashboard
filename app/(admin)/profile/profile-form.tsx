'use client'

import { useActionState, useEffect } from 'react'
import { LockKeyhole, Save, UserRound } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateProfile } from './actions'

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState(updateProfile, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])

  return <form action={action} className="profile-form space-y-7">
    <div className="space-y-5">
      <div>
        <label htmlFor="name" className="block text-sm font-semibold text-[var(--text-primary)]">Display name <span className="text-[var(--primary)]" aria-hidden="true">*</span></label>
        <p id="name-hint" className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">This name identifies you in your workspace.</p>
        <div className="relative mt-2.5">
          <UserRound size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input id="name" name="name" defaultValue={name} required maxLength={200} autoComplete="name" aria-describedby="name-hint" className="min-h-12 w-full rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] py-3 pl-11 pr-4 text-sm text-[var(--text-primary)] transition-colors hover:border-[var(--text-secondary)] focus:border-[var(--primary)]" />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-[var(--text-primary)]">Email address</label>
        <p id="email-hint" className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">Your sign-in email cannot be changed here.</p>
        <div className="relative mt-2.5">
          <LockKeyhole size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input id="email" type="email" value={email} readOnly aria-describedby="email-hint" className="min-h-12 w-full rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] py-3 pl-11 pr-4 text-sm text-[var(--text-secondary)]" />
        </div>
      </div>
    </div>
    <div className="flex flex-col gap-3 border-t border-[var(--bg-border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-[var(--text-secondary)]"><span className="text-[var(--primary)]" aria-hidden="true">*</span> Required field</p>
      <button type="submit" disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"><Save size={16} aria-hidden="true" />{pending ? 'Saving...' : 'Save changes'}</button>
    </div>
  </form>
}



