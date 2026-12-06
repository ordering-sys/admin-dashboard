import type { CSSProperties } from 'react'
import { redirect } from 'next/navigation'
import { Users, ShieldCheck, WalletCards, ChefHat } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { tenantData } from '@/lib/tenant'
import { AddStaffButton } from '@/components/User/AddStaffButton'
import { getPlanSummary } from '@/lib/plan-summary'
import { TeamDirectory } from '@/components/User/TeamDirectory'
import { isAdmin, normalizeRole } from '@/lib/roles'
import { getT } from '@/lib/i18n-server'
import { getPlanLocks } from '@/lib/plan-lock'
import { getRestaurantPlan } from '@/lib/subscription'
import { Lock } from 'lucide-react'

export default async function UsersPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (!isAdmin(actor.role)) redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const t = await getT()

  const [{ data: users, error }, locks, plan] = await Promise.all([
    tenantData(actor).staff().order('created_at', { ascending: false }),
    getPlanLocks(actor.restaurantId).catch(() => null),
    getRestaurantPlan(actor.restaurantId),
  ])
  const summary = await getPlanSummary(actor.restaurantId).catch(() => null)
  const lockedIds = [...(locks?.lockedStaffIds ?? [])]

  return (
    <div className="mx-auto max-w-7xl space-y-6 text-(--text-primary)">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-(--primary)">
            <Users size={14} aria-hidden="true" />
            {t('THE PEOPLE BEHIND EVERY CUP', 'មនុស្សនៅពីក្រោយគ្រប់ពែង')}
          </span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t('Staff members', 'បុគ្គលិក')}</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-(--text-secondary)">
            {t('Manage your staff and their access to the café workspace.', 'គ្រប់គ្រងបុគ្គលិក និងសិទ្ធិចូលប្រើកន្លែងធ្វើការរបស់ហាង។')}
          </p>
        </div>
        <AddStaffButton used={locks?.activeStaff ?? null} limit={locks?.staffLimit ?? null} planName={plan.plan?.planName ?? ''} contact={summary?.contact ?? null} plans={summary?.plans ?? []} openRequest={summary?.openRequest ?? null} canPay={summary?.canPay ?? false} restaurantName={actor.restaurantName ?? ''} />
      </header>

      <dl className="grid grid-cols-3 gap-3">
        {([{ role: 'admin', icon: ShieldCheck, tone: 'var(--primary)' }, { role: 'cashier', icon: WalletCards, tone: 'var(--fresh)' }, { role: 'chef', icon: ChefHat, tone: 'var(--info)' }] as const).map(({ role, icon: Icon, tone }) => (
          <div key={role} className="admin-stat-card rounded-2xl border border-(--bg-border) bg-(--bg-card) p-4 sm:p-5" style={{ '--tone': tone } as CSSProperties}>
            <span className="admin-stat-icon absolute right-4 top-4 hidden size-10 place-items-center rounded-xl sm:grid"><Icon size={19} aria-hidden="true" /></span><dt className="text-xs font-medium text-(--text-secondary)">{role === 'admin' ? t('Admins', 'អ្នកគ្រប់គ្រង') : role === 'chef' ? t('Chefs', 'ចុងភៅ') : t('Cashiers', 'អ្នកគិតលុយ')}</dt>
            <dd className="mt-2 text-2xl font-semibold tabular-nums">{error ? '—' : users?.filter(user => normalizeRole(user.role) === role).length ?? 0}</dd>
          </div>
        ))}
      </dl>

      {locks && lockedIds.length > 0 && <div role="status" className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--warning,#d97706)_40%,var(--bg-border))] bg-[color-mix(in_srgb,var(--warning,#d97706)_8%,var(--bg-card))] p-4 text-sm">
        <Lock size={18} className="mt-0.5 shrink-0 text-(--warning,#d97706)" aria-hidden="true" />
        <div className="min-w-0 leading-relaxed">
          <p className="font-semibold">{t(`Your ${plan.plan?.planName ?? ''} plan allows ${locks.staffLimit} accounts, including you. ${locks.activeStaff} are active.`, `គម្រោង ${plan.plan?.planName ?? ''} អនុញ្ញាត ${locks.staffLimit} គណនី រួមទាំងអ្នក។ សកម្ម ${locks.activeStaff}។`)}</p>
          <p className="mt-1 text-(--text-secondary)">{t(`${lockedIds.length} newest staff ${lockedIds.length === 1 ? 'account is' : 'accounts are'} locked and can't sign in. Pause people who don't need access to choose who stays, or upgrade your plan.`, `គណនីបុគ្គលិកថ្មីបំផុត ${lockedIds.length} ត្រូវបានចាក់សោ ហើយមិនអាចចូលបានទេ។ សូមផ្អាកអ្នកដែលមិនត្រូវការ ដើម្បីជ្រើសរើសអ្នកដែលនៅ ឬដំឡើងគម្រោង។`)}</p>
        </div>
      </div>}

      <section aria-labelledby="team-list-heading" className="min-w-0 overflow-hidden rounded-2xl border border-(--bg-border) bg-(--bg-card)">
        <div className="flex flex-col gap-3 border-b border-(--bg-border) bg-(--bg-card) px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 id="team-list-heading" className="text-lg font-semibold">{t('Staff directory', 'បញ្ជីបុគ្គលិក')}</h2>
          </div>
          {!error && (
            <span className="w-fit rounded-full border border-(--bg-border) bg-(--bg-elevated) px-3 py-1 text-xs font-medium text-(--text-secondary)">
              {(users?.length ?? 0) === 1 ? t('1 member', 'សមាជិក 1 នាក់') : t(`${users?.length ?? 0} members`, `សមាជិក ${users?.length ?? 0} នាក់`)}
            </span>
          )}
        </div>

        {error ? (
          <div role="alert" className="m-5 rounded-xl border border-[color-mix(in_srgb,var(--danger)_25%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-4 text-sm text-(--danger)">
            {t('Could not load staff members. Please refresh to try again.', 'មិនអាចផ្ទុកបុគ្គលិកបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ដើម្បីព្យាយាមម្តងទៀត។')}
          </div>
        ) : <TeamDirectory users={users ?? []} currentUserId={actor.id} canManageRoles={true} lockedIds={lockedIds} />}
      </section>
    </div>
  )
}
