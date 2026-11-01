import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { CreateUserModal } from '@/components/User/CreateUserModal'
import { TeamDirectory } from '@/components/User/TeamDirectory'
import { isAdmin, normalizeRole } from '@/lib/roles'

export default async function UsersPage() {
  const actor = await getCurrentUser()
  if (!actor) redirect('/auth/login')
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
      </section>
    </div>
  )
}
