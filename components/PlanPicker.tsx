'use client'

import { useState, useEffect, useRef, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CalendarClock, Check, CircleCheck, Clock3, LoaderCircle, Mail, Phone, QrCode, Send, Table2, Users } from 'lucide-react'
import { requestPlanChange } from '@/app/actions/plan-request'
import { keepCurrentPlan } from '@/app/actions/plan-payment'
import { useI18n } from '@/components/LanguageProvider'
import { PlanPayment } from '@/components/PlanPayment'
import { emailHref, hasContact, phoneHref, telegramHref, type SupportContact } from '@/lib/support-contact'
import type { PlanChoice, PlanSummary } from '@/lib/plan-summary'
import { yearlySavingPercent, yearlyUpgradeHint } from '@/lib/plan-savings'

const price = (value: number) => value % 1 ? value.toFixed(2) : String(value)

/**
 * Published plans with the current one marked and, when the shop is short of something, the
 * cheapest bigger plan marked "Best fit". Owners can choose a plan and send a request, or,
 * when Bakong is set up (canPay), pay for it or renew straight away with KHQR. A cheaper plan
 * is booked for the period end instead (free); while a booking waits, only the booked plan can
 * be paid for, and the owner can keep the current plan.
 */
export function PlanPicker({ plans: allPlans, need, canRequest = false, canPay = false, reopenOnPaid = false, firstPayment = false, openRequest = null, booked = null, layout = 'list' }: {
  plans: PlanChoice[]
  need?: 'tables' | 'staff'
  canRequest?: boolean
  /** Owner only, Bakong configured: Pay / Renew buttons that open a KHQR. */
  canPay?: boolean
  /** Subscription-ended page: reopen the workspace once paid. */
  reopenOnPaid?: boolean
  /** A new shop's first payment: the plan the platform owner picked is shown first, as "Chosen for you". */
  firstPayment?: boolean
  openRequest?: PlanSummary['openRequest']
  /** A plan change booked for the end of the period. */
  booked?: PlanSummary['scheduled']
  /** 'cards' lays plans side by side on wide screens (Plan & help page). */
  layout?: 'list' | 'cards'
}) {
  const { t } = useI18n()
  const router = useRouter()
  const plans = firstPayment ? [...allPlans].sort((a, b) => Number(b.current) - Number(a.current)) : allPlans
  const [keeping, setKeeping] = useState(false)
  const [chosen, setChosen] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ error?: string; success?: string } | null>(null)
  const [paying, setPaying] = useState<string | null>(null)
  const payingPlan = plans.find(plan => plan.id === paying)
  const chosenPlan = plans.find(plan => plan.id === chosen)
  const current = plans.find(plan => plan.current)
  const bestFit = need && current ? plans.find(plan => !plan.current && plan[need] > current[need]) : undefined

  async function keep() {
    if (keeping) return
    setKeeping(true); setResult(null)
    try {
      const response = await keepCurrentPlan()
      setResult(response)
      if (response.success) router.refresh()
    } catch {
      setResult({ error: t('Could not reach the server. Check your connection and try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។') })
    } finally { setKeeping(false) }
  }

  async function send() {
    if (!chosen || sending) return
    setSending(true)
    try {
      const response = await requestPlanChange(chosen, note)
      setResult(response)
      if (response.success) { setChosen(null); setNote('') }
    } catch {
      setResult({ error: t('Could not send. Check your connection and try again.', 'មិនអាចផ្ញើបានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។') })
    } finally { setSending(false) }
  }

  if (!plans.length) return <p className="rounded-xl bg-(--bg-elevated) p-4 text-sm text-(--text-secondary)">{t('No plans are published yet.', 'មិនទាន់មានគម្រោងផ្សព្វផ្សាយទេ។')}</p>

  return <div className="grid gap-3">
    {booked && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-(--primary)/40 bg-(--primary-glow) p-3 text-sm">
      <CalendarClock size={18} className="shrink-0 text-(--primary)" aria-hidden />
      <p className="min-w-0 flex-1 leading-6">{booked.paid
        ? t(`${booked.planName} starts on ${booked.from}. It's paid, so you're all set.`, `${booked.planName} ចាប់ផ្តើមនៅ ${booked.from}។ បានបង់រួច ដូច្នេះអ្នករួចរាល់ហើយ។`)
        : t(`${booked.planName} starts on ${booked.from}. Pay for it before then, or keep ${current?.name ?? 'your current plan'}.`, `${booked.planName} ចាប់ផ្តើមនៅ ${booked.from}។ សូមបង់សម្រាប់វាមុនពេលនោះ ឬរក្សា ${current?.name ?? 'គម្រោងបច្ចុប្បន្ន'}។`)}</p>
      {canPay && !booked.paid && <button type="button" onClick={() => void keep()} disabled={keeping}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 text-xs font-semibold hover:border-(--primary) hover:text-(--primary) disabled:opacity-60">
        {keeping && <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" aria-hidden />}{t(`Keep ${current?.name ?? 'current plan'}`, `រក្សា ${current?.name ?? 'គម្រោងបច្ចុប្បន្ន'}`)}</button>}
    </div>}
    <div className={layout === 'cards' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3' : 'grid gap-2'}>
      {plans.map(plan => {
        const fit = plan.id === bestFit?.id
        const saving = yearlySavingPercent(plan, plans)
        const yearlyHint = yearlyUpgradeHint(plan, plans)
        const selected = chosen === plan.id
        const tone = selected ? 'border-(--primary) ring-2 ring-(--primary)/25' : plan.current ? 'border-(--bg-border) bg-(--bg-elevated)' : fit ? 'border-(--primary) bg-(--primary-glow)' : 'border-(--bg-border)'
        return <div key={plan.id} className={`flex rounded-xl border p-3 transition-shadow ${tone} ${layout === 'cards' ? 'flex-col gap-3 p-4' : 'items-center gap-3'}`}>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{plan.name}
              {plan.current && <span className="inline-flex items-center gap-1 rounded-full bg-(--bg-card) px-2 py-0.5 text-[10px] font-semibold text-(--text-secondary)"><Check size={11} aria-hidden />{firstPayment ? t('Chosen for you', 'បានជ្រើសសម្រាប់អ្នក') : t('Current', 'បច្ចុប្បន្ន')}</span>}
              {fit && <span className="rounded-full bg-(--primary) px-2 py-0.5 text-[10px] font-semibold text-(--text-invert)">{t('Best fit', 'សមបំផុត')}</span>}
              {saving && <span className="rounded-full bg-(--fresh-glow) px-2 py-0.5 text-[10px] font-semibold text-(--fresh)">{t(`Save ${saving}% vs monthly`, `សន្សំ ${saving}% ធៀបនឹងប្រចាំខែ`)}</span>}
            </p>
            {plan.yearly && <p className="mt-0.5 text-[11px] text-(--text-secondary) tabular-nums">{t(`${(plan.price / 12).toFixed(2)}/mo, paid yearly`, `${(plan.price / 12).toFixed(2)}/ខែ បង់ប្រចាំឆ្នាំ`)}</p>}
            {layout === 'cards' && <p className="mt-2"><span className="text-2xl font-semibold tabular-nums">${price(plan.price)}</span><span className="text-xs text-(--text-secondary)">/{plan.yearly ? t('yr', 'ឆ្នាំ') : t('mo', 'ខែ')}</span></p>}
            <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-(--text-secondary)">
              <span className="inline-flex items-center gap-1"><Table2 size={12} aria-hidden />{t(`${plan.tables} tables`, `តុ ${plan.tables}`)}</span>
              <span className="inline-flex items-center gap-1"><Users size={12} aria-hidden />{t(`${plan.staff} staff`, `បុគ្គលិក ${plan.staff}`)}</span>
            </p>
            {yearlyHint && <p className="mt-1.5 flex items-start gap-1.5 text-xs text-(--text-secondary)"><Clock3 size={12} className="mt-0.5 shrink-0" aria-hidden />
              {yearlyHint.yearlyName
                ? t(`You're on a yearly plan. Choose ${yearlyHint.yearlyName} to upgrade today. Monthly plans start when your year ends.`, `អ្នកកំពុងប្រើគម្រោងប្រចាំឆ្នាំ។ ជ្រើស ${yearlyHint.yearlyName} ដើម្បីដំឡើងថ្ងៃនេះ។ គម្រោងប្រចាំខែចាប់ផ្តើមពេលឆ្នាំរបស់អ្នកផុត។`)
                : t('Starts when your yearly plan ends.', 'ចាប់ផ្តើមពេលគម្រោងប្រចាំឆ្នាំរបស់អ្នកផុត។')}</p>}
          </div>
          <div className={`flex shrink-0 gap-1.5 ${layout === 'cards' ? 'flex-col' : 'flex-col items-end'}`}>
            {layout === 'list' && <p><span className="text-base font-semibold tabular-nums">${price(plan.price)}</span><span className="text-xs text-(--text-secondary)">/{plan.yearly ? t('yr', 'ឆ្នាំ') : t('mo', 'ខែ')}</span></p>}
            {canPay && (!booked || plan.id === booked.planId) && <button type="button" onClick={() => { setPaying(plan.id); setChosen(null); setResult(null) }} aria-expanded={paying === plan.id}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-(--primary) px-3 text-xs font-semibold text-(--text-invert) transition-opacity hover:opacity-90">
              {!booked && plan.change === 'switch' ? <CalendarClock size={14} aria-hidden /> : <QrCode size={14} aria-hidden />}
              {booked ? (booked.paid ? t('Pay another period', 'បង់រយៈពេលបន្ថែម') : t('Pay now', 'បង់ឥឡូវ'))
                : plan.change === 'switch' ? t('Switch at period end', 'ប្តូរពេលផុតរយៈពេល')
                : plan.current && !firstPayment ? t('Renew', 'បន្ត') : t('Pay with KHQR', 'បង់តាម KHQR')}
            </button>}
            {canRequest && !plan.current && <button type="button" onClick={() => { setChosen(selected ? null : plan.id); setPaying(null); setResult(null) }} aria-pressed={selected}
              className={`min-h-10 rounded-lg px-3 text-xs font-semibold transition-colors ${selected ? 'bg-(--primary) text-(--text-invert)' : 'border border-(--bg-border) bg-(--bg-card) hover:border-(--primary) hover:text-(--primary)'}`}>
              {selected ? t('Selected', 'បានជ្រើស') : canPay ? t('Ask us', 'សួរយើង') : t('Choose', 'ជ្រើសរើស')}
            </button>}
          </div>
        </div>
      })}
    </div>
    {canRequest && openRequest && !result && <p className="flex items-start gap-2 rounded-xl bg-(--fresh-glow) p-3 text-xs leading-5 text-(--fresh)"><Clock3 size={15} className="mt-0.5 shrink-0" aria-hidden />
      {t(`Your request for ${openRequest.plan} is ${openRequest.status === 'in_progress' ? 'being handled' : 'sent'}. We’ll contact you soon.`, `សំណើរបស់អ្នកសម្រាប់ ${openRequest.plan} ${openRequest.status === 'in_progress' ? 'កំពុងដំណើរការ' : 'បានផ្ញើ'}។ យើងនឹងទាក់ទងអ្នកឆាប់ៗ។`)}</p>}
    {canPay && payingPlan && <PaymentDialog label={t(`Pay for ${payingPlan.name}`, `បង់ប្រាក់សម្រាប់ ${payingPlan.name}`)} onClose={() => setPaying(null)}><PlanPayment key={payingPlan.id} planId={payingPlan.id} planName={payingPlan.name} reopenOnPaid={reopenOnPaid} onClose={() => setPaying(null)} /></PaymentDialog>}
    {canRequest && chosenPlan && <form onSubmit={event => { event.preventDefault(); void send() }} className="grid gap-2 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3">
      <label className="grid gap-1.5 text-xs font-semibold">{t(`Note for ${chosenPlan.name} (optional)`, `កំណត់ចំណាំសម្រាប់ ${chosenPlan.name} (ស្រេចចិត្ត)`)}
        <textarea value={note} onChange={event => setNote(event.target.value)} maxLength={500} rows={2} placeholder={t('e.g. Please switch before Friday.', 'ឧ. សូមប្តូរមុនថ្ងៃសុក្រ។')}
          className="w-full rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 py-2 text-sm font-normal" />
      </label>
      <button disabled={sending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) disabled:opacity-60">
        {sending ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Send size={16} aria-hidden />}
        {sending ? t('Sending…', 'កំពុងផ្ញើ…') : t(`Request ${chosenPlan.name}`, `ស្នើ ${chosenPlan.name}`)}
      </button>
    </form>}
    {result && <p role={result.error ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl p-3 text-sm ${result.error ? 'bg-(--danger)/10 text-(--danger)' : 'bg-(--fresh-glow) text-(--fresh)'}`}>
      {result.error ? <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden /> : <CircleCheck size={16} className="mt-0.5 shrink-0" aria-hidden />}{result.error ?? result.success}</p>}
  </div>
}

/** Telegram, Call and Email buttons, whichever are set. null contact = staff, who ask the owner. */
export function ContactLinks({ contact, subject }: { contact: SupportContact | null; subject: string }) {
  const { t } = useI18n()
  const button = 'flex min-h-12 items-center gap-3 rounded-xl border border-(--bg-border) bg-(--bg-surface) px-4 text-sm font-semibold transition-colors hover:border-(--primary) hover:text-(--primary)'
  if (!contact) return <p className="rounded-xl bg-(--bg-elevated) p-4 text-sm">{t('Please ask your shop owner.', 'សូមសួរម្ចាស់ហាងរបស់អ្នក។')}</p>
  if (!hasContact(contact)) return <p className="rounded-xl bg-(--bg-elevated) p-4 text-sm leading-6">{t('Contact details aren’t set up yet. Please reach the team that set up your shop.', 'មិនទាន់មានព័ត៌មានទំនាក់ទំនងទេ។ សូមទាក់ទងក្រុមដែលបានរៀបចំហាងរបស់អ្នក។')}</p>
  return <div className="grid gap-2">
    {contact.telegram && <a href={telegramHref(contact.telegram)} target="_blank" rel="noopener noreferrer" className={button}><Send size={18} className="text-[#229ED9]" aria-hidden />
      <span className="flex-1">Telegram</span><span className="font-normal text-(--text-secondary)">@{contact.telegram}</span></a>}
    {contact.phone && <a href={phoneHref(contact.phone)} className={button}><Phone size={18} className="text-(--fresh)" aria-hidden />
      <span className="flex-1">{t('Call', 'ហៅទូរស័ព្ទ')}</span><span className="font-normal tabular-nums text-(--text-secondary)">{contact.phone}</span></a>}
    {contact.email && <a href={emailHref(contact.email, subject)} className={button}><Mail size={18} className="text-(--primary)" aria-hidden />
      <span className="flex-1">{t('Email', 'អ៊ីមែល')}</span><span className="min-w-0 truncate font-normal text-(--text-secondary)">{contact.email}</span></a>}
  </div>
}

/** The KHQR payment as a popup over the page, so the QR is the only thing in view. */
function PaymentDialog({ children, label, onClose }: { children: ReactNode; label: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} aria-label={label} onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }}
    className="m-auto max-h-[calc(100*var(--dvh)-24px)] w-[min(460px,calc(100*var(--vw)-24px))] overflow-y-auto rounded-2xl border border-(--bg-border) bg-(--bg-card) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm">
    {children}
  </dialog>
}
