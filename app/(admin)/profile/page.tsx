import { redirect } from 'next/navigation'
import { BadgeCheck, Building2, QrCode, ShieldCheck, UserRound } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { ProfileForm } from './profile-form'
import { ShopNameForm } from './shop-name-form'
import { ReceiptQrForm } from './receipt-qr-form'

export default async function ProfilePage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const { data: account, error } = await createAdminClient().from('admin_users').select('name, email').eq('id', actor.id).eq('restaurant_id', actor.restaurantId).maybeSingle()
  const displayName = account?.name?.trim() || 'Administrator'
  const { data: restaurant } = await createAdminClient()
    .from('platform_restaurants')
    .select('receipt_qr_url')
    .eq('id', actor.restaurantId)
    .maybeSingle()
  const receiptQrUrl = (restaurant as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null

  return <div className="mx-auto max-w-6xl space-y-6 text-[var(--text-primary)]">
    <header className="rounded-2xl border border-[var(--bg-border)] bg-[radial-gradient(ellipse_at_100%_0,var(--primary-glow),transparent_60%)] bg-[color:var(--bg-card)] px-6 py-6 sm:px-8 sm:py-7">
      <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-[var(--primary)]"><UserRound size={14} aria-hidden="true" /> ACCOUNT SETTINGS</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">My profile</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--text-secondary)]">Manage your personal details and see your workspace access.</p>
    </header>
    {error || !account ? <div role="alert" className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-5 text-sm text-[var(--danger)]">Could not load your profile. Please refresh to try again.</div> :
      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.35fr)]">
        <section aria-labelledby="account-overview" className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
          <div className="border-b border-[var(--bg-border)] px-6 py-5 sm:px-8"><h2 className="text-lg font-semibold">Account overview</h2><p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">Your workspace identity and access.</p></div>
          <div className="px-6 py-6 sm:px-8 sm:py-7">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--primary-glow)] text-2xl font-bold text-[var(--primary)]">{displayName.charAt(0).toUpperCase()}</div>
            <h2 id="account-overview" className="mt-4 break-words text-lg font-semibold">{displayName}</h2>
            <p className="mt-1 break-all text-sm text-[var(--text-secondary)]">{account.email}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-glow)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)]"><BadgeCheck size={14} aria-hidden="true" /> Administrator</span>
            <dl className="mt-6 space-y-4 border-t border-[var(--bg-border)] pt-5">
              <div className="flex items-start gap-3"><span className="rounded-lg bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)]"><Building2 size={17} aria-hidden="true" /></span><div><dt className="text-xs text-[var(--text-secondary)]">Workspace</dt><dd className="mt-1 text-sm font-medium">{actor.restaurantName ?? 'Restaurant'}</dd></div></div>
              <div className="flex items-start gap-3"><span className="rounded-lg bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)]"><ShieldCheck size={17} aria-hidden="true" /></span><div><dt className="text-xs text-[var(--text-secondary)]">Access level</dt><dd className="mt-1 text-sm font-medium">Admin</dd></div></div>
            </dl>
          </div>
        </section>
        <div className="space-y-5">
          <section aria-labelledby="personal-information" className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
            <div className="border-b border-[var(--bg-border)] px-6 py-5 sm:px-8"><h2 id="personal-information" className="text-lg font-semibold">Personal information</h2><p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">Update the name associated with your account.</p></div>
            <div className="px-6 py-6 sm:px-8 sm:py-7"><ProfileForm name={account.name ?? ''} email={account.email ?? ''} /></div>
          </section>
          <section aria-labelledby="shop-information" className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
            <div className="border-b border-[var(--bg-border)] px-6 py-5 sm:px-8"><h2 id="shop-information" className="text-lg font-semibold">Shop information</h2><p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">Manage your shop identity.</p></div>
            <div className="px-6 py-6 sm:px-8 sm:py-7"><ShopNameForm name={actor.restaurantName ?? ''} /></div>
          </section>
          <section aria-labelledby="receipt-qr" className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
            <div className="border-b border-[var(--bg-border)] px-6 py-5 sm:px-8">
              <div className="flex items-center gap-2"><QrCode size={18} aria-hidden="true" className="text-[var(--primary)]" /><h2 id="receipt-qr" className="text-lg font-semibold">Receipt QR code</h2></div>
              <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">Upload or link a QR image that will appear at the bottom of every printed ticket.</p>
            </div>
            <div className="px-6 py-6 sm:px-8 sm:py-7"><ReceiptQrForm currentUrl={receiptQrUrl} /></div>
          </section>
        </div>
      </div>}
  </div>
}

