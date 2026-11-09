import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Building2, CalendarX2, CheckCircle2, Clock3, Mail, ShieldCheck } from 'lucide-react'
import { getAuthenticatedUser } from '@/lib/current-user'
import { homeForRole } from '@/lib/roles'
import { LogoutButton } from '@/components/LogoutButton'
import { createAdminClient } from '@/lib/supabase/admin'

export default async function WorkspaceSetupPage() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')
  if (user.workspaceReady) redirect(homeForRole(user.role))
  const db = createAdminClient()
  const [restaurant, settings] = await Promise.all([
    user.restaurantId ? db.from('platform_restaurants').select('name').eq('id', user.restaurantId).maybeSingle() : Promise.resolve({ data: null }),
    db.from('platform_settings').select('support_email').limit(1).maybeSingle(),
  ])
  const supportEmail = settings.data?.support_email
  const canContactSupport = typeof supportEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)
  if (user.subscription === 'ended' || user.subscription === 'unverified') {
    const ended = user.subscription === 'ended'
    return <div className="admin-workspace admin-auth" data-theme="dark"><main className="admin-auth-card w-full max-w-lg rounded-2xl p-8">
      <span className="admin-auth-logo"><CalendarX2 size={30} /></span>
      <span className="admin-eyebrow">SUBSCRIPTION</span>
      <h1 className="mt-4 text-3xl font-semibold">{ended ? 'Your subscription has ended.' : 'We couldn’t check your subscription.'}</h1>
      {restaurant.data?.name && <p className="mt-3 text-base font-semibold text-[var(--primary)]">{restaurant.data.name}</p>}
      <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">{ended
        ? 'Your workspace and table ordering are paused. Contact us to renew and everything opens again right away.'
        : 'Please try again in a moment. If this keeps happening, contact platform support.'}</p>
      {ended && <p className="my-6 flex items-start gap-3 rounded-xl border border-[var(--bg-border)] p-5 text-sm leading-6"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-[var(--fresh)]" />Your menu, tables, orders, and staff accounts are kept safe. Nothing is deleted.</p>}
      {canContactSupport && <a href={`mailto:${encodeURIComponent(supportEmail)}?subject=${encodeURIComponent('Subscription renewal')}`} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--primary)]"><Mail size={16} />Contact us to renew</a>}
      <Link href="/" className="mb-4 flex min-h-11 items-center justify-center rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--text-invert)]">Check again</Link>
      <LogoutButton />
    </main></div>
  }
  return <div className="admin-workspace admin-auth" data-theme="dark"><main className="admin-auth-card w-full max-w-lg rounded-2xl p-8">
    <span className="admin-auth-logo"><Building2 size={30} /></span>
    <span className="admin-eyebrow">RESTAURANT WORKSPACE</span>
    <h1 className="mt-4 text-3xl font-semibold">Your workspace is being prepared.</h1>
    {restaurant.data?.name && <p className="mt-3 text-base font-semibold text-[var(--primary)]">{restaurant.data.name}</p>}
    <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">{user.restaurantId ? 'You’re signed in successfully. Your restaurant is approved, and its workspace is waiting for activation.' : 'You’re signed in successfully. The platform owner needs to assign your account to a restaurant before you can open a workspace.'}</p>
    <ol aria-label="Workspace setup progress" className="my-7 grid list-none gap-5 rounded-xl border border-[var(--bg-border)] p-5 text-sm">
      <li className="flex items-start gap-3"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--fresh)]" /><div><p className="font-semibold">Account verified</p><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">Your login details are valid.</p></div></li>
      <li className="flex items-start gap-3">{user.restaurantId ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--fresh)]" /> : <Clock3 size={18} className="mt-0.5 shrink-0 text-[var(--primary)]" />}<div><p className="font-semibold">{user.restaurantId ? 'Restaurant approved' : 'Restaurant assignment pending'}</p><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{user.restaurantId ? 'The platform owner has approved your restaurant.' : 'Contact the platform owner to connect your account to the correct restaurant.'}</p></div></li>
      <li aria-current="step" className="flex items-start gap-3"><Clock3 size={18} className="mt-0.5 shrink-0 text-[var(--primary)]" /><div><p className="font-semibold">Workspace activation pending</p><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">The platform team is preparing access to your restaurant’s menu, tables, orders, and staff.</p></div></li>
    </ol>
    <p className="mb-5 text-xs leading-6 text-[var(--text-secondary)]">No action is needed from you here. Once the platform team completes setup, your next status check will open your workspace automatically.</p>
    {canContactSupport && <a href={`mailto:${encodeURIComponent(supportEmail)}`} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--primary)]"><Mail size={16} />Contact platform support</a>}
    <Link href="/" className="mb-4 flex min-h-11 items-center justify-center rounded-lg bg-[var(--primary)] px-4 py-3 text-sm font-semibold text-[var(--text-invert)]">Check workspace status</Link>
    <LogoutButton />
  </main></div>
}
