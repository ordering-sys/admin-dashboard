'use client'

import { useActionState } from 'react'
import { AlertCircle, ArrowRight, LoaderCircle } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { PasswordInput } from '@/components/PasswordInput'
import { completeWelcome, type WelcomeState } from './actions'

export function WelcomeForm({ shopName }: { shopName: string }) {
  const { t } = useI18n()
  const [state, action, pending] = useActionState<WelcomeState, FormData>(completeWelcome, {})
  return <form action={action} className="admin-auth-form mt-6 flex flex-col gap-5">
    {state.error && <div role="alert" className="admin-auth-banner"><AlertCircle size={18} aria-hidden /><p>{state.error}</p></div>}
    <div className="admin-auth-field">
      <label htmlFor="shop_name" className="admin-auth-label">{t('Shop name', 'ឈ្មោះហាង')}</label>
      <input id="shop_name" name="shop_name" defaultValue={shopName} required maxLength={200} className="admin-auth-input w-full rounded-lg border px-4 py-2" />
      <p className="mt-1.5 text-xs text-(--text-secondary)">{t('Shown on your dashboard, receipts and guest website.', 'បង្ហាញលើផ្ទាំងគ្រប់គ្រង បង្កាន់ដៃ និងគេហទំព័រភ្ញៀវ។')}</p>
    </div>
    <div className="admin-auth-field">
      <label htmlFor="current_password" className="admin-auth-label">{t('Temporary password', 'ពាក្យសម្ងាត់បណ្តោះអាសន្ន')}</label>
      <PasswordInput id="current_password" name="current_password" required autoComplete="current-password" className="admin-auth-input w-full rounded-lg border px-4 py-2" />
    </div>
    <div className="admin-auth-field">
      <label htmlFor="password" className="admin-auth-label">{t('New password', 'ពាក្យសម្ងាត់ថ្មី')}</label>
      <PasswordInput id="password" name="password" required minLength={8} maxLength={72} autoComplete="new-password" className="admin-auth-input w-full rounded-lg border px-4 py-2" />
      <p className="mt-1.5 text-xs text-(--text-secondary)">{t('At least 8 characters. Only you will know it.', 'យ៉ាងតិច 8 តួអក្សរ។ មានតែអ្នកទេដែលដឹង។')}</p>
    </div>
    <div className="admin-auth-field">
      <label htmlFor="confirm_password" className="admin-auth-label">{t('Type the new password again', 'វាយពាក្យសម្ងាត់ថ្មីម្តងទៀត')}</label>
      <PasswordInput id="confirm_password" name="confirm_password" required minLength={8} maxLength={72} autoComplete="new-password" className="admin-auth-input w-full rounded-lg border px-4 py-2" />
    </div>
    <button disabled={pending} className="admin-auth-submit inline-flex items-center justify-center gap-2">
      {pending ? <LoaderCircle size={17} className="animate-spin motion-reduce:animate-none" aria-hidden /> : null}{t('Save and open my dashboard', 'រក្សាទុក និងបើកផ្ទាំងគ្រប់គ្រង')}{!pending && <ArrowRight size={17} aria-hidden />}
    </button>
  </form>
}
