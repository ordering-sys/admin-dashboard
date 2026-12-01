'use client'

import { useState } from 'react'
import { ChefHat, ReceiptText, Table2, UserRound, Users, Wallet } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { setStaffAccess } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'

export type StaffMember = { id: string; name: string; email: string; role: string; active: boolean }
export type RestaurantUsage = {
  tables: number
  tableLimit: number | null
  staff: number
  staffLimit: number | null
  ordersThisMonth: number | null
  people: StaffMember[]
}

/** "8 / 10 tables" with a tone: full at or above the allowance, near at 80%. */
function meterTone(used: number, limit: number | null) {
  if (!limit) return 'none'
  if (used >= limit) return 'full'
  return used / limit >= 0.8 ? 'near' : 'ok'
}

const toneBar = { ok: 'bg-(--fresh)', near: 'bg-(--warning,#d97706)', full: 'bg-(--danger)', none: 'bg-(--bg-border)' }
const toneText = { ok: 'text-(--text-secondary)', near: 'text-(--warning,#d97706)', full: 'text-(--danger)', none: 'text-(--text-secondary)' }

/** Compact "8/10 tables · 2/3 staff" line for a restaurant row. */
export function UsageSummary({ usage }: { usage: RestaurantUsage | null }) {
  const { t } = useI18n()
  if (!usage) return null
  const tables = meterTone(usage.tables, usage.tableLimit)
  const staff = meterTone(usage.staff, usage.staffLimit)
  return <p className="mt-1 flex flex-wrap gap-x-2 text-xs">
    <span className={toneText[tables]}>{usage.tables}{usage.tableLimit ? `/${usage.tableLimit}` : ''} {usage.tables === 1 && !usage.tableLimit ? t('table', 'តុ') : t('tables', 'តុ')}</span>
    <span aria-hidden className="text-(--text-secondary)">·</span>
    <span className={toneText[staff]}>{usage.staff}{usage.staffLimit ? `/${usage.staffLimit}` : ''} {t('staff', 'បុគ្គលិក')}</span>
    {!usage.tableLimit && <span className="text-(--danger)">· {t('no plan', 'គ្មានគម្រោង')}</span>}
  </p>
}

function Meter({ icon: Icon, label, used, limit }: { icon: typeof Table2; label: string; used: number; limit: number | null }) {
  const { t } = useI18n()
  const tone = meterTone(used, limit)
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0
  return <div className="rounded-xl border border-(--bg-border) p-4">
    <div className="flex items-center gap-2 text-xs font-semibold text-(--text-secondary)"><Icon size={15} aria-hidden className="shrink-0" /><span className="truncate">{label}</span></div>
    <p className="mt-2 text-2xl font-semibold tabular-nums">{used}<span className="text-base font-normal text-(--text-secondary)">{limit ? ` / ${limit}` : ''}</span></p>
    {limit ? <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--bg-border)" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-label={label}>
      <div className={`h-full rounded-full ${toneBar[tone]}`} style={{ width: `${percent}%` }} />
    </div> : <p className="mt-2 text-xs text-(--text-secondary)">{t('No current plan', 'គ្មានគម្រោងបច្ចុប្បន្ន')}</p>}
    {tone === 'full' && <p className="mt-2 text-xs font-medium text-(--danger)">{t('Allowance used up: they can’t add more.', 'បានប្រើអស់ចំនួនអនុញ្ញាត៖ មិនអាចបន្ថែមទៀតបានទេ។')}</p>}
    {tone === 'near' && <p className="mt-2 text-xs font-medium text-(--warning,#d97706)">{t('Close to the plan limit.', 'ជិតដល់កម្រិតគម្រោង។')}</p>}
  </div>
}

const ROLE_LABEL: Record<string, { en: string; km: string }> = {
  admin: { en: 'Owner', km: 'ម្ចាស់' },
  cashier: { en: 'Cashier', km: 'អ្នកគិតលុយ' },
  chef: { en: 'Chef', km: 'ចុងភៅ' },
}
const ROLE_ICON: Record<string, typeof UserRound> = { admin: UserRound, cashier: Wallet, chef: ChefHat }

