'use client'

import { useState } from 'react'
import { ChefHat, Search, ShieldCheck, Users, WalletCards } from 'lucide-react'
import { isRole, normalizeRole } from '@/lib/roles'
import { UserRole } from '@/app/(admin)/users/user-role'

type Member = { id: string; name: string | null; email: string; role: string }
const roles = ['all', 'admin', 'cashier', 'chef'] as const
const details = {
  super_admin: { label: 'Super admin', icon: ShieldCheck, color: 'var(--primary)', access: 'Full workspace & role management' },
  admin: { label: 'Admin', icon: ShieldCheck, color: 'var(--primary)', access: 'Full workspace access' },
  cashier: { label: 'Cashier', icon: WalletCards, color: 'var(--info)', access: 'Orders and tables' },
  chef: { label: 'Chef', icon: ChefHat, color: 'var(--fresh)', access: 'Kitchen display' },
}

export function TeamDirectory({ users, currentUserId, canManageRoles = false }: { users: Member[]; currentUserId: string; canManageRoles?: boolean }) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<string>('all')
  const filtered = users.filter(user => (role === 'all' || normalizeRole(user.role) === role) && `${user.name ?? ''} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()))

  return <>
    <div className="space-y-3 border-b border-[var(--bg-border)] p-5">
      <label className="flex items-center gap-2 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3 focus-within:border-[var(--primary)]">
        <Search size={17} aria-hidden="true" className="shrink-0 text-[var(--text-secondary)]" />
        <span className="sr-only">Search team members</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name or email…" className="min-w-0 flex-1 border-0 bg-transparent py-3 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-secondary)]" />
      </label>
      <div role="group" aria-label="Filter by role" className="flex flex-wrap gap-2">
        {roles.map(option => <button key={option} type="button" aria-pressed={role === option} onClick={() => setRole(option)} className={`rounded-lg px-3 text-xs font-medium capitalize transition-colors ${role === option ? 'bg-[var(--primary-glow)] text-[var(--primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'}`}>{option === 'all' ? 'All roles' : option}</button>)}
      </div>
      <p aria-live="polite" className="text-xs text-[var(--text-secondary)]">Showing {filtered.length} of {users.length} members</p>
    </div>
    {filtered.length ? <ul className="divide-y divide-[var(--bg-border)]">
      {filtered.map(user => {
        const normalized = normalizeRole(user.role)
        const info = normalized ? details[normalized] : null
        const Icon = info?.icon ?? ShieldCheck
        const initials = (user.name?.trim() || user.email).split(/[\s@]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
        return <li key={user.id} className="flex flex-wrap items-center gap-3 px-5 py-5 transition-colors hover:bg-[var(--bg-hover)] sm:flex-nowrap">
          <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--primary-glow)] text-sm font-semibold text-[var(--primary)]">{initials}</span>
          <div className="min-w-0 flex-1 basis-[55%] sm:basis-auto">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className="[overflow-wrap:anywhere]">{user.name || 'Unnamed team member'}</span>{user.id === currentUserId && <span className="rounded border border-[var(--bg-border)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">You</span>}</p>
            <p className="mt-1 break-all text-xs text-[var(--text-secondary)]">{user.email}</p>
          </div>
          <div className="ml-14 shrink-0 sm:ml-0 sm:text-right">
            {canManageRoles && user.role !== 'super_admin' && isRole(user.role) && <UserRole id={user.id} role={user.role} />}
            <span style={{ color: info?.color }} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium"><Icon size={13} aria-hidden="true" />{user.role === 'super_admin' ? 'Super admin' : info?.label ?? 'Unknown role'}</span>
            <p className="mt-1.5 hidden text-[11px] text-[var(--text-secondary)] sm:block">{info?.access ?? 'Contact an administrator'}</p>
          </div>
        </li>
      })}
    </ul> : <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)]"><Users size={24} aria-hidden="true" /></span>
      <h3 className="mt-4 text-sm font-semibold">{users.length ? 'No matching team members' : 'Your team starts here'}</h3>
      <p className="mt-2 max-w-xs text-sm text-[var(--text-secondary)]">{users.length ? 'Try another name, email, or role.' : 'Add your first team member using the account form.'}</p>
      {users.length > 0 && <button type="button" onClick={() => { setQuery(''); setRole('all') }} className="mt-4 rounded-lg px-4 text-sm font-medium text-[var(--primary)] hover:bg-[var(--bg-hover)]">Clear filters</button>}
    </div>}
  </>
}
