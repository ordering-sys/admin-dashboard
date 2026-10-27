'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { UserPlus, X } from 'lucide-react'

const fieldClass = 'min-h-11 w-full rounded-lg border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--primary)]'

export function CreateUserForm({ canCreateAdmin }: { canCreateAdmin: boolean }) {
  const router = useRouter()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    const dialog = dialogRef.current
    const trigger = triggerRef.current
    const previousOverflow = document.body.style.overflow
    dialog?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = previousOverflow
      trigger?.focus()
    }
  }, [open])

  function close() {
    if (!busy) {
      setOpen(false)
      setError('')
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setBusy(true)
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
      setOpen(false)
      setSuccess('Team member added successfully.')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create user')
    } finally {
      setBusy(false)
    }
  }

  return <div className="flex flex-wrap items-center gap-3">
    {success && <p role="status" className="text-sm text-[var(--fresh)]">{success}</p>}
    <button ref={triggerRef} type="button" onClick={() => { setSuccess(''); setOpen(true) }} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--text-invert)] transition hover:brightness-110"><UserPlus size={17} aria-hidden="true" /> Create user</button>
    {open && <dialog ref={dialogRef} aria-labelledby="create-user-title" aria-describedby="create-user-description" onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }} className="fixed inset-0 m-auto! max-h-[90dvh] w-[calc(100%_-_1.5rem)] max-w-lg overflow-y-auto rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-surface)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/55 backdrop:backdrop-blur-sm">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--bg-border)] p-5 sm:px-6">
        <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><UserPlus size={20} aria-hidden="true" /></span><div><h2 id="create-user-title" className="text-base font-semibold">Add a team member</h2><p id="create-user-description" className="mt-1 text-sm text-[var(--text-secondary)]">Create an account for someone on your team.</p></div></div>
        <button type="button" disabled={busy} onClick={close} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"><X size={20} aria-hidden="true" /></button>
      </div>
      <form onSubmit={submit} className="grid gap-4 p-5 sm:p-6">
        <label className="grid gap-1.5 text-xs font-semibold">Full name<input name="name" autoComplete="name" placeholder="e.g. Alex Morgan" required autoFocus className={fieldClass} /></label>
        <label className="grid gap-1.5 text-xs font-semibold">Email address<input name="email" type="email" autoComplete="email" placeholder="alex@example.com" required className={fieldClass} /></label>
        <label className="grid gap-1.5 text-xs font-semibold">Password<input name="password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" className={fieldClass} /><span id="password-hint" className="font-normal text-[var(--text-secondary)]">At least 8 characters.</span></label>
        <label className="grid gap-1.5 text-xs font-semibold">Role<select name="role" className={fieldClass}><option value="cashier">Cashier</option><option value="chef">Chef</option>{canCreateAdmin && <option value="admin">Admin</option>}</select></label>
        {error && <p role="alert" className="rounded-lg bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] p-3 text-sm text-[var(--danger)]">{error}</p>}
        <div className="mt-2 flex flex-col-reverse gap-3 border-t border-[var(--bg-border)] pt-5 sm:flex-row sm:justify-end"><button type="button" disabled={busy} onClick={close} className="rounded-lg border border-[var(--bg-border)] px-5 py-3 text-sm font-medium hover:bg-[var(--bg-elevated)]">Cancel</button><button disabled={busy} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition hover:brightness-110 disabled:opacity-50"><UserPlus size={17} aria-hidden="true" />{busy ? 'Creating…' : 'Create account'}</button></div>
      </form>
    </dialog>}
  </div>
}


