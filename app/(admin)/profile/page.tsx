import { redirect } from 'next/navigation'
import { BadgeCheck, Building2, QrCode, ShieldCheck, UserRound } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { ProfileForm } from './profile-form'
import { ShopNameForm } from './shop-name-form'
import { PublicShopInfoForm } from './public-shop-info-form'
import { ReceiptQrForm } from './receipt-qr-form'
import { PublicAppearanceForm } from './public-appearance-form'
import { ProfileTabs } from './profile-tabs'
import { SeasonalTemplateForm } from './seasonal-template-form'
import { ownerSiteHref } from '@/lib/owner-site'

function SettingsCard({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
  return <section aria-labelledby={id} className={`${id === 'seasonal-templates' ? 'overflow-visible' : 'overflow-hidden'} rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]`}>
    <div className="border-b border-[var(--bg-border)] px-5 py-5 sm:px-8">
      <h2 id={id} className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">{description}</p>
    </div>
    <div className="px-5 py-6 sm:px-8 sm:py-7">{children}</div>
  </section>
}

export default async function ProfilePage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const db = createAdminClient()
  const { data: account, error } = await db.from('admin_users')
    .select('name, email').eq('id', actor.id).eq('restaurant_id', actor.restaurantId).maybeSingle()
  const displayName = account?.name?.trim() || 'Administrator'
  const { data: restaurant } = await db.from('platform_restaurants')
    .select('receipt_qr_url').eq('id', actor.restaurantId).maybeSingle()
  const receiptQrUrl = (restaurant as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null
  const { data: publicInfo, error: publicInfoError } = await db.from('platform_restaurants')
    .select('public_description, public_about_quote, public_address, public_phone, public_email, public_hours')
    .eq('id', actor.restaurantId).maybeSingle()
  const { data: appearance, error: appearanceError } = await db.from('platform_restaurants')
    .select('public_accent_color, public_glass_color').eq('id', actor.restaurantId).maybeSingle()
  const { data: seasonal, error: seasonalError } = await db.from('platform_restaurants')
    .select('public_template_key, public_template_starts_at, public_template_ends_at').eq('id', actor.restaurantId).maybeSingle()

  return <div className="mx-auto max-w-6xl space-y-5 text-[var(--text-primary)]">
    <header className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] px-5 py-6 sm:px-8">
      <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-[var(--primary)]"><UserRound size={14} aria-hidden="true" /> ACCOUNT SETTINGS</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">My profile</h1>
      <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Choose a tab to manage your account and guest website.</p>
    </header>
    {error || !account ? <div role="alert" className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-5 text-sm text-[var(--danger)]">Could not load your profile. Please refresh to try again.</div> :
      <ProfileTabs panels={{
        personal: <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
          <SettingsCard id="account-overview" title="Account overview" description="Your workspace identity and access.">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-[var(--primary-glow)] text-2xl font-bold text-[var(--primary)]">{displayName.charAt(0).toUpperCase()}</div>
            <p className="mt-4 break-words text-lg font-semibold">{displayName}</p>
            <p className="mt-1 break-all text-sm text-[var(--text-secondary)]">{account.email}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-glow)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)]"><BadgeCheck size={14} aria-hidden="true" /> Administrator</span>
            <dl className="mt-6 grid gap-4 border-t border-[var(--bg-border)] pt-5">
              <div className="flex items-start gap-3"><span className="rounded-lg bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)]"><Building2 size={17} aria-hidden="true" /></span><div><dt className="text-xs text-[var(--text-secondary)]">Workspace</dt><dd className="mt-1 text-sm font-medium">{actor.restaurantName ?? 'Restaurant'}</dd></div></div>
              <div className="flex items-start gap-3"><span className="rounded-lg bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)]"><ShieldCheck size={17} aria-hidden="true" /></span><div><dt className="text-xs text-[var(--text-secondary)]">Access level</dt><dd className="mt-1 text-sm font-medium">Admin</dd></div></div>
            </dl>
          </SettingsCard>
          <SettingsCard id="personal-information" title="Personal information" description="Update the name associated with your account.">
            <ProfileForm name={account.name ?? ''} email={account.email ?? ''} />
          </SettingsCard>
        </div>,
        shop: <SettingsCard id="shop-information" title="Shop information" description="Manage your shop identity.">
          <ShopNameForm name={actor.restaurantName ?? ''} />
        </SettingsCard>,
        about: <SettingsCard id="public-shop-information" title="About & Contact pages" description="These details are public to guests who open your shop website. Leave a field empty to hide it or use the page default.">
          {publicInfoError || !publicInfo ? <p role="alert" className="text-sm text-[var(--danger)]">Public shop information is unavailable. Apply the public profile database setup and refresh.</p> : <PublicShopInfoForm info={publicInfo} />}
        </SettingsCard>,
        colors: <SettingsCard id="public-appearance" title="Guest website colors" description="Choose the normal accent and glass tint. A seasonal template temporarily takes priority while it is active.">
          {appearanceError || !appearance ? <p role="alert" className="text-sm text-[var(--danger)]">Colors are unavailable. Apply PUBLIC-APPEARANCE-SETUP.sql and refresh.</p> : <PublicAppearanceForm appearance={appearance} />}
        </SettingsCard>,
        seasonal: <SettingsCard id="seasonal-templates" title="Seasonal themes" description="Choose a locked festive design, preview it live, and decide when guests see it.">
          {seasonalError || !seasonal ? <p role="alert" className="text-sm text-[var(--danger)]">Seasonal templates are unavailable. Apply SEASONAL-TEMPLATE-SETUP.sql and refresh.</p> : <SeasonalTemplateForm setting={seasonal} previewBase={ownerSiteHref('/')} />}
        </SettingsCard>,
        receipt: <SettingsCard id="receipt-qr" title="Receipt QR code" description="Upload or link a QR image that will appear at the bottom of every printed ticket.">
          <div className="mb-4 inline-flex size-10 items-center justify-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]"><QrCode size={20} aria-hidden="true" /></div>
          <ReceiptQrForm currentUrl={receiptQrUrl} />
        </SettingsCard>,
      }} />}
  </div>
}
