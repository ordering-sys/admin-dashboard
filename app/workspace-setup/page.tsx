import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Building2, CalendarX2, CheckCircle2, Clock3, Mail, ShieldCheck } from 'lucide-react'
import { getAuthenticatedUser } from '@/lib/current-user'
import { homeForRole } from '@/lib/roles'
import { LogoutButton } from '@/components/LogoutButton'
import { createAdminClient } from '@/lib/supabase/admin'
import { LanguageSwitch } from '@/components/LanguageSwitch'
import { getT } from '@/lib/i18n-server'
import { PlanPicker } from '@/components/PlanPicker'
import { getPlanChoices, onlinePaymentReady } from '@/lib/plan-summary'
import { recheckOpenPayments } from '@/lib/bakong/payments'

export default async function WorkspaceSetupPage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')
  if (user.workspaceReady) redirect(homeForRole(user.role))
  const db = createAdminClient()
  const [t, restaurant, settings] = await Promise.all([
    getT(),
    user.restaurantId ? db.from('platform_restaurants').select('name').eq('id', user.restaurantId).maybeSingle() : Promise.resolve({ data: null }),
    db.from('platform_settings').select('support_email').limit(1).maybeSingle(),
  ])
  const supportEmail = settings.data?.support_email
  const canContactSupport = typeof supportEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)
  if (user.subscription === 'ended' || user.subscription === 'unverified') {
    const ended = user.subscription === 'ended'
    // Owner of a shop whose plan ended: pay with KHQR to reopen. The last plan is marked current.
    const canPay = ended && user.role === 'admin' && !!user.restaurantId && onlinePaymentReady()
    let plans: Awaited<ReturnType<typeof getPlanChoices>> = []
    // A new shop opened with "Owner pays first" has never paid: welcome them instead of "ended".
    let firstPayment = false
    if (canPay && user.restaurantId) {
      // First: a QR paid a moment ago may only be recorded by this recheck, and it changes the
      // last plan and the paid count read below. After it, those reads run together.
      await recheckOpenPayments(user.restaurantId)
      const restaurantId = user.restaurantId
      const [choices, { count }] = await Promise.all([
        db.from('platform_subscriptions').select('plan_id').eq('restaurant_id', restaurantId).neq('status', 'cancelled').order('period_end', { ascending: false }).limit(1).maybeSingle()
          .then(({ data: last }) => getPlanChoices(last?.plan_id ? String(last.plan_id) : null)),
        db.from('platform_payments').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId).eq('status', 'paid'),
      ])
      plans = choices
      firstPayment = count === 0
    }
    return <div className="admin-workspace admin-auth" data-theme="dark"><main className="admin-auth-card w-full max-w-lg rounded-2xl p-8">
      <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
      <span className="admin-auth-logo"><CalendarX2 size={30} /></span>
      <span className="admin-eyebrow">{firstPayment ? t('Step 1 of 3 · Pay for your plan', 'ជំហានទី ១ នៃ ៣ · បង់ថ្លៃគម្រោង') : t('Subscription', 'ការជាវ')}</span>
      <h1 className="mt-4 text-3xl font-semibold">{firstPayment ? t('Welcome! Pay to open your shop.', 'សូមស្វាគមន៍! បង់ប្រាក់ដើម្បីបើកហាងរបស់អ្នក។') : ended ? t('Your subscription has ended.', 'ការជាវរបស់អ្នកបានផុតកំណត់។') : t('We couldn’t check your subscription.', 'យើងមិនអាចពិនិត្យការជាវរបស់អ្នកបានទេ។')}</h1>
      {restaurant.data?.name && <p className="mt-3 text-base font-semibold text-(--primary)">{restaurant.data.name}</p>}
      <p className="mt-3 text-sm leading-7 text-(--text-secondary)">{firstPayment ? t('Choose your plan and pay with any Bakong KHQR banking app. Your shop opens as soon as the payment arrives, and you get a receipt.', 'ជ្រើសគម្រោង ហើយបង់ដោយកម្មវិធីធនាគារ Bakong KHQR ណាមួយ។ ហាងរបស់អ្នកបើកភ្លាមៗពេលទទួលបានប្រាក់ ហើយអ្នកទទួលបានបង្កាន់ដៃ។') : ended
        ? t('Your workspace and table ordering are paused. Contact us to renew and everything opens again right away.', 'កន្លែងធ្វើការ និងការកុម្ម៉ង់តាមតុរបស់អ្នកត្រូវបានផ្អាក។ សូមទាក់ទងយើងដើម្បីបន្ត ហើយអ្វីៗនឹងបើកវិញភ្លាមៗ។')
        : t('Please try again in a moment. If this keeps happening, contact platform support.', 'សូមព្យាយាមម្តងទៀតបន្តិចទៀត។ ប្រសិនបើនៅតែកើតឡើង សូមទាក់ទងផ្នែកជំនួយប្រព័ន្ធ។')}</p>
      {ended && !firstPayment && <p className="my-6 flex items-start gap-3 rounded-xl border border-(--bg-border) p-5 text-sm leading-6"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-(--fresh)" />{t('Your menu, tables, orders, and staff accounts are kept safe. Nothing is deleted.', 'ម៉ឺនុយ តុ ការកុម្ម៉ង់ និងគណនីបុគ្គលិករបស់អ្នកត្រូវបានរក្សាទុកដោយសុវត្ថិភាព។ គ្មានអ្វីត្រូវបានលុបទេ។')}</p>}
      {canPay && plans.length > 0 && <section aria-labelledby="renew-title" className="mb-6 grid gap-3">
        <h2 id="renew-title" className="text-sm font-semibold">{firstPayment ? t('Your plan', 'គម្រោងរបស់អ្នក') : t('Renew now with KHQR', 'បន្តឥឡូវនេះតាម KHQR')}</h2>
        {!firstPayment && <p className="text-xs leading-5 text-(--text-secondary)">{t('Pay for a plan and your workspace opens again as soon as the payment arrives.', 'បង់ថ្លៃគម្រោង ហើយកន្លែងធ្វើការរបស់អ្នកនឹងបើកវិញភ្លាមៗពេលទទួលបានការបង់ប្រាក់។')}</p>}
        <PlanPicker plans={plans} canPay reopenOnPaid firstPayment={firstPayment} />
      </section>}
      {canContactSupport && <a href={`mailto:${encodeURIComponent(supportEmail)}?subject=${encodeURIComponent(t('Subscription renewal', 'ការបន្តការជាវ'))}`} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)"><Mail size={16} />{t('Contact us to renew', 'ទាក់ទងយើងដើម្បីបន្ត')}</a>}
      <Link href="/" className="mb-4 flex min-h-11 items-center justify-center rounded-lg bg-(--primary) px-4 py-3 text-sm font-semibold text-(--text-invert)">{t('Check again', 'ពិនិត្យម្តងទៀត')}</Link>
      <LogoutButton />
    </main></div>
  }
  return <div className="admin-workspace admin-auth" data-theme="dark"><main className="admin-auth-card w-full max-w-lg rounded-2xl p-8">
    <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
    <span className="admin-auth-logo"><Building2 size={30} /></span>
    <span className="admin-eyebrow">{t('Restaurant workspace', 'កន្លែងធ្វើការភោជនីយដ្ឋាន')}</span>
    <h1 className="mt-4 text-3xl font-semibold">{t('Your workspace is being prepared.', 'កន្លែងធ្វើការរបស់អ្នកកំពុងត្រូវបានរៀបចំ។')}</h1>
    {restaurant.data?.name && <p className="mt-3 text-base font-semibold text-(--primary)">{restaurant.data.name}</p>}
    <p className="mt-3 text-sm leading-7 text-(--text-secondary)">{user.restaurantId ? t('You’re signed in successfully. Your restaurant is approved, and its workspace is waiting for activation.', 'អ្នកបានចូលដោយជោគជ័យ។ ភោជនីយដ្ឋានរបស់អ្នកត្រូវបានអនុម័ត ហើយកន្លែងធ្វើការកំពុងរង់ចាំការដំណើរការ។') : t('You’re signed in successfully. The platform owner needs to assign your account to a restaurant before you can open a workspace.', 'អ្នកបានចូលដោយជោគជ័យ។ ម្ចាស់ប្រព័ន្ធត្រូវភ្ជាប់គណនីរបស់អ្នកទៅភោជនីយដ្ឋានមួយ មុនពេលអ្នកអាចបើកកន្លែងធ្វើការ។')}</p>
    <ol aria-label={t('Workspace setup progress', 'វឌ្ឍនភាពនៃការរៀបចំកន្លែងធ្វើការ')} className="my-7 grid list-none gap-5 rounded-xl border border-(--bg-border) p-5 text-sm">
      <li className="flex items-start gap-3"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-(--fresh)" /><div><p className="font-semibold">{t('Account verified', 'គណនីត្រូវបានផ្ទៀងផ្ទាត់')}</p><p className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('Your login details are valid.', 'ព័ត៌មានចូលរបស់អ្នកត្រឹមត្រូវ។')}</p></div></li>
      <li className="flex items-start gap-3">{user.restaurantId ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-(--fresh)" /> : <Clock3 size={18} className="mt-0.5 shrink-0 text-(--primary)" />}<div><p className="font-semibold">{user.restaurantId ? t('Restaurant approved', 'ភោជនីយដ្ឋានត្រូវបានអនុម័ត') : t('Restaurant assignment pending', 'កំពុងរង់ចាំការភ្ជាប់ភោជនីយដ្ឋាន')}</p><p className="mt-1 text-xs leading-5 text-(--text-secondary)">{user.restaurantId ? t('The platform owner has approved your restaurant.', 'ម្ចាស់ប្រព័ន្ធបានអនុម័តភោជនីយដ្ឋានរបស់អ្នក។') : t('Contact the platform owner to connect your account to the correct restaurant.', 'សូមទាក់ទងម្ចាស់ប្រព័ន្ធ ដើម្បីភ្ជាប់គណនីរបស់អ្នកទៅភោជនីយដ្ឋានត្រឹមត្រូវ។')}</p></div></li>
      <li aria-current="step" className="flex items-start gap-3"><Clock3 size={18} className="mt-0.5 shrink-0 text-(--primary)" /><div><p className="font-semibold">{t('Workspace activation pending', 'កំពុងរង់ចាំការដំណើរការកន្លែងធ្វើការ')}</p><p className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('The platform team is preparing access to your restaurant’s menu, tables, orders, and staff.', 'ក្រុមប្រព័ន្ធកំពុងរៀបចំការចូលប្រើម៉ឺនុយ តុ ការកុម្ម៉ង់ និងបុគ្គលិករបស់ភោជនីយដ្ឋានអ្នក។')}</p></div></li>
    </ol>
    <p className="mb-5 text-xs leading-6 text-(--text-secondary)">{t('No action is needed from you here. Once the platform team completes setup, your next status check will open your workspace automatically.', 'អ្នកមិនចាំបាច់ធ្វើអ្វីទេ។ នៅពេលក្រុមប្រព័ន្ធរៀបចំរួច ការពិនិត្យស្ថានភាពលើកក្រោយនឹងបើកកន្លែងធ្វើការរបស់អ្នកដោយស្វ័យប្រវត្តិ។')}</p>
    {canContactSupport && <a href={`mailto:${encodeURIComponent(supportEmail)}`} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)"><Mail size={16} />{t('Contact platform support', 'ទាក់ទងផ្នែកជំនួយប្រព័ន្ធ')}</a>}
    <Link href="/" className="mb-4 flex min-h-11 items-center justify-center rounded-lg bg-(--primary) px-4 py-3 text-sm font-semibold text-(--text-invert)">{t('Check workspace status', 'ពិនិត្យស្ថានភាពកន្លែងធ្វើការ')}</Link>
    <LogoutButton />
  </main></div>
}
