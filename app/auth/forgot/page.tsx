import Link from 'next/link'
import { ArrowLeft, ChefHat, KeyRound, Phone, Send, ShieldCheck, Store } from 'lucide-react'
import { getT } from '@/lib/i18n-server'
import { createAdminClient } from '@/lib/supabase/admin'
import { contactFromSettings, phoneHref, telegramHref } from '@/lib/support-contact'
import { LanguageSwitch } from '@/components/LanguageSwitch'

export const metadata = { title: 'Forgot password' }

/**
 * There is no email reset: a person who forgot their password asks whoever manages their account.
 * Staff ask their shop owner (Users -> Reset password); shop owners ask platform support (Clients ->
 * Manage admin account); super admins ask another super admin or use ADD-SUPER-ADMIN.sql.
 */
export default async function ForgotPasswordPage() {
  const t = await getT()
  // Only the public support contact is read, the same one shown on the Plans page.
  const { data } = await createAdminClient().from('platform_settings').select('*').limit(1).maybeSingle()
  const contact = contactFromSettings(data as Record<string, unknown> | null)

  const steps = [
    { icon: ChefHat, who: t('Cashier or chef', 'អ្នកគិតលុយ ឬចុងភៅ'), what: t('Ask your shop owner. They set a new password for you from Users → Reset password.', 'សូមសួរម្ចាស់ហាងរបស់អ្នក។ ពួកគេកំណត់ពាក្យសម្ងាត់ថ្មីឱ្យអ្នកពី អ្នកប្រើប្រាស់ → កំណត់ពាក្យសម្ងាត់ឡើងវិញ។') },
    { icon: Store, who: t('Shop owner', 'ម្ចាស់ហាង'), what: t('Message platform support below with your shop name and sign-in email. We check it is you, then send you a new password privately.', 'ផ្ញើសារទៅផ្នែកជំនួយខាងក្រោម ជាមួយឈ្មោះហាង និងអ៊ីមែលចូលរបស់អ្នក។ យើងផ្ទៀងផ្ទាត់ថាជាអ្នក រួចផ្ញើពាក្យសម្ងាត់ថ្មីដល់អ្នកដោយឯកជន។') },
    { icon: ShieldCheck, who: t('Platform team', 'ក្រុមប្រព័ន្ធ'), what: t('Ask another platform owner to reset it for you.', 'សូមស្នើម្ចាស់ប្រព័ន្ធម្នាក់ទៀតឱ្យកំណត់វាឡើងវិញសម្រាប់អ្នក។') },
  ]

  return <div className="admin-workspace admin-auth" data-theme="dark">
    <main className="admin-auth-card w-full max-w-md">
      <div className="admin-auth-top">
        <span className="admin-auth-brand"><span className="admin-auth-logo"><Store size={20} aria-hidden="true" /></span>{t('Ordering Platform', 'ប្រព័ន្ធកុម្ម៉ង់')}</span>
        <LanguageSwitch />
      </div>
      <div className="admin-auth-heading">
        <h1 className="admin-auth-title flex items-center gap-2"><KeyRound size={24} className="text-(--primary)" aria-hidden="true" />{t('Forgot your password?', 'ភ្លេចពាក្យសម្ងាត់?')}</h1>
        <p className="admin-auth-subtitle">{t('For your safety, passwords are reset by a person who knows you, not by email. Find your role:', 'ដើម្បីសុវត្ថិភាព ពាក្យសម្ងាត់ត្រូវបានកំណត់ឡើងវិញដោយអ្នកដែលស្គាល់អ្នក មិនមែនតាមអ៊ីមែលទេ។ សូមរកតួនាទីរបស់អ្នក៖')}</p>
      </div>

      <ol className="mt-6 grid gap-3">
        {steps.map(({ icon: Icon, who, what }) => <li key={who} className="flex gap-3 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-(--primary-glow) text-(--primary)"><Icon size={18} aria-hidden="true" /></span>
          <div className="min-w-0"><p className="text-sm font-semibold">{who}</p><p className="mt-1 text-xs leading-5 text-(--text-secondary)">{what}</p></div>
        </li>)}
      </ol>

      {(contact.telegram || contact.phone) && <div className="mt-5 grid gap-2">
        <p className="text-xs font-semibold text-(--text-secondary)">{t('Platform support', 'ផ្នែកជំនួយប្រព័ន្ធ')}</p>
        <div className="flex flex-wrap gap-2">
          {contact.telegram && <a href={telegramHref(contact.telegram)} target="_blank" rel="noopener noreferrer" className="admin-auth-submit inline-flex flex-1 items-center justify-center gap-2"><Send size={17} aria-hidden="true" />{t('Message on Telegram', 'ផ្ញើសារតាម Telegram')}</a>}
          {contact.phone && <a href={phoneHref(contact.phone)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-(--bg-border) px-4 text-sm font-semibold"><Phone size={16} aria-hidden="true" />{contact.phone}</a>}
        </div>
      </div>}

      <footer className="admin-auth-footer">
        <Link href="/auth/login" className="inline-flex items-center justify-center gap-1.5 font-semibold text-(--primary)"><ArrowLeft size={14} aria-hidden="true" />{t('Back to sign in', 'ត្រឡប់ទៅចូល')}</Link>
      </footer>
    </main>
  </div>
}
