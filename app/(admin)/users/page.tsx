import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
<<<<<<< HEAD
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { CreateUserModal } from '@/components/User/CreateUserModal'
import { TeamDirectory } from '@/components/User/TeamDirectory'
import { isAdmin, normalizeRole } from '@/lib/roles'
=======
import { requireRestaurantUser } from '@/lib/current-user'
import { tenantData } from '@/lib/tenant'
import { CreateUserForm } from './create-user-form'
import { UserRole } from './user-role'
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107

export default async function UsersPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
<<<<<<< HEAD
  if (!isAdmin(actor.role)) redirect(actor.role === 'chef' ? '/kds' : '/dashboard')

  let query = createAdminClient()
    .from('admin_users')
    .select('id, name, email, role')
    .order('created_at', { ascending: false })

  // Exclude hidden accounts on the server, including from counts and search.
  if (actor.accountRole !== 'super_admin') query = query.neq('role', 'super_admin')
  const { data: users, error } = await query

  return (
    <div className="mx-auto max-w-7xl space-y-6 text-[var(--text-primary)]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-[var(--primary)]">
            <Users size={14} aria-hidden="true" />
            THE PEOPLE BEHIND EVERY CUP
          </span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Team members</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Manage your team and their access to the café workspace.
          </p>
        </div>
        <CreateUserModal canCreateAdmin={actor.role === 'super_admin'} />
      </header>

      <dl className="grid grid-cols-3 gap-3">
        {(['admin', 'cashier', 'chef'] as const).map(role => (
          <div key={role} className="rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-4 sm:p-5">
            <dt className="text-xs font-medium text-[var(--text-secondary)]">{role === 'admin' ? 'Admins' : role === 'chef' ? 'Chefs' : 'Cashiers'}</dt>
            <dd className="mt-2 text-2xl font-semibold tabular-nums">{error ? '—' : users?.filter(user => normalizeRole(user.role) === role).length ?? 0}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="team-list-heading" className="min-w-0 overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
        <div className="flex flex-col gap-1 border-b border-[var(--bg-border)] bg-[var(--bg-surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="team-list-heading" className="font-semibold">Team directory</h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">People with access to the café workspace</p>
          </div>
          {!error && (
            <span className="w-fit rounded-full border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)]">
              {users?.length ?? 0} {(users?.length ?? 0) === 1 ? 'member' : 'members'}
            </span>
          )}
        </div>

        {error ? (
          <div role="alert" className="m-5 rounded-xl border border-[color-mix(in_srgb,var(--danger)_25%,transparent)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-4 text-sm text-[var(--danger)]">
            Could not load team members. Please refresh to try again.
          </div>
        ) : <TeamDirectory users={users ?? []} currentUserId={actor.id} canManageRoles={actor.role === 'super_admin'} />}
=======
  if (actor.role === 'super_admin') redirect('/platform')
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')

  const { data: users, error } = await tenantData(actor).staff().order('created_at', { ascending: false })

  return <div className="mx-auto grid max-w-6xl gap-7">
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <span className="admin-eyebrow"><Users size={14} aria-hidden="true" /> YOUR PEOPLE</span>
        <h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">Team members</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Manage the people and roles in your shop.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3"><CreateUserForm canCreateAdmin={false} /></div>
    </header>

    <div>
      <section aria-labelledby="team-list-title" className="min-w-0 overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]">
        <div className="border-b border-[var(--bg-border)] px-6 py-5">
          <h2 id="team-list-title" className="text-base font-semibold">Your team</h2>
        </div>
        {error ? <p role="alert" className="m-6 rounded-xl bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] p-4 text-sm text-[var(--danger)]">Could not load team members. Please try again later.</p> : !users?.length ? <div className="px-6 py-12 text-center"><Users className="mx-auto text-[var(--text-secondary)]" size={28} aria-hidden="true" /><p className="mt-4 font-medium">No team members yet</p><p className="mt-1 text-sm text-[var(--text-secondary)]">Add a team member to get started.</p></div> :
          <ul className="divide-y divide-[var(--bg-border)]">
            {users.map(user => <li key={user.id} className="flex items-center gap-3 px-6 py-4">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--primary-glow)] text-sm font-semibold text-[var(--primary)]">{(user.name || user.email || '?').trim().charAt(0).toUpperCase()}</span>
              <div className="min-w-0 flex-1"><div className="flex min-w-0 items-center gap-2"><p className="truncate text-sm font-semibold">{user.name}</p>{user.id === actor.id && <span className="shrink-0 rounded-full bg-[var(--primary-glow)] px-2 py-0.5 text-xs font-semibold text-[var(--primary)]">You</span>}</div><p className="truncate text-xs text-[var(--text-secondary)]">{user.email}</p></div>
              {actor.restaurantId && ['cashier', 'chef'].includes(user.role) ? <UserRole id={user.id} role={user.role} /> : <span className="shrink-0 rounded-full border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium capitalize text-[var(--text-secondary)]">{user.role}</span>}
            </li>)}
          </ul>}
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107
      </section>
    </div>
  )
}
