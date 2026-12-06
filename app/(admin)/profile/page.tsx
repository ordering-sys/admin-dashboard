import { redirect } from 'next/navigation'
import { BadgeCheck, Building2, ShieldCheck, UserRound } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { SettingsCard, SettingsHeader } from '@/components/SettingsCard'
import { SettingsTabs } from '@/components/SettingsTabs'
import { ProfileForm } from './profile-form'
import { SignOutDevicesForm } from './sign-out-devices-form'
import { ShopNameForm } from './shop-name-form'
import { ReceiptQrForm } from './receipt-qr-form'
import { ReceiptDesignForm } from './receipt-design-form'
import { loadReceiptConfig } from '@/lib/receipt-server'
import { getT } from '@/lib/i18n-server'

export default async function ProfilePage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const t = await getT()
  const db = createAdminClient()
  const { data: account, error } = await db.from('admin_users')
    .select('name, email').eq('id', actor.id).eq('restaurant_id', actor.restaurantId).maybeSingle()
  const displayName = account?.name?.trim() || t('Administrator', 'អ្នកគ្រប់គ្រង')
  const { data: restaurant } = await db.from('platform_restaurants')
    .select('receipt_qr_url').eq('id', actor.restaurantId).maybeSingle()
  const receiptQrUrl = (restaurant as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null
  const receipt = await loadReceiptConfig(actor.restaurantId)

  return <div className="mx-auto max-w-6xl space-y-5 text-(--text-primary)">
    <SettingsHeader icon={UserRound} overline={t('ACCOUNT SETTINGS', 'ការកំណត់គណនី')} title={t('My profile', 'ប្រវត្តិរូបរបស់ខ្ញុំ')} description={t('Your account and shop details.', 'ព័ត៌មានគណនី និងហាងរបស់អ្នក។')} />
    {error || !account ? <div role="alert" className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 text-sm text-(--danger)">{t('Could not load your profile. Please refresh to try again.', 'មិនអាចផ្ទុកប្រវត្តិរូបរបស់អ្នកបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ដើម្បីព្យាយាមម្តងទៀត។')}</div> :
      <SettingsTabs set="profile" label={t('Profile settings', 'ការកំណត់ប្រវត្តិរូប')} panels={{
        personal: <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
          <SettingsCard id="account-overview" title={t('Account overview', 'ទិដ្ឋភាពគណនី')} description={t('Your workspace identity and access.', 'អត្តសញ្ញាណ និងសិទ្ធិចូលប្រើកន្លែងធ្វើការរបស់អ្នក។')}>
            <div className="flex size-16 items-center justify-center rounded-2xl bg-(--primary-glow) text-2xl font-bold text-(--primary)">{displayName.charAt(0).toUpperCase()}</div>
            <p className="mt-4 wrap-break-word text-lg font-semibold">{displayName}</p>
            <p className="mt-1 break-all text-sm text-(--text-secondary)">{account.email}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-(--primary-glow) px-3 py-1.5 text-xs font-semibold text-(--primary)"><BadgeCheck size={14} aria-hidden="true" /> {t('Administrator', 'អ្នកគ្រប់គ្រង')}</span>
            <dl className="mt-6 grid gap-4 border-t border-(--bg-border) pt-5">
              <div className="flex items-start gap-3"><span className="rounded-lg bg-(--bg-elevated) p-2 text-(--text-secondary)"><Building2 size={17} aria-hidden="true" /></span><div><dt className="text-xs text-(--text-secondary)">{t('Workspace', 'កន្លែងធ្វើការ')}</dt><dd className="mt-1 text-sm font-medium">{actor.restaurantName ?? t('Restaurant', 'ភោជនីយដ្ឋាន')}</dd></div></div>
              <div className="flex items-start gap-3"><span className="rounded-lg bg-(--bg-elevated) p-2 text-(--text-secondary)"><ShieldCheck size={17} aria-hidden="true" /></span><div><dt className="text-xs text-(--text-secondary)">{t('Access level', 'កម្រិតសិទ្ធិ')}</dt><dd className="mt-1 text-sm font-medium">{t('Admin', 'អ្នកគ្រប់គ្រង')}</dd></div></div>
            </dl>
          </SettingsCard>
          <SettingsCard id="personal-information" title={t('Personal information', 'ព័ត៌មានផ្ទាល់ខ្លួន')} description={t('Update the name associated with your account.', 'ធ្វើបច្ចុប្បន្នភាពឈ្មោះដែលភ្ជាប់នឹងគណនីរបស់អ្នក។')}>
            <ProfileForm name={account.name ?? ''} email={account.email ?? ''} />
          </SettingsCard>
          <div className="lg:col-span-2"><SettingsCard id="signed-in-devices" title={t('Signed-in devices', 'ឧបករណ៍ដែលបានចូល')} description={t('Where your account is signed in.', 'កន្លែងដែលគណនីរបស់អ្នកបានចូល។')}>
            <SignOutDevicesForm />
          </SettingsCard></div>
        </div>,
        shop: <div className="grid items-start gap-5 lg:grid-cols-2">
          <SettingsCard id="shop-information" title={t('Shop name', 'ឈ្មោះហាង')} description={t('Shown to staff and on your guest website.', 'បង្ហាញដល់បុគ្គលិក និងនៅលើគេហទំព័រភ្ញៀវ។')}>
            <ShopNameForm name={actor.restaurantName ?? ''} />
          </SettingsCard>
        </div>,
        receipt: <div className="grid items-start gap-5">
          <SettingsCard id="receipt-design" overflowVisible title={t('Receipt design', 'ការរចនាវិក្កយបត្រ')} description={t('Make the printed receipt your own. Changes show in the preview straight away and apply to the next print.', 'រចនាវិក្កយបត្រដែលបោះពុម្ពតាមចិត្តអ្នក។ ការផ្លាស់ប្តូរបង្ហាញក្នុងការមើលជាមុនភ្លាមៗ ហើយអនុវត្តនៅការបោះពុម្ពបន្ទាប់។')}>
            {receipt.ready
              ? <ReceiptDesignForm initial={receipt.settings} defaults={receipt.defaults} shopName={actor.restaurantName ?? ''} logoUrl={receipt.logoUrl} qrUrl={receiptQrUrl} />
              : <p role="alert" className="text-sm text-(--danger)">{t('Unavailable. Apply RECEIPT-DESIGN-SETUP.sql and refresh.', 'មិនអាចប្រើបានទេ។ សូមអនុវត្ត RECEIPT-DESIGN-SETUP.sql ហើយផ្ទុកឡើងវិញ។')}</p>}
          </SettingsCard>
          <SettingsCard id="receipt-qr" title={t('Payment QR code', 'កូដ QR ទូទាត់')} description={t('Your KHQR or bank QR, printed at the bottom of every receipt.', 'KHQR ឬ QR ធនាគាររបស់អ្នក បោះពុម្ពនៅខាងក្រោមវិក្កយបត្រនីមួយៗ។')}>
            <ReceiptQrForm currentUrl={receiptQrUrl} />
          </SettingsCard>
        </div>,
      }} />}
  </div>
}
