'use client'

import { useActionState, useEffect } from 'react'
import { LockKeyhole, Save, UserRound } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateProfile } from './actions'
import { useI18n } from '@/components/LanguageProvider'

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const { t } = useI18n()
  const [state, action, pending] = useActionState(updateProfile, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])

  return <form action={action} className="profile-form space-y-7">
    <div className="space-y-5">
      <div>
        <label htmlFor="name" className="block text-sm font-semibold text-(--text-primary)">{t('Display name', 'ឈ្មោះបង្ហាញ')} <span className="text-(--primary)" aria-hidden="true">*</span></label>
        <p id="name-hint" className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('This name identifies you in your workspace.', 'ឈ្មោះនេះសម្គាល់អ្នកក្នុងកន្លែងធ្វើការ។')}</p>
        <div className="relative mt-2.5">
          <UserRound size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-(--text-secondary)" />
          <input id="name" name="name" defaultValue={name} required maxLength={200} autoComplete="name" aria-describedby="name-hint" className="min-h-12 w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) py-3 pl-11 pr-4 text-sm text-(--text-primary) transition-colors hover:border-(--text-secondary) focus:border-(--primary)" />
        </div>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-(--text-primary)">{t('Email address', 'អាសយដ្ឋានអ៊ីមែល')}</label>
        <p id="email-hint" className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('Your sign-in email cannot be changed here.', 'មិនអាចប្តូរអ៊ីមែលចូលរបស់អ្នកនៅទីនេះបានទេ។')}</p>
        <div className="relative mt-2.5">
          <LockKeyhole size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-(--text-secondary)" />
          <input id="email" type="email" value={email} readOnly aria-describedby="email-hint" className="min-h-12 w-full rounded-xl border border-(--bg-border) bg-(--bg-elevated) py-3 pl-11 pr-4 text-sm text-(--text-secondary)" />
        </div>
      </div>
    </div>
    <div className="flex flex-col gap-3 border-t border-(--bg-border) pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-(--text-secondary)"><span className="text-(--primary)" aria-hidden="true">*</span> {t('Required field', 'វាលចាំបាច់')}</p>
      <button type="submit" disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"><Save size={16} aria-hidden="true" />{pending ? t('Saving...', 'កំពុងរក្សាទុក...') : t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ')}</button>
    </div>
  </form>
}



