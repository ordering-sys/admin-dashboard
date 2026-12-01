'use client'

import { KeyRound, ShieldCheck, UserRound } from 'lucide-react'
import { signOut } from 'next-auth/react'
import type { FormState } from '@/lib/platform-schema'
import { PlatformForm } from '@/components/PlatformForm'
import { changeOwnPassword } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'
import { Avatar, Badge, PageHeading, card } from '@/components/platform/PlatformUi'

/** After a successful change the old session no longer counts, so sign out once the message has been read. */
async function changeAndSignOut(state: FormState, form: FormData): Promise<FormState> {
  const result = await changeOwnPassword(state, form)
  if (result.success) window.setTimeout(() => { void signOut({ callbackUrl: '/auth/login' }) }, 2500)
  return result
}

export function PlatformAccount({ name, email }: { name: string; email: string }) {
  const { t } = useI18n()
  return <div className="grid gap-6">
    <PageHeading icon={UserRound} title={t('My account', 'គណនីរបស់ខ្ញុំ')}
      description={t('Your super admin sign-in. Keep this password private: it controls every restaurant on the platform.', 'ការចូលជាអ្នកគ្រប់គ្រងប្រព័ន្ធរបស់អ្នក។ សូមរក្សាពាក្យសម្ងាត់នេះជាឯកជន៖ វាគ្រប់គ្រងភោជនីយដ្ឋានទាំងអស់លើប្រព័ន្ធ។')} />

    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <section className={`${card} p-5 sm:p-6`} aria-label={t('Account', 'គណនី')}>
        <div className="flex items-center gap-3">
          <Avatar name={name || email} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{name || t('Super admin', 'អ្នកគ្រប់គ្រងប្រព័ន្ធ')}</p>
            <p className="truncate text-sm text-(--text-secondary)" title={email}>{email}</p>
          </div>
        </div>
        <div className="mt-4"><Badge tone="primary" icon={ShieldCheck}>{t('Super admin', 'អ្នកគ្រប់គ្រងប្រព័ន្ធ')}</Badge></div>
      </section>

      <section className={card} aria-labelledby="change-password-title">
        <div className="flex items-center gap-3 border-b border-(--bg-border) px-5 py-4 sm:px-6">
          <span className="grid size-9 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><KeyRound size={17} aria-hidden /></span>
          <div><h2 id="change-password-title" className="text-base font-semibold">{t('Change password', 'ប្តូរពាក្យសម្ងាត់')}</h2>
            <p className="text-xs text-(--text-secondary)">{t('8–72 characters. Use a long phrase you don’t use anywhere else.', '8–72 តួអក្សរ។ សូមប្រើឃ្លាវែងដែលអ្នកមិនប្រើកន្លែងផ្សេង។')}</p></div>
        </div>
        <div className="max-w-lg p-5 sm:p-6">
          <PlatformForm action={changeAndSignOut} fields={[
            { name: 'current_password', label: { en: 'Current password', km: 'ពាក្យសម្ងាត់បច្ចុប្បន្ន' }, type: 'password', required: true },
            { name: 'password', label: { en: 'New password', km: 'ពាក្យសម្ងាត់ថ្មី' }, type: 'password', required: true },
            { name: 'confirm_password', label: { en: 'Confirm new password', km: 'បញ្ជាក់ពាក្យសម្ងាត់ថ្មី' }, type: 'password', required: true },
          ]} label={t('Change password', 'ប្តូរពាក្យសម្ងាត់')} />
        </div>
      </section>
    </div>
  </div>
}
