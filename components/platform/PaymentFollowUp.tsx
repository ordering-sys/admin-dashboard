'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, CalendarX2, CheckCheck, CircleCheck, LoaderCircle } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { cancelPlanSchedule, resolvePlanPayment } from '@/app/platform/payment-actions'

type Choice = 'apply' | 'dismiss' | 'cancel'

/**
 * Super admin follow-up on one row of the KHQR payments page: pick an action, give a reason,
 * confirm. Paid-needs-review rows can be applied or resolved; mismatches only resolved;
 * booked downgrades cancelled. The server re-checks everything and writes the audit log.
 */
export function PaymentFollowUp({ kind, id }: { kind: 'review' | 'mismatch' | 'schedule'; id: string }) {
  const { t } = useI18n()
  const router = useRouter()
  const reasonId = useId()
  const [choice, setChoice] = useState<Choice | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ error?: string; success?: string } | null>(null)

  const options: { value: Choice; label: string; hint: string }[] = kind === 'schedule'
    ? [{ value: 'cancel', label: t('Cancel booked change', 'បោះបង់ការប្តូរដែលបានកក់'), hint: t('e.g. Owner asked to stay on the current plan.', 'ឧ. ម្ចាស់ហាងស្នើនៅគម្រោងបច្ចុប្បន្ន។') }]
    : [
      ...(kind === 'review' ? [{ value: 'apply' as const, label: t('Apply to subscription', 'អនុវត្តទៅការជាវ'), hint: t('e.g. Checked the Bakong hash, adding the paid period.', 'ឧ. បានពិនិត្យ Bakong hash កំពុងបន្ថែមរយៈពេលដែលបានបង់។') }] : []),
      { value: 'dismiss', label: t('Mark resolved', 'កត់ថាដោះស្រាយរួច'), hint: t('e.g. Refunded, or applied by hand on 5 Dec.', 'ឧ. បានសងប្រាក់វិញ ឬបានអនុវត្តដោយដៃថ្ងៃទី៥ ធ្នូ។') },
    ]
  const chosen = options.find(option => option.value === choice)

  async function submit() {
    if (!choice || busy) return
    setBusy(true); setResult(null)
    try {
      const response = choice === 'cancel' ? await cancelPlanSchedule(id, reason) : await resolvePlanPayment(id, choice, reason)
      setResult(response)
      if (response.success) { setChoice(null); setReason(''); router.refresh() }
    } catch {
      setResult({ error: t('Could not reach the server. Try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។') })
    } finally { setBusy(false) }
  }

  if (result?.success) return <p role="status" className="flex items-center gap-2 text-xs font-semibold text-(--fresh)"><CircleCheck size={14} aria-hidden />{result.success}</p>

  return <div className="grid gap-2">
    <div className="flex flex-wrap gap-2">
      {options.map(option => <button key={option.value} type="button" onClick={() => { setChoice(choice === option.value ? null : option.value); setResult(null) }} aria-expanded={choice === option.value}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${choice === option.value ? 'bg-(--primary) text-(--text-invert)' : 'border border-(--bg-border) bg-(--bg-card) hover:border-(--primary) hover:text-(--primary)'}`}>
        {option.value === 'cancel' ? <CalendarX2 size={14} aria-hidden /> : <CheckCheck size={14} aria-hidden />}{option.label}
      </button>)}
    </div>
    {chosen && <form onSubmit={event => { event.preventDefault(); void submit() }} className="grid gap-2 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3">
      <label htmlFor={reasonId} className="text-xs font-semibold">{t('Reason (saved in the audit log)', 'មូលហេតុ (រក្សាទុកក្នុងកំណត់ត្រាសវនកម្ម)')}</label>
      <textarea id={reasonId} value={reason} onChange={event => setReason(event.target.value)} required minLength={3} maxLength={300} rows={2} placeholder={chosen.hint}
        className="w-full rounded-lg border border-(--bg-border) bg-(--bg-card) px-3 py-2 text-sm" />
      <button disabled={busy || reason.trim().length < 3} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) disabled:opacity-60">
        {busy && <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />}{chosen.label}
      </button>
    </form>}
    {result?.error && <p role="alert" className="flex items-start gap-2 text-xs text-(--danger)"><AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden />{result.error}</p>}
  </div>
}
