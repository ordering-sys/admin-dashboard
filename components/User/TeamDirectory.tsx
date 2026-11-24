'use client'

import { useState } from 'react'
import { ChefHat, Search, ShieldCheck, Users, WalletCards } from 'lucide-react'
import { normalizeRole, ROLE_LABELS } from '@/lib/roles'
import { useI18n } from '@/components/LanguageProvider'
import { UserRole } from '@/app/(admin)/users/user-role'

type Member = { id: string; name: string | null; email: string; role: string }
const details = {
  super_admin: { label: ROLE_LABELS.super_admin, icon: ShieldCheck, color: 'var(--primary)' },
  admin: { label: ROLE_LABELS.admin, icon: ShieldCheck, color: 'var(--primary)' },
  cashier: { label: ROLE_LABELS.cashier, icon: WalletCards, color: 'var(--info)' },
  chef: { label: ROLE_LABELS.chef, icon: ChefHat, color: 'var(--fresh)' },
}

export function TeamDirectory({ users, currentUserId, canManageRoles = false }: { users: Member[]; currentUserId: string; canManageRoles?: boolean }) {
  const { t } = useI18n()
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<string>('all')
  const filtered = users.filter(user => (role === 'all' || normalizeRole(user.role) === role) && `${user.name ?? ''} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()))

  return <>
    <div className="space-y-4 border-b border-(--bg-border) bg-(--bg-surface) p-5 sm:p-6">
      <label className="team-search flex max-w-xl items-center gap-2 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3 focus-within:border-(--primary)">
        <Search size={17} aria-hidden="true" className="shrink-0 text-(--text-secondary)" />
        <span className="sr-only">{t('Search staff members', 'ស្វែងរកបុគ្គលិក')}</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('Search by name or email…', 'ស្វែងរកតាមឈ្មោះ ឬអ៊ីមែល…')} className="min-w-0 flex-1 border-0 bg-transparent py-3 text-sm text-(--text-primary) outline-none placeholder:text-(--text-secondary)" />
      </label>
     
      <p aria-live="polite" className="text-xs text-(--text-secondary)">{t(`Showing ${filtered.length} of ${users.length} members`, `បង្ហាញ ${filtered.length} ក្នុងចំណោម ${users.length} នាក់`)}</p>
    </div>
    {filtered.length ? <ul className="divide-y divide-(--bg-border)" aria-label={t('Staff members', 'បុគ្គលិក')}>
      {filtered.map(user => {
        const normalized = normalizeRole(user.role)
        const info = normalized ? details[normalized] : null
        const Icon = info?.icon ?? ShieldCheck
        const initials = (user.name?.trim() || user.email).split(/[\s@]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
        return <li key={user.id} className="flex flex-wrap items-center gap-4 px-5 py-5 transition-colors hover:bg-(--bg-hover) sm:flex-nowrap sm:px-6">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-(--primary-glow) text-sm font-semibold text-(--primary)">{initials}</span>
          <div className="min-w-0 flex-1 basis-[55%] sm:basis-auto">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className="[overflow-wrap:anywhere]">{user.name || t('Unnamed staff member', 'បុគ្គលិកគ្មានឈ្មោះ')}</span>{user.id === currentUserId && <span className="rounded border border-(--bg-border) px-1.5 py-0.5 text-[10px] font-medium text-(--text-secondary)">{t('You', 'អ្នក')}</span>}</p>
            <p className="mt-1 break-all text-xs text-(--text-secondary)">{user.email}</p>
          </div>
          <div className="ml-16 flex flex-wrap items-center gap-x-4 gap-y-2 sm:ml-0 sm:justify-end">
            {canManageRoles && (user.role === 'cashier' || user.role === 'chef') && user.id !== currentUserId ? <UserRole id={user.id} role={user.role} /> :
            <span style={{ color: info?.color }} className="inline-flex items-center gap-1.5 rounded-full bg-(--primary-glow) px-3 py-1.5 text-xs font-semibold"><Icon size={13} aria-hidden="true" />{info ? t(info.label) : t('Unknown role', 'តួនាទីមិនស្គាល់')}</span>}
          </div>
        </li>
      })}
    </ul> : <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-(--bg-elevated) text-(--text-secondary)"><Users size={24} aria-hidden="true" /></span>
      <h3 className="mt-4 text-sm font-semibold">{users.length ? t('No matching staff members', 'រកមិនឃើញបុគ្គលិកដែលត្រូវគ្នា') : t('Your staff directory starts here', 'បញ្ជីបុគ្គលិករបស់អ្នកចាប់ផ្តើមនៅទីនេះ')}</h3>
      <p className="mt-2 max-w-xs text-sm text-(--text-secondary)">{users.length ? t('Try another name, email, or role.', 'សូមសាកល្បងឈ្មោះ អ៊ីមែល ឬតួនាទីផ្សេង។') : t('Add your first staff member using the account form.', 'បន្ថែមបុគ្គលិកដំបូងរបស់អ្នកដោយប្រើទម្រង់គណនី។')}</p>
      {users.length > 0 && <button type="button" onClick={() => { setQuery(''); setRole('all') }} className="mt-4 rounded-lg px-4 text-sm font-medium text-(--primary) hover:bg-(--bg-hover)">{t('Clear filters', 'សម្អាតតម្រង')}</button>}
    </div>}
  </>
}
