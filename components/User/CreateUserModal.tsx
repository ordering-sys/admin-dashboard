'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, UserPlus, X } from 'lucide-react'
import { CreateUserForm } from './CreateUserForm'

export function CreateUserModal({ canCreateAdmin = false }: { canCreateAdmin?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(false)

  useEffect(() => {
    if (!open) return
    const element = dialog.current
    const triggerElement = trigger.current
    element?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = previousOverflow
      triggerElement?.focus()
    }
  }, [open])

  function close() {
    if (!busy) setOpen(false)
  }

  return <div className="flex flex-col items-start gap-3 sm:items-end">
    <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => { setCreated(false); setOpen(true) }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] transition-[filter] hover:brightness-110">
      <UserPlus size={18} aria-hidden="true" /> Create staff member
    </button>
    {created && <p role="status" className="flex items-center gap-2 text-sm text-[var(--fresh)]"><CheckCircle2 size={17} aria-hidden="true" />Staff member created successfully.</p>}
    <dialog ref={dialog} aria-labelledby="create-user-heading" aria-describedby="create-user-description" onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close() } }} className="fixed inset-0 m-auto max-h-[calc(100*var(--dvh)-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-0 text-[var(--text-primary)] shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      {open && <div className="relative">
        <button type="button" aria-label="Close create staff member dialog" disabled={busy} onClick={close} className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-xl text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)]"><X size={20} aria-hidden="true" /></button>
        <CreateUserForm canCreateAdmin={canCreateAdmin} onBusyChange={setBusy} onCancel={close} onCreated={() => { setCreated(true); setOpen(false) }} />
      </div>}
    </dialog>
  </div>
}
