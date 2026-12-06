'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, UserPlus, X } from 'lucide-react'
import { CreateUserForm } from './CreateUserForm'
import { useI18n } from '@/components/LanguageProvider'

export function CreateUserModal({ canCreateAdmin = false, onBlocked }: { canCreateAdmin?: boolean; /** Set when the plan is full: the button calls this instead of opening the form. */ onBlocked?: () => void }) {
  const { t } = useI18n()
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
    <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => { if (onBlocked) { onBlocked(); return } setCreated(false); setOpen(true) }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) transition-[filter] hover:brightness-110">
      <UserPlus size={18} aria-hidden="true" /> {t('Create staff member', 'បង្កើតបុគ្គលិក')}
    </button>
    {created && <p role="status" className="flex items-center gap-2 text-sm text-(--fresh)"><CheckCircle2 size={17} aria-hidden="true" />{t('Staff member created successfully.', 'បានបង្កើតបុគ្គលិកដោយជោគជ័យ។')}</p>}
    <dialog ref={dialog} aria-labelledby="create-user-heading" aria-describedby="create-user-description" onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) close() } }} className="fixed inset-0 m-auto max-h-[calc(100*var(--dvh)-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-(--bg-border) bg-(--bg-card) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm">
      {open && <div className="relative">
        <button type="button" aria-label={t('Close create staff member dialog', 'បិទផ្ទាំងបង្កើតបុគ្គលិក')} disabled={busy} onClick={close} className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-xl text-(--text-secondary) transition-colors hover:bg-(--bg-hover)"><X size={20} aria-hidden="true" /></button>
        <CreateUserForm canCreateAdmin={canCreateAdmin} onBusyChange={setBusy} onCancel={close} onCreated={() => { setCreated(true); setOpen(false) }} />
      </div>}
    </dialog>
  </div>
}
