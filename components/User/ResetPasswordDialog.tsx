'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { KeyRound, LoaderCircle, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { PasswordInput } from '@/components/PasswordInput'
import { notify } from '@/components/Toast'
import { resetMemberPassword } from '@/app/actions/staff'

/** The owner types a new password for a cashier or chef who forgot theirs. */
export function ResetPasswordDialog({ member, onClose }: { member: { id: string; name: string | null; email: string }; onClose: () => void }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const errorId = useId()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const who = member.name || member.email

  useEffect(() => { ref.current?.showModal() }, [])

  async function submit(form: HTMLFormElement) {
    const data = new FormData(form)
    setBusy(true); setError('')
    try {
      const result = await resetMemberPassword(member.id, String(data.get('password') ?? ''), String(data.get('confirm') ?? ''))
      if (result.error) setError(result.error)
      else { notify('success', result.success ?? ''); onClose() }
    } catch {
      setError(t('Could not reach the server. Please try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។'))
    } finally { setBusy(false) }
  }

  const field = 'min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm font-normal'
  // No close on a backdrop click: a stray click would throw away both typed passwords.
  // While the reset is being sent, Escape and Close wait so the result isn't lost.
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); if (!busy) onClose() }}
    className="m-auto w-[min(440px,calc(100*var(--vw)-32px))] rounded-2xl border border-(--bg-border) bg-(--bg-card) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/50">
    <form onSubmit={event => { event.preventDefault(); void submit(event.currentTarget) }} className="grid gap-4 p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><KeyRound size={19} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-base font-semibold">{t('Reset password', 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ')}</h2>
          <p className="mt-0.5 text-sm text-(--text-secondary) [overflow-wrap:anywhere]">{who}</p>
        </div>
        <button type="button" onClick={onClose} disabled={busy} aria-label={t('Close', 'បិទ')} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-hover) disabled:opacity-50"><X size={18} /></button>
      </div>
      <p className="rounded-xl bg-(--bg-elevated) p-3 text-xs leading-5 text-(--text-secondary)">{t('Choose a new password, then tell them in person or by private message. Their old password stops working and they are signed out on every device.', 'ជ្រើសពាក្យសម្ងាត់ថ្មី រួចប្រាប់ពួកគេផ្ទាល់ ឬតាមសារឯកជន។ ពាក្យសម្ងាត់ចាស់លែងដំណើរការ ហើយពួកគេត្រូវបានចាកចេញពីគ្រប់ឧបករណ៍។')}</p>
      <label className="grid gap-1.5 text-sm font-semibold">{t('New password', 'ពាក្យសម្ងាត់ថ្មី')}
        <PasswordInput name="password" aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} required minLength={8} maxLength={72} autoComplete="new-password" className={field} />
        <span className="text-xs font-normal text-(--text-secondary)">{t('At least 8 characters.', 'យ៉ាងតិច 8 តួអក្សរ។')}</span>
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">{t('Type it again', 'វាយម្តងទៀត')}
        <PasswordInput name="confirm" aria-invalid={error ? true : undefined} aria-describedby={error ? errorId : undefined} required minLength={8} maxLength={72} autoComplete="new-password" className={field} />
      </label>
      {error && <p id={errorId} role="alert" className="text-sm font-medium text-(--danger)">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="min-h-11 rounded-lg border border-(--bg-border) px-4 text-sm font-semibold hover:bg-(--bg-hover) disabled:opacity-50">{t('Cancel', 'បោះបង់')}</button>
        <button disabled={busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-(--primary) px-5 text-sm font-semibold text-(--text-invert) disabled:opacity-60">
          {busy && <LoaderCircle size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />}{t('Set new password', 'កំណត់ពាក្យសម្ងាត់ថ្មី')}
        </button>
      </div>
    </form>
  </dialog>
}