/** Usage meters and the staff list (with disable/enable for cashier and chef accounts). */
export function RestaurantUsagePanel({ usage }: { usage: RestaurantUsage | null }) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  if (!usage) return <p className="text-sm text-(--text-secondary)">{t('Usage could not be loaded. Refresh the page to try again.', 'មិនអាចផ្ទុកការប្រើប្រាស់បានទេ។ សូមផ្ទុកទំព័រឡើងវិញ។')}</p>
  return <div className="grid gap-5">
    <section aria-label={t('Usage', 'ការប្រើប្រាស់')} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Meter icon={Table2} label={t('Active tables', 'តុសកម្ម')} used={usage.tables} limit={usage.tableLimit} />
      <Meter icon={Users} label={t('Staff accounts', 'គណនីបុគ្គលិក')} used={usage.staff} limit={usage.staffLimit} />
      <div className="col-span-2 rounded-xl border border-(--bg-border) p-4 sm:col-span-1">
        <div className="flex items-center gap-2 text-xs font-semibold text-(--text-secondary)"><ReceiptText size={15} aria-hidden className="shrink-0" /><span className="truncate">{t('Orders this month', 'ការកុម្ម៉ង់ខែនេះ')}</span></div>
        <p className="mt-2 text-2xl font-semibold tabular-nums">{usage.ordersThisMonth ?? '—'}</p>
        <p className="mt-2 text-xs text-(--text-secondary)">{t('Since the 1st, Cambodia time', 'ចាប់ពីថ្ងៃទី ១ ម៉ោងកម្ពុជា')}</p>
      </div>
    </section>
    <p className="-mt-2 text-xs leading-5 text-(--text-secondary)">{t('Staff places include the owner account. Disabled accounts don’t count. Manage the owner in the Client admins tab.', 'កន្លែងបុគ្គលិករាប់បញ្ចូលគណនីម្ចាស់។ គណនីដែលបានបិទមិនរាប់ទេ។ គ្រប់គ្រងម្ចាស់នៅផ្ទាំង អ្នកគ្រប់គ្រងអតិថិជន។')}</p>

    <section aria-labelledby="staff-list-title" className="grid gap-2">
      <h3 id="staff-list-title" className="text-sm font-semibold">{t('Staff', 'បុគ្គលិក')} <span className="font-normal text-(--text-secondary)">({usage.people.length})</span></h3>
      {!usage.people.length ? <p className="text-sm text-(--text-secondary)">{t('No accounts yet.', 'មិនទាន់មានគណនីទេ។')}</p> : <ul className="grid gap-2">
        {usage.people.map(person => {
          const Icon = ROLE_ICON[person.role] ?? UserRound
          const editable = person.role === 'cashier' || person.role === 'chef'
          const expanded = open === person.id
          return <li key={person.id} className="rounded-xl border border-(--bg-border)">
            <div className="flex items-center gap-3 p-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-(--primary-glow) text-(--primary)"><Icon size={17} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-2"><span className="truncate text-sm font-semibold">{person.name || person.email}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${person.active ? 'bg-(--fresh)/10 text-(--fresh)' : 'bg-(--danger)/10 text-(--danger)'}`}>{person.active ? t('Active', 'សកម្ម') : t('Disabled', 'បានបិទ')}</span></p>
                <p className="truncate text-xs text-(--text-secondary)" title={person.email}><span className="font-medium">{t(ROLE_LABEL[person.role] ?? { en: person.role, km: person.role })}</span> · {person.email}</p>
              </div>
              {editable ? <button type="button" onClick={() => setOpen(expanded ? null : person.id)} aria-expanded={expanded}
                className={`min-h-10 shrink-0 rounded-lg border px-3 text-xs font-semibold ${expanded ? 'border-(--bg-border)' : person.active ? 'border-(--danger)/40 text-(--danger) hover:bg-(--danger)/5' : 'border-(--primary)/40 text-(--primary) hover:bg-(--primary-glow)'}`}>
                {expanded ? t('Cancel', 'បោះបង់') : person.active ? t('Disable', 'បិទ') : t('Enable', 'បើក')}
              </button> : <span className="shrink-0 rounded-lg bg-(--bg-surface) px-2.5 py-1.5 text-[11px] text-(--text-secondary)" title={t('Owner accounts are managed in the Client admins tab', 'គណនីម្ចាស់ត្រូវគ្រប់គ្រងនៅផ្ទាំង អ្នកគ្រប់គ្រងអតិថិជន')}>{t('Owner', 'ម្ចាស់')}</span>}
            </div>
            {editable && expanded && <div className="border-t border-(--bg-border) p-3">
              <PlatformForm key={`${person.id}-${person.active}`} action={setStaffAccess.bind(null, person.id, !person.active)}
                fields={[{ name: 'reason', label: { en: 'Reason', km: 'មូលហេតុ' }, required: true }]}
                tone={person.active ? 'danger' : 'primary'}
                label={person.active ? t('Disable account', 'បិទគណនី') : t('Enable account', 'បើកគណនី')}
                confirmMessage={person.active ? t(`Disable ${person.email}? They will be signed out straight away.`, `បិទ ${person.email}? ពួកគេនឹងត្រូវចាកចេញភ្លាមៗ។`) : undefined} />
            </div>}
          </li>
        })}
      </ul>}
    </section>
  </div>
}
