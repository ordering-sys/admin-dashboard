import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { CreateUserForm } from './create-user-form'
import { UserRole } from './user-role'

export default async function UsersPage() {
  const actor = await getCurrentUser()
  if (!actor) redirect('/auth/login')
  if (actor.role !== 'admin' && actor.role !== 'super_admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')

  let query = createAdminClient()
    .from('admin_users')
    .select('id, name, email, role')

  if (actor.role === 'admin') query = query.neq('role', 'super_admin')
  const { data: users, error } = await query.order('created_at', { ascending: false })

  return <div className="mx-auto grid max-w-6xl gap-7">
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <span className="admin-eyebrow"><Users size={14} aria-hidden="true" /> YOUR PEOPLE</span>
        <h1 className="mt-3 text-3xl font-semibold text-[var(--text-primary)]">Team members</h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">Manage the people and roles in your shop.</p>
      </div>
      <div className="flex flex-wrap items-center gap-3"><CreateUserForm canCreateAdmin={actor.role === 'super_admin'} /></div>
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
              {actor.role === 'super_admin' && user.role !== 'super_admin' ? <UserRole id={user.id} role={user.role} /> : <span className="shrink-0 rounded-full border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-medium capitalize text-[var(--text-secondary)]">{user.role === 'super_admin' ? 'Super admin' : user.role}</span>}
            </li>)}
          </ul>}
      </section>
    </div>
  </div>
}




