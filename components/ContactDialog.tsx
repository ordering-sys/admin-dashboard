'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CreditCard, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { ContactLinks, PlanPicker } from '@/components/PlanPicker'
import type { SupportContact } from '@/lib/support-contact'
import type { PlanChoice, PlanSummary } from '@/lib/plan-summary'

/**
 * "Upgrade your plan" / "Renew your plan" box: plan comparison with a request form (owner only)
 * and one-tap ways to reach the platform owner. Same pieces as the Plan & help page.
 */
export function ContactDialog({ title, message, contact, subject, onClose, plans = [], need, canRequest = false, canPay = false, openRequest = null, booked = null, icon = <CreditCard size={22} aria-hidden /> }: {
  title: string
  message: ReactNode
  /** null for staff who can't change the plan: they're told to ask the owner instead. */
  contact: SupportContact | null
  /** Email subject, e.g. "Upgrade plan: Piseth Shop". */
  subject: string
  onClose: () => void
  /** Plans to compare; the current one is marked. */
  plans?: PlanChoice[]
  /** What the owner needs more of; the cheapest bigger plan is marked "Best fit". */
  need?: 'tables' | 'staff'
  /** Owner only: each plan gets a Choose button and the request form. */
  canRequest?: boolean
  /** Owner only, Bakong set up: Pay / Renew with KHQR inside the dialog. */
  canPay?: boolean
  openRequest?: PlanSummary['openRequest']
  /** A plan change booked for the end of the period. */
  booked?: PlanSummary['scheduled']
  icon?: ReactNode
}) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}
    className="m-auto max-h-[calc(90*var(--dvh))] w-[min(480px,calc(100*var(--vw)-32px))] overflow-y-auto rounded-2xl border border-(--bg-border) bg-(--bg-card) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm">
    <div className="flex items-start justify-between gap-3 p-6 pb-4">
      <span className="grid size-12 place-items-center rounded-2xl bg-(--primary-glow) text-(--primary)">{icon}</span>
      <button type="button" onClick={onClose} aria-label={t('Close', 'បិទ')} className="grid size-10 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated)"><X size={18} /></button>
    </div>
    <div className="px-6">
      <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 text-sm leading-6 text-(--text-secondary)">{message}</div>
    </div>
    {plans.length > 0 && <section aria-label={t('Plans', 'គម្រោង')} className="grid gap-2 px-6 pt-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-(--text-secondary)">{t('Plans', 'គម្រោង')}</p>
      <PlanPicker plans={plans} need={need} canRequest={canRequest} canPay={canRequest && canPay} openRequest={openRequest} booked={booked} />
    </section>}
    <div className="grid gap-2 p-6 pt-5">
      {contact && <p className="text-xs font-semibold uppercase tracking-wider text-(--text-secondary)">{t('Contact us', 'ទាក់ទងយើង')}</p>}
      <ContactLinks contact={contact} subject={subject} />
    </div>
  </dialog>
}
