import { redirect } from 'next/navigation'
import { CheckCircle2, PartyPopper } from 'lucide-react'
import { getAuthenticatedUser } from '@/lib/current-user'
import { getT } from '@/lib/i18n-server'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { LogoutButton } from '@/components/LogoutButton'
import { WelcomeForm } from './welcome-form'

export const metadata = { title: 'Welcome' }

/** Last onboarding step for an owner on a temporary password: own password + shop name. */
export default async function WelcomePage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')
  if (user.role !== 'admin' || !user.mustChangePassword) redirect('/')
  const t = await getT()
  const paid = user.workspaceReady
  return <div className="admin-workspace admin-auth" data-theme="dark"><main className="admin-auth-card w-full max-w-lg rounded-2xl p-8">
    <div className="admin-auth-top"><span className="admin-auth-brand"><span className="admin-auth-logo"><PartyPopper size={20} aria-hidden /></span>{t('Welcome', 'សូមស្វាគមន៍')}</span><LanguageSwitch /></div>
    <ol aria-label={t('Your setup', 'ការរៀបចំរបស់អ្នក')} className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
      {[{ label: t('Plan paid', 'បានបង់គម្រោង'), done: paid }, { label: t('Your password', 'ពាក្យសម្ងាត់របស់អ្នក'), current: true }, { label: t('Dashboard', 'ផ្ទាំងគ្រប់គ្រង') }].map(step =>
        <li key={step.label} aria-current={step.current ? 'step' : undefined} className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 ${step.current ? 'border-(--primary) text-(--primary)' : 'border-(--bg-border) text-(--text-secondary)'}`}>
          {step.done ? <CheckCircle2 size={18} className="text-(--fresh)" aria-hidden /> : <span aria-hidden className="grid size-[18px] place-items-center rounded-full border border-current text-[10px]">•</span>}{step.label}
        </li>)}
    </ol>
    <h1 className="admin-auth-title mt-6">{t('Make this account yours', 'ធ្វើឱ្យគណនីនេះជារបស់អ្នក')}</h1>
    <p className="admin-auth-subtitle">{t('You signed in with a temporary password. Choose your own and check your shop name, then your dashboard opens.', 'អ្នកបានចូលដោយពាក្យសម្ងាត់បណ្តោះអាសន្ន។ សូមជ្រើសពាក្យសម្ងាត់ផ្ទាល់ខ្លួន និងពិនិត្យឈ្មោះហាង បន្ទាប់មកផ្ទាំងគ្រប់គ្រងនឹងបើក។')}</p>
    <WelcomeForm shopName={user.restaurantName ?? ''} />
    <div className="mt-4"><LogoutButton /></div>
  </main></div>
}
