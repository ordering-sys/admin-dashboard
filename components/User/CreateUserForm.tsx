'use client'

import { useState, type FormEvent } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, LoaderCircle, UserPlus } from 'lucide-react'
import { StaffRoleSelect, type StaffRole } from './StaffRoleSelect'
import { useI18n } from '@/components/LanguageProvider'

const fieldClass = 'box-border h-12 w-full min-w-0 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3.5 py-0 text-base font-normal leading-normal text-(--text-primary) placeholder:text-(--text-secondary) transition-colors hover:border-(--text-secondary) focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow) sm:text-sm'
const labelClass = 'flex min-w-0 flex-col items-stretch gap-2 text-xs font-medium leading-5 text-(--text-secondary)'

export function CreateUserForm({ canCreateAdmin = false, onCreated, onCancel, onBusyChange }: { canCreateAdmin?: boolean; onCreated?: () => void; onCancel?: () => void; onBusyChange?: (busy: boolean) => void }) {
  const router = useRouter()
  const { t } = useI18n()
  const failed = t('Could not create user', 'មិនអាចបង្កើតអ្នកប្រើប្រាស់បានទេ')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState('')
  const [role, setRole] = useState<StaffRole>('cashier')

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
      if (!response.ok) throw new Error(result.error || failed)
      form.reset()
      setRole('cashier')
      const created = t('Account created. Your staff member can now sign in.', 'បានបង្កើតគណនី។ បុគ្គលិករបស់អ្នកអាចចូលបានហើយ។')
      setSuccess(created); notify('success', created)
      router.refresh()
      onCreated?.()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failed)
    } finally {
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return (
    <form onSubmit={submit} aria-busy={busy} className="grid gap-5 rounded-2xl bg-(--bg-card) p-5 sm:grid-cols-2 sm:p-6">
      <div className="flex items-start gap-3 pr-10 sm:col-span-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)">
          <UserPlus size={19} aria-hidden="true" />
        </span>
        <div>
          <h2 id="create-user-heading" className="text-lg font-semibold">{t('Create staff member', 'បង្កើតបុគ្គលិក')}</h2>
          <p id="create-user-description" className="mt-0.5 text-sm leading-relaxed text-(--text-secondary)">
            {t('Create a secure account and choose what they can access.', 'បង្កើតគណនីសុវត្ថិភាព ហើយជ្រើសរើសអ្វីដែលពួកគេអាចចូលប្រើបាន។')}
          </p>
        </div>
      </div>

      <label className={labelClass}>
        {t('Full name', 'ឈ្មោះពេញ')}
        <input
          name="name"
          autoFocus
          type="text"
          autoComplete="name"
          placeholder={t('e.g. Dara Sok', 'ឧ. សុខ ដារា')}
          required
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        {t('Email address', 'អាសយដ្ឋានអ៊ីមែល')}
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
        {t('Temporary password', 'ពាក្យសម្ងាត់បណ្តោះអាសន្ន')}
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          aria-describedby="create-user-password-help"
          placeholder={t('At least 8 characters', 'យ៉ាងហោចណាស់ 8 តួអក្សរ')}
          required
          className={fieldClass}
        />
        <span id="create-user-password-help" className="text-[11px] font-normal leading-relaxed">{t('Share these credentials privately with your staff member.', 'សូមចែករំលែកព័ត៌មានចូលនេះជាឯកជនជាមួយបុគ្គលិករបស់អ្នក។')}</span>
      </label>
      <div className={labelClass}>
        <span>{t('Workspace role', 'តួនាទីក្នុងកន្លែងធ្វើការ')}</span>
        <StaffRoleSelect name="role" value={role} onChange={setRole} includeAdmin={canCreateAdmin} disabled={busy} />
      </div>

      {success && <p role="status" className="flex items-start gap-2 rounded-xl bg-(--fresh-glow) p-3 text-sm text-(--fresh) sm:col-span-2"><CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0" />{success}</p>}
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-[color-mix(in_srgb,var(--danger)_25%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-3 text-sm text-(--danger) sm:col-span-2">
          <AlertCircle size={17} className="shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-(--bg-border) pt-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-end">
        {onCancel && <button type="button" disabled={busy} onClick={onCancel} className="rounded-xl border border-(--bg-border) px-5 py-3 text-sm font-medium text-(--text-secondary) hover:bg-(--bg-hover)">{t('Cancel', 'បោះបង់')}</button>}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) transition-[filter] hover:brightness-110 disabled:cursor-wait sm:w-auto"
        >
          {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <UserPlus size={17} aria-hidden="true" />}
          {busy ? t('Creating account…', 'កំពុងបង្កើតគណនី…') : t('Create staff member', 'បង្កើតបុគ្គលិក')}
        </button>
      </div>
    </form>
  )
}

