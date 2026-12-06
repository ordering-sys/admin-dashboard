'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChefHat, KeyRound, LoaderCircle, Lock, LogOut, Pause, Play, Search, ShieldCheck, Users, WalletCards } from 'lucide-react'
import { setMemberActive, signOutMember } from '@/app/actions/staff'
import { notify } from '@/components/Toast'
import { useConfirm } from '@/components/platform/PlatformUi'
import { ResetPasswordDialog } from '@/components/User/ResetPasswordDialog'
import { normalizeRole, ROLE_LABELS } from '@/lib/roles'
import { useI18n } from '@/components/LanguageProvider'
import { UserRole } from '@/app/(admin)/users/user-role'

type Member = { id: string; name: string | null; email: string; role: string; active?: boolean | null }
const details = {
  super_admin: { label: ROLE_LABELS.super_admin, icon: ShieldCheck, color: 'var(--primary)' },
  admin: { label: ROLE_LABELS.admin, icon: ShieldCheck, color: 'var(--primary)' },
  cashier: { label: ROLE_LABELS.cashier, icon: WalletCards, color: 'var(--info)' },
  chef: { label: ROLE_LABELS.chef, icon: ChefHat, color: 'var(--fresh)' },
}

export function TeamDirectory({ users, currentUserId, canManageRoles = false, lockedIds = [] }: { users: Member[]; currentUserId: string; canManageRoles?: boolean; lockedIds?: string[] }) {
  const { t } = useI18n()
  const [ask, confirmDialog] = useConfirm()
  const router = useRouter()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const locked = new Set(lockedIds)
  async function toggle(user: Member) {
    if (busyId) return
    setBusyId(user.id)
    try {
      const result = await setMemberActive(user.id, user.active === false)
      if (result.error) notify('error', result.error)
      else if (result.success) notify('success', result.success)
      startTransition(() => router.refresh())
    } finally {
      setBusyId(null)
    }
  }
  async function signOut(user: Member) {
    if (busyId) return
    const who = user.name || user.email
    const ok = await ask({
      icon: LogOut, tone: 'danger',
      title: t(`Sign ${who} out?`, `ចាកចេញ ${who}?`),
      message: t('They are signed out on every phone and computer. They can sign in again with their password.', 'ពួកគេនឹងត្រូវចាកចេញពីគ្រប់ទូរសព្ទ និងកុំព្យូទ័រ។ ពួកគេអាចចូលវិញដោយប្រើពាក្យសម្ងាត់។'),
      confirmLabel: t('Sign out', 'ចាកចេញ'),
    })
    if (!ok) return
    setBusyId(user.id)
    try {
      const result = await signOutMember(user.id)
      if (result.error) notify('error', result.error)
      else if (result.success) notify('success', result.success)
    } finally {
      setBusyId(null)
    }
  }
  const [resetting, setResetting] = useState<Member | null>(null)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState<string>('all')
  const filtered = users.filter(user => (role === 'all' || normalizeRole(user.role) === role) && `${user.name ?? ''} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()))

  return <>
    {confirmDialog}
    {resetting && <ResetPasswordDialog member={resetting} onClose={() => setResetting(null)} />}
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
            {user.active === false ? <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-(--bg-elevated) px-2.5 py-1 text-[10px] font-semibold text-(--text-secondary)"><Pause size={11} aria-hidden="true" />{t('Paused · can’t sign in', 'បានផ្អាក · មិនអាចចូលបាន')}</span>
              : locked.has(user.id) && <span title={t('Over your plan’s staff allowance', 'លើសចំនួនបុគ្គលិកដែលគម្រោងអនុញ្ញាត')} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[color-mix(in_srgb,var(--warning,#d97706)_14%,transparent)] px-2.5 py-1 text-[10px] font-semibold text-(--warning,#d97706)"><Lock size={11} aria-hidden="true" />{t('Locked · plan limit', 'ចាក់សោ · កម្រិតគម្រោង')}</span>}
          </div>
          <div className="ml-16 flex flex-wrap items-center gap-x-4 gap-y-2 sm:ml-0 sm:justify-end">
            {canManageRoles && (user.role === 'cashier' || user.role === 'chef') && user.id !== currentUserId ? <UserRole id={user.id} role={user.role} /> :
            <span style={{ color: info?.color }} className="inline-flex items-center gap-1.5 rounded-full bg-(--primary-glow) px-3 py-1.5 text-xs font-semibold"><Icon size={13} aria-hidden="true" />{info ? t(info.label) : t('Unknown role', 'តួនាទីមិនស្គាល់')}</span>}
            {canManageRoles && (user.role === 'cashier' || user.role === 'chef') && user.id !== currentUserId && <button type="button" onClick={() => void toggle(user)} disabled={busyId === user.id}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-(--bg-border) px-3 text-xs font-semibold text-(--text-secondary) transition-colors hover:border-(--primary) hover:text-(--primary) disabled:opacity-50"
              aria-label={user.active === false ? t(`Resume ${user.name || user.email}`, `បើក ${user.name || user.email} វិញ`) : t(`Pause ${user.name || user.email}`, `ផ្អាក ${user.name || user.email}`)}>
              {busyId === user.id ? <LoaderCircle size={14} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : user.active === false ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              {user.active === false ? t('Resume', 'បើកវិញ') : t('Pause', 'ផ្អាក')}
            </button>}
            {canManageRoles && (user.role === 'cashier' || user.role === 'chef') && user.id !== currentUserId && user.active !== false && <button type="button" onClick={() => void signOut(user)} disabled={busyId === user.id}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-(--bg-border) px-3 text-xs font-semibold text-(--text-secondary) transition-colors hover:border-(--danger) hover:text-(--danger) disabled:opacity-50"
              aria-label={t(`Sign ${user.name || user.email} out on all devices`, `ចាកចេញ ${user.name || user.email} ពីគ្រប់ឧបករណ៍`)}>
              <LogOut size={14} aria-hidden="true" />{t('Sign out', 'ចាកចេញ')}
            </button>}
            {canManageRoles && (user.role === 'cashier' || user.role === 'chef') && user.id !== currentUserId && <button type="button" onClick={() => setResetting(user)} disabled={busyId === user.id}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-(--bg-border) px-3 text-xs font-semibold text-(--text-secondary) transition-colors hover:border-(--primary) hover:text-(--primary) disabled:opacity-50"
              aria-label={t(`Reset password for ${user.name || user.email}`, `កំណត់ពាក្យសម្ងាត់ឡើងវិញសម្រាប់ ${user.name || user.email}`)}>
              <KeyRound size={14} aria-hidden="true" />{t('Reset password', 'កំណត់ពាក្យសម្ងាត់ឡើងវិញ')}
            </button>}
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
