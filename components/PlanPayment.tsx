'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowRight, CalendarClock, CircleCheck, Clock3, Download, FileText, LoaderCircle, QrCode, RefreshCw, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { LegalLinks } from '@/components/LegalLinks'
import { bookPlanChange, checkPlanPayment, startPlanPayment, type PlanBooking, type StartedPayment } from '@/app/actions/plan-payment'
import type { PaymentState } from '@/lib/bakong/payments'

const POLL_MS = 3_000
/** Keep asking a little after the QR expires: a payment made in the last seconds still counts. */
const AFTER_EXPIRY_MS = 75_000

/**
 * Pay a plan with Bakong KHQR: makes a QR, shows it with a countdown, and polls until Bakong
 * confirms. The server decides the price and confirms the payment; this only shows it.
 * A cheaper plan isn't paid now: the server says so, and this asks the owner to book it instead.
 */
export function PlanPayment({ planId, planName, onClose, reopenOnPaid = false }: {
  planId: string
  planName: string
  onClose: () => void
  /** On the "subscription ended" page: go back into the workspace once paid. */
  reopenOnPaid?: boolean
}) {
  const { t } = useI18n()
  const router = useRouter()
  const [payment, setPayment] = useState<StartedPayment | null>(null)
  const [state, setState] = useState<PaymentState | 'starting' | 'error' | 'booking' | 'booked'>('starting')
  const [booking, setBooking] = useState<PlanBooking | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const startedFor = useRef<string | null>(null)
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLParagraphElement>(null)

  // The panel opens under the plan list: bring it into view and move focus to it.
  useEffect(() => {
    panel.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' })
    heading.current?.focus({ preventScroll: true })
  }, [])

  const start = useCallback(async () => {
    setState('starting'); setError(null); setPayment(null)
    try {
      const result = await startPlanPayment(planId)
      if ('error' in result) { setError(result.error); setState('error'); return }
      if ('done' in result) { setState(result.done); return }
      if ('booking' in result) { setBooking(result.booking); setState('booking'); return }
      setPayment(result.payment); setState('pending'); setNow(Date.now())
    } catch {
      setError(t('Could not reach the server. Check your connection and try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។')); setState('error')
    }
  }, [planId, t])

  useEffect(() => {
    if (startedFor.current === planId) return
    startedFor.current = planId
    void start()
  }, [planId, start])

  // Countdown tick.
  useEffect(() => {
    if (state !== 'pending') return
    const timer = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(timer)
  }, [state])

  // Poll the server while the QR is open (and briefly after it expires).
  useEffect(() => {
    if (state !== 'pending' || !payment) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout>
    const stopAt = Date.parse(payment.expiresAt) + AFTER_EXPIRY_MS
    const tick = async () => {
      if (stopped) return
      try {
        const result = await checkPlanPayment(payment.paymentId)
        if (stopped) return
        if ('state' in result && result.state !== 'pending') { setState(result.state); return }
      } catch { /* network blip: try again next tick */ }
      if (Date.now() > stopAt) { setState('expired'); return }
      timer = setTimeout(tick, POLL_MS)
    }
    timer = setTimeout(tick, POLL_MS)
    return () => { stopped = true; clearTimeout(timer) }
  }, [state, payment])

  // Paid: refresh the plan everywhere (or reopen the workspace).
  useEffect(() => {
    if (state !== 'paid' && state !== 'review') return
    // Reopening: the owner stays on the success screen to get the receipt, then presses Continue.
    if (reopenOnPaid && state === 'paid') return
    router.refresh()
  }, [state, reopenOnPaid, router])

  async function book() {
    if (busy) return
    setBusy(true); setError(null)
    try {
      const result = await bookPlanChange(planId)
      if ('error' in result) { setError(result.error); return }
      setBooking(current => current ? { ...current, startsOn: result.startsOn } : current)
      setState('booked')
      router.refresh()
    } catch {
      setError(t('Could not reach the server. Check your connection and try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។'))
    } finally { setBusy(false) }
  }

  const switching = state === 'booking' || state === 'booked'
  const msLeft = payment ? Date.parse(payment.expiresAt) - now : 0
  const expiredLocally = state === 'pending' && msLeft <= 0
  const clock = `${Math.floor(Math.max(msLeft, 0) / 60_000)}:${String(Math.floor(Math.max(msLeft, 0) / 1000) % 60).padStart(2, '0')}`

  return <section ref={panel} aria-label={switching ? t(`Switch to ${planName}`, `ប្តូរទៅ ${planName}`) : t(`Pay for ${planName}`, `បង់ថ្លៃ ${planName}`)} className="grid gap-3 p-5 sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p ref={heading} tabIndex={-1} className="flex items-center gap-2 rounded text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)">
          {switching ? <CalendarClock size={16} className="text-(--primary)" aria-hidden /> : <QrCode size={16} className="text-(--primary)" aria-hidden />}
          {switching ? t(`Switch to ${planName}`, `ប្តូរទៅ ${planName}`) : t(`Pay ${planName} with KHQR`, `បង់ ${planName} តាម KHQR`)}</p>
        {!switching && <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Scan with Bakong or any Cambodian banking app.', 'ស្កេនដោយ Bakong ឬកម្មវិធីធនាគារណាមួយនៅកម្ពុជា។')}</p>}
        {!switching && <LegalLinks variant="payment" className="mt-0.5 text-xs text-(--text-secondary)" />}
      </div>
      <button type="button" onClick={onClose} aria-label={t('Close', 'បិទ')} className="grid size-10 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-elevated)"><X size={18} aria-hidden /></button>
    </div>

    {state === 'starting' && <p role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-(--text-secondary)"><LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" aria-hidden />{t('Checking your plan…', 'កំពុងពិនិត្យគម្រោងរបស់អ្នក…')}</p>}

    {state === 'error' && <div className="grid gap-3">
      <p role="alert" className="flex items-start gap-2 rounded-xl bg-(--danger)/10 p-3 text-sm text-(--danger)"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />{error}</p>
      <button type="button" onClick={() => void start()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-(--bg-border) px-4 text-sm font-semibold hover:border-(--primary)"><RefreshCw size={16} aria-hidden />{t('Try again', 'ព្យាយាមម្តងទៀត')}</button>
    </div>}

    {state === 'booking' && booking && <div className="grid gap-3">
      <ul className="grid gap-1.5 text-sm leading-6">
        <li>{t(`You keep your current plan until ${booking.currentEnds}.`, `អ្នកនៅប្រើគម្រោងបច្ចុប្បន្នរហូតដល់ ${booking.currentEnds}។`)}</li>
        <li>{t(`${booking.planName} starts on ${booking.startsOn}.`, `${booking.planName} ចាប់ផ្តើមនៅ ${booking.startsOn}។`)}</li>
        <li className="font-semibold">{t(`Nothing to pay now. Pay for ${booking.planName} any time before ${booking.startsOn}.`, `មិនចាំបាច់បង់ឥឡូវទេ។ សូមបង់សម្រាប់ ${booking.planName} នៅពេលណាក៏បាន មុន ${booking.startsOn}។`)}</li>
        <li className="text-(--text-secondary)">{t('Changed your mind? You can keep your current plan until you pay.', 'ប្តូរចិត្ត? អ្នកអាចរក្សាគម្រោងបច្ចុប្បន្ន រហូតដល់អ្នកបង់។')}</li>
      </ul>
      {error && <p role="alert" className="flex items-start gap-2 rounded-xl bg-(--danger)/10 p-3 text-sm text-(--danger)"><AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />{error}</p>}
      <button type="button" onClick={() => void book()} disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) disabled:opacity-60">
        {busy ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <CalendarClock size={16} aria-hidden />}{t(`Switch to ${booking.planName} on ${booking.startsOn}`, `ប្តូរទៅ ${booking.planName} នៅ ${booking.startsOn}`)}
      </button>
    </div>}

    {state === 'booked' && booking && <p role="status" className="flex items-start gap-2 rounded-xl bg-(--fresh-glow) p-4 text-sm font-semibold text-(--fresh)"><CircleCheck size={18} className="mt-0.5 shrink-0" aria-hidden />
      {t(`Booked. ${booking.planName} starts on ${booking.startsOn}. Pay for it any time before then.`, `បានកក់។ ${booking.planName} ចាប់ផ្តើមនៅ ${booking.startsOn}។ សូមបង់សម្រាប់វានៅពេលណាក៏បាន មុនពេលនោះ។`)}</p>}

    {state === 'pending' && payment && <div className="grid justify-items-center gap-3">
      {/* KHQR card: red header, payee, amount, then the code (NBC KHQR guideline layout). */}
      <div className="w-full max-w-[300px] overflow-hidden rounded-2xl bg-white text-[#1a1a1a] shadow-lg ring-1 ring-black/5">
        <div className="flex h-12 items-center justify-center bg-[#E1232E] text-lg font-bold tracking-[0.2em] text-white">KHQR</div>
        <div className="px-5 pt-4">
          <p className="truncate text-xs text-[#555]">{payment.merchantName}</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{payment.amount} <span className="text-sm font-semibold">USD</span></p>
        </div>
        <div className="mx-5 my-3 border-t border-dashed border-[#ccc]" />
        <div className={`relative px-5 pb-5 ${expiredLocally ? 'opacity-25' : ''}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL made on the server */}
          <img src={payment.qrImage} alt={t(`KHQR code to pay ${payment.amount} USD`, `កូដ KHQR ដើម្បីបង់ ${payment.amount} ដុល្លារ`)} width={260} height={260} className="mx-auto aspect-square w-full" />
        </div>
      </div>

      {/* Only the state is announced; the ticking clock stays out of the live region. */}
      <p className={`flex items-center gap-2 text-sm font-semibold ${expiredLocally ? 'text-(--text-secondary)' : 'text-(--primary)'}`}>
        {expiredLocally ? <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Clock3 size={16} aria-hidden />}
        <span role="status">{expiredLocally ? t('Checking for a last-second payment…', 'កំពុងពិនិត្យការបង់ប្រាក់ចុងក្រោយ…') : t('Waiting for payment', 'កំពុងរង់ចាំការបង់ប្រាក់')}</span>
        {!expiredLocally && <span className="tabular-nums" aria-label={t(`${clock} left`, `នៅសល់ ${clock}`)}>· {clock}</span>}
      </p>

      <dl className="grid w-full max-w-[300px] gap-1 text-xs text-(--text-secondary)">
        <div className="flex justify-between gap-3"><dt>{t('Plan', 'គម្រោង')}</dt><dd className="font-semibold text-(--text-primary)">{payment.planName}</dd></div>
        {payment.credit !== '0.00' && <>
          <div className="flex justify-between gap-3"><dt>{t('Plan price', 'តម្លៃគម្រោង')}</dt><dd className="tabular-nums">${payment.listPrice}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t('Credit for unused days', 'ឥណទានសម្រាប់ថ្ងៃមិនបានប្រើ')}</dt><dd className="tabular-nums">−${payment.credit}</dd></div>
        </>}
        <div className="flex justify-between gap-3"><dt>{t('Reference', 'លេខយោង')}</dt><dd className="font-mono">{payment.billNumber}</dd></div>
      </dl>
      <p className="max-w-[300px] text-center text-xs leading-5 text-(--text-secondary)">{payment.summary}</p>
      <a href={payment.qrImage} download={`KHQR-${payment.billNumber}.png`} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-(--bg-border) px-4 text-sm font-semibold hover:border-(--primary) hover:text-(--primary)"><Download size={16} aria-hidden />{t('Save QR image', 'រក្សាទុករូប QR')}</a>
    </div>}

    {state === 'paid' && <div className="grid gap-3">
      <p role="status" className="flex items-start gap-2 rounded-xl bg-(--fresh-glow) p-4 text-sm font-semibold text-(--fresh)"><CircleCheck size={18} className="mt-0.5 shrink-0" aria-hidden />
        {reopenOnPaid ? t('Payment received. Your shop is open. Thank you!', 'បានទទួលការបង់ប្រាក់។ ហាងរបស់អ្នកបានបើក។ សូមអរគុណ!') : t('Payment received. Your plan is updated. Thank you!', 'បានទទួលការបង់ប្រាក់។ គម្រោងរបស់អ្នកត្រូវបានធ្វើបច្ចុប្បន្នភាព។ សូមអរគុណ!')}</p>
      <div className="flex flex-wrap gap-2">
        {payment && <a href={`/receipt/${payment.paymentId}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-(--bg-border) px-4 text-sm font-semibold hover:border-(--primary) hover:text-(--primary)"><FileText size={16} aria-hidden />{t('Download receipt', 'ទាញយកបង្កាន់ដៃ')}<span className="sr-only">{t(' (opens in a new tab)', ' (បើកក្នុងផ្ទាំងថ្មី)')}</span></a>}
        {reopenOnPaid && <button type="button" onClick={() => router.replace('/')} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert)">{t('Continue', 'បន្ត')}<ArrowRight size={16} aria-hidden /></button>}
      </div>
    </div>}

    {state === 'review' && <p role="status" className="flex items-start gap-2 rounded-xl bg-(--primary-glow) p-4 text-sm text-(--primary)"><CircleCheck size={18} className="mt-0.5 shrink-0" aria-hidden />
      {t('Payment received. Your plan changed while you were paying, so our team will apply it for you shortly.', 'បានទទួលការបង់ប្រាក់។ គម្រោងរបស់អ្នកបានផ្លាស់ប្តូរពេលអ្នកកំពុងបង់ ដូច្នេះក្រុមរបស់យើងនឹងអនុវត្តវាឆាប់ៗ។')}</p>}

    {state === 'failed' && <p role="alert" className="flex items-start gap-2 rounded-xl bg-(--danger)/10 p-4 text-sm text-(--danger)"><AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden />
      {t('The payment didn’t match this QR (amount or account). Please contact us with the reference so we can sort it out.', 'ការបង់ប្រាក់មិនត្រូវនឹង QR នេះទេ (ចំនួនទឹកប្រាក់ ឬគណនី)។ សូមទាក់ទងយើងជាមួយលេខយោង ដើម្បីដោះស្រាយ។')}{payment && <span className="font-mono"> {payment.billNumber}</span>}</p>}

    {(state === 'expired' || state === 'cancelled') && <div className="grid gap-3">
      <p role="status" className="flex items-start gap-2 rounded-xl bg-(--bg-elevated) p-3 text-sm text-(--text-secondary)"><Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden />{t('This QR code has expired. Make a new one to pay.', 'កូដ QR នេះបានផុតកំណត់។ សូមបង្កើតថ្មីដើម្បីបង់។')}</p>
      <button type="button" onClick={() => void start()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert)"><RefreshCw size={16} aria-hidden />{t('Make a new QR code', 'បង្កើតកូដ QR ថ្មី')}</button>
    </div>}
  </section>
}
