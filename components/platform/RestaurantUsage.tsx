'use client'

import { useActionState, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { ArrowDownRight, ArrowUpRight, ChefHat, CreditCard, Lock, PlusCircle, ReceiptText, Table2, UserRound, Users, Wallet } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { changeRestaurantPlan, setStaffAccess } from '@/app/platform/actions'
import { removeRestaurantExtras, saveRestaurantExtras } from '@/app/platform/extras-actions'
import { EXTRA_LIMITS, type ExtrasStatus, type RestaurantExtras } from '@/lib/restaurant-extras'
import type { FormState } from '@/lib/platform-schema'
import { Select } from '@/components/Select'
import { DatePicker } from '@/components/DatePicker'
import { useConfirm } from '@/components/platform/PlatformUi'
import { useI18n } from '@/components/LanguageProvider'

export type PlanOption = { id: string; name: string; tableLimit: number; staffLimit: number; price: number; interval: string }
type CurrentSubscription = { plan: string; plan_id: string; status: string; period_end: string } | null

export type StaffMember = { id: string; name: string; email: string; role: string; active: boolean }
export type RestaurantUsage = {
  tables: number
  /** Plan allowance plus extras that haven't ended: what is enforced. */
  tableLimit: number | null
  staff: number
  staffLimit: number | null
  /** The plan's own allowance, without extras. */
  planTableLimit: number | null
  planStaffLimit: number | null
  extras: RestaurantExtras | null
  extrasStatus: ExtrasStatus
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

function Meter({ icon: Icon, label, used, limit, extra = 0 }: { icon: typeof Table2; label: string; used: number; limit: number | null; extra?: number }) {
  const { t } = useI18n()
  const tone = meterTone(used, limit)
  const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0
  return <div className="rounded-xl border border-(--bg-border) p-4">
    <div className="flex items-center gap-2 text-xs font-semibold text-(--text-secondary)"><Icon size={15} aria-hidden className="shrink-0" /><span className="truncate">{label}</span></div>
    <p className="mt-2 text-2xl font-semibold tabular-nums">{used}<span className="text-base font-normal text-(--text-secondary)">{limit ? ` / ${limit}` : ''}</span></p>
    {limit ? <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-(--bg-border)" role="meter" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used} aria-label={label}>
      <div className={`h-full rounded-full ${toneBar[tone]}`} style={{ width: `${percent}%` }} />
    </div> : <p className="mt-2 text-xs text-(--text-secondary)">{t('No current plan', 'គ្មានគម្រោងបច្ចុប្បន្ន')}</p>}
    {limit && extra > 0 ? <p className="mt-2 text-xs text-(--text-secondary)">{t(`${limit - extra} plan + ${extra} extra`, `គម្រោង ${limit - extra} + បន្ថែម ${extra}`)}</p> : null}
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
export function RestaurantUsagePanel({ usage, restaurantId, subscription, plans }: { usage: RestaurantUsage | null; restaurantId: string; subscription: CurrentSubscription; plans: PlanOption[] }) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  if (!usage) return <p className="text-sm text-(--text-secondary)">{t('Usage could not be loaded. Refresh the page to try again.', 'មិនអាចផ្ទុកការប្រើប្រាស់បានទេ។ សូមផ្ទុកទំព័រឡើងវិញ។')}</p>
  return <div className="grid gap-5">
    <PlanChange key={subscription?.plan_id ?? 'none'} restaurantId={restaurantId} subscription={subscription} plans={plans} usage={usage} />
    <ExtrasCard restaurantId={restaurantId} usage={usage} hasPlan={!!subscription} />
    <section aria-label={t('Usage', 'ការប្រើប្រាស់')} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Meter icon={Table2} label={t('Active tables', 'តុសកម្ម')} used={usage.tables} limit={usage.tableLimit} extra={usage.extras?.active ? usage.extras.tables : 0} />
      <Meter icon={Users} label={t('Staff accounts', 'គណនីបុគ្គលិក')} used={usage.staff} limit={usage.staffLimit} extra={usage.extras?.active ? usage.extras.staff : 0} />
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

/** Current plan and a one-step plan change, with a warning when the new plan is smaller than what is in use. */
function PlanChange({ restaurantId, subscription, plans, usage }: { restaurantId: string; subscription: CurrentSubscription; plans: PlanOption[]; usage: RestaurantUsage }) {
  const { t } = useI18n()
  const [planId, setPlanId] = useState<string | null>(null)
  const [state, submit, pending] = useActionState(changeRestaurantPlan.bind(null, restaurantId), {})
  const [ask, confirmDialog] = useConfirm()
  const confirmed = useRef(false)
  const current = plans.find(plan => plan.id === subscription?.plan_id)
  const next = plans.find(plan => plan.id === planId)
  // Extras stay with the restaurant when its plan changes.
  const bonus = usage.extras?.active ? usage.extras : null
  const nextTables = next ? next.tableLimit + (bonus?.tables ?? 0) : 0
  const nextStaff = next ? next.staffLimit + (bonus?.staff ?? 0) : 0
  const extraTables = next ? Math.max(0, usage.tables - nextTables) : 0
  const extraStaff = next ? Math.max(0, usage.staff - nextStaff) : 0
  const locks = extraTables > 0 || extraStaff > 0
  const downgrade = !!next && !!current && (next.tableLimit < current.tableLimit || next.staffLimit < current.staffLimit)
  const money = (plan: PlanOption) => `$${plan.price.toFixed(plan.price % 1 ? 2 : 0)}/${plan.interval === 'yearly' ? t('yr', 'ឆ្នាំ') : t('mo', 'ខែ')}`
  const lockSummary = t(
    [extraTables ? `${extraTables} table${extraTables === 1 ? '' : 's'}` : '', extraStaff ? `${extraStaff} staff account${extraStaff === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and '),
    [extraTables ? `តុ ${extraTables}` : '', extraStaff ? `គណនីបុគ្គលិក ${extraStaff}` : ''].filter(Boolean).join(' និង '),
  )

  if (!subscription) return <section className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-(--danger)/40 p-4">
    <CreditCard size={18} className="shrink-0 text-(--danger)" aria-hidden />
    <p className="min-w-0 flex-1 text-sm">{t('No current plan. The workspace stays locked until a subscription is added.', 'គ្មានគម្រោងបច្ចុប្បន្ន។ កន្លែងធ្វើការនៅចាក់សោ រហូតដល់មានការជាវ។')}</p>
    <Link href="/platform/subscriptions" className="inline-flex min-h-11 items-center rounded-lg bg-(--primary) px-4 text-xs font-semibold text-(--text-invert)">{t('Add subscription', 'បន្ថែមការជាវ')}</Link>
  </section>

  return <section aria-labelledby="plan-change-title" className="rounded-xl border border-(--bg-border)">
    <div className="flex flex-wrap items-center gap-3 border-b border-(--bg-border) p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-(--primary-glow) text-(--primary)"><CreditCard size={17} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <h3 id="plan-change-title" className="text-xs font-semibold text-(--text-secondary)">{t('Current plan', 'គម្រោងបច្ចុប្បន្ន')}</h3>
        <p className="truncate text-sm font-semibold">{subscription.plan}{current && <span className="font-normal text-(--text-secondary)"> · {current.tableLimit} {t('tables', 'តុ')} · {current.staffLimit} {t('staff', 'បុគ្គលិក')}</span>}</p>
      </div>
      <span className="text-xs text-(--text-secondary)">{subscription.status === 'trial' ? t('Trial', 'សាកល្បង') : t('Active', 'សកម្ម')} · {t('ends', 'ផុត')} {subscription.period_end}</span>
    </div>
    <form action={submit} noValidate onSubmit={event => {
      if (confirmed.current) { confirmed.current = false; return }
      event.preventDefault()
      if (!next) return
      const form = event.currentTarget
      const reason = form.elements.namedItem('reason')
      if (reason instanceof HTMLInputElement && !reason.value.trim()) { reason.focus(); return }
      const message = [
        t(`Move to ${next.name} now? The end date stays ${subscription.period_end}.`, `ប្តូរទៅ ${next.name} ឥឡូវនេះ? ថ្ងៃផុតនៅតែ ${subscription.period_end}។`),
        locks ? t(`${lockSummary} will be locked until the owner frees places or upgrades. Nothing is deleted.`, `${lockSummary} នឹងត្រូវចាក់សោ រហូតដល់ម្ចាស់ដោះកន្លែង ឬដំឡើងគម្រោង។ គ្មានអ្វីត្រូវលុបទេ។`) : '',
      ].filter(Boolean).join(' ')
      void ask({ title: downgrade ? t('Downgrade plan?', 'បន្ថយគម្រោង?') : t('Change plan?', 'ប្តូរគម្រោង?'), message, confirmLabel: t('Change plan', 'ប្តូរគម្រោង'), tone: locks ? 'danger' : 'primary' })
        .then(ok => { if (ok) { confirmed.current = true; form.requestSubmit() } })
    }} className="grid gap-3 p-4">
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2 disabled:opacity-60">
        <div className="grid gap-1.5 text-xs font-semibold">{t('Change to', 'ប្តូរទៅ')}
          <Select name="plan_id" label={t('Change to', 'ប្តូរទៅ')} placeholder={t('Choose a plan', 'ជ្រើសរើសគម្រោង')} value={planId}
            onChange={setPlanId} options={plans.filter(plan => plan.id !== subscription.plan_id).map(plan => ({ value: plan.id, label: `${plan.name} · ${plan.tableLimit} ${t('tables', 'តុ')} · ${plan.staffLimit} ${t('staff', 'បុគ្គលិក')} · ${money(plan)}` }))} />
        </div>
        <label className="grid gap-1.5 text-xs font-semibold">{t('Reason', 'មូលហេតុ')}
          <input name="reason" required maxLength={200} placeholder={t('e.g. Owner asked to upgrade', 'ឧ. ម្ចាស់ស្នើសុំដំឡើង')} className="min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm font-normal" />
        </label>
      </fieldset>
      {next && <p className={`flex items-start gap-2 rounded-lg p-3 text-xs leading-5 ${locks ? 'bg-(--danger)/10 text-(--danger)' : 'bg-(--fresh)/10 text-(--fresh)'}`}>
        {locks ? <Lock size={15} className="mt-0.5 shrink-0" aria-hidden /> : downgrade ? <ArrowDownRight size={15} className="mt-0.5 shrink-0" aria-hidden /> : <ArrowUpRight size={15} className="mt-0.5 shrink-0" aria-hidden />}
        <span>{locks
          ? t(`Uses ${usage.tables} tables and ${usage.staff} staff; ${next.name}${bonus ? ' with the extras' : ''} allows ${nextTables} and ${nextStaff}. ${lockSummary} (the newest) will be locked: guests can't order at those tables and those staff can't sign in, until the owner pauses some or upgrades. Nothing is deleted.`, `ប្រើតុ ${usage.tables} និងបុគ្គលិក ${usage.staff}; ${next.name}${bonus ? ' រួមទាំងចំនួនបន្ថែម' : ''} អនុញ្ញាត ${nextTables} និង ${nextStaff}។ ${lockSummary} (ថ្មីបំផុត) នឹងត្រូវចាក់សោ៖ ភ្ញៀវមិនអាចកុម្ម៉ង់នៅតុទាំងនោះ ហើយបុគ្គលិកទាំងនោះមិនអាចចូលបាន រហូតដល់ម្ចាស់ផ្អាកខ្លះ ឬដំឡើង។ គ្មានអ្វីត្រូវលុបទេ។`)
          : t(`Fits current usage. New limits apply straight away; the end date stays ${subscription.period_end}.`, `សមនឹងការប្រើប្រាស់បច្ចុប្បន្ន។ កម្រិតថ្មីអនុវត្តភ្លាមៗ; ថ្ងៃផុតនៅតែ ${subscription.period_end}។`)}</span>
      </p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-[11px] leading-4 text-(--text-secondary)">{t('Applies now. To downgrade from next month instead, change the plan when the period ends.', 'អនុវត្តឥឡូវនេះ។ ដើម្បីបន្ថយពីខែក្រោយ សូមប្តូរគម្រោងនៅពេលរយៈពេលបញ្ចប់។')}</p>
        <button disabled={pending || !next} className={`min-h-11 rounded-lg px-4 text-sm font-semibold text-(--text-invert) disabled:opacity-50 ${locks ? 'bg-(--danger)' : 'bg-(--primary)'}`}>{pending ? t('Changing…', 'កំពុងប្តូរ…') : t('Change plan', 'ប្តូរគម្រោង')}</button>
      </div>
      {state.error && <p role="alert" className="text-sm text-(--danger)">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-(--fresh)">{state.success}</p>}
    </form>
    {confirmDialog}
  </section>
}

const inputClass = 'min-h-11 w-full rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm font-normal'

/** Extra tables and staff places on top of the plan, for this restaurant only. */
function ExtrasCard({ restaurantId, usage, hasPlan }: { restaurantId: string; usage: RestaurantUsage; hasPlan: boolean }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState<FormState>({})
  const [removing, startRemove] = useTransition()
  const [ask, confirmDialog] = useConfirm()
  const [state, submit, pending] = useActionState(async (previous: FormState, form: FormData) => {
    const result = await saveRestaurantExtras(restaurantId, previous, form)
    if (result.success) { setEditing(false); setMessage(result) }
    return result.success ? {} : result
  }, {})
  const extras = usage.extras

  if (usage.extrasStatus !== 'ready') return <section className="flex items-start gap-3 rounded-xl border border-dashed border-(--bg-border) p-4 text-sm">
    <PlusCircle size={18} className="mt-0.5 shrink-0 text-(--text-secondary)" aria-hidden />
    <p className="min-w-0 flex-1 text-(--text-secondary)">{usage.extrasStatus === 'missing'
      ? t('To give this shop extra tables or staff, apply database/RESTAURANT-EXTRAS-SETUP.sql in Supabase, then refresh.', 'ដើម្បីផ្តល់តុ ឬបុគ្គលិកបន្ថែមដល់ហាងនេះ សូមអនុវត្ត database/RESTAURANT-EXTRAS-SETUP.sql នៅក្នុង Supabase រួចផ្ទុកទំព័រឡើងវិញ។')
      : t('Extras could not be loaded. Refresh the page to try again.', 'មិនអាចផ្ទុកចំនួនបន្ថែមបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ។')}</p>
  </section>

  const amounts = extras ? [
    extras.tables ? t(`+${extras.tables} table${extras.tables === 1 ? '' : 's'}`, `តុ +${extras.tables}`) : '',
    extras.staff ? t(`+${extras.staff} staff`, `បុគ្គលិក +${extras.staff}`) : '',
  ].filter(Boolean).join(' · ') : ''
  const until = extras?.expiresOn ? t(`until ${extras.expiresOn}`, `រហូតដល់ ${extras.expiresOn}`) : t('no end date', 'គ្មានថ្ងៃបញ្ចប់')

  const remove = async () => {
    const ok = await ask({
      title: t('Remove extras?', 'ដកចំនួនបន្ថែមចេញ?'),
      message: t('The shop goes back to its plan’s own allowance now. If it uses more than that, the newest tables and staff are locked until the owner frees places. Nothing is deleted.', 'ហាងត្រឡប់ទៅចំនួនអនុញ្ញាតរបស់គម្រោងវិញឥឡូវនេះ។ ប្រសិនបើប្រើលើសពីនោះ តុ និងបុគ្គលិកថ្មីបំផុតនឹងត្រូវចាក់សោ រហូតដល់ម្ចាស់ដោះកន្លែង។ គ្មានអ្វីត្រូវលុបទេ។'),
      confirmLabel: t('Remove extras', 'ដកចំនួនបន្ថែមចេញ'), tone: 'danger',
    })
    if (ok) startRemove(async () => setMessage(await removeRestaurantExtras(restaurantId)))
  }

  return <section aria-labelledby="extras-title" className="rounded-xl border border-(--bg-border)">
    <div className="flex flex-wrap items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-(--primary-glow) text-(--primary)"><PlusCircle size={17} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <h3 id="extras-title" className="text-xs font-semibold text-(--text-secondary)">{t('Extra allowance', 'ចំនួនអនុញ្ញាតបន្ថែម')}</h3>
        {!extras ? <p className="text-sm">{t('None. Give this shop more tables or staff than its plan, without making a new plan.', 'គ្មាន។ ផ្តល់តុ ឬបុគ្គលិកច្រើនជាងគម្រោងដល់ហាងនេះ ដោយមិនចាំបាច់បង្កើតគម្រោងថ្មី។')}</p>
          : extras.active ? <p className="text-sm"><span className="font-semibold">{amounts}</span><span className="text-(--text-secondary)"> · {until}</span></p>
          : <p className="text-sm text-(--danger)">{t(`${amounts} ended on ${extras.expiresOn}. The plan’s own allowance applies again.`, `${amounts} បានបញ្ចប់នៅ ${extras.expiresOn}។ ចំនួនអនុញ្ញាតរបស់គម្រោងអនុវត្តវិញ។`)}</p>}
        {extras && <p className="mt-0.5 truncate text-xs text-(--text-secondary)" title={extras.reason}>{t('Reason', 'មូលហេតុ')}: {extras.reason}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {extras && !editing && <button type="button" onClick={remove} disabled={removing}
          className="min-h-10 rounded-lg border border-(--danger)/40 px-3 text-xs font-semibold text-(--danger) hover:bg-(--danger)/5 disabled:opacity-50">{removing ? t('Removing…', 'កំពុងដកចេញ…') : t('Remove', 'ដកចេញ')}</button>}
        <button type="button" onClick={() => { setEditing(!editing); setMessage({}) }} aria-expanded={editing}
          className="min-h-10 rounded-lg border border-(--bg-border) px-3 text-xs font-semibold hover:bg-(--bg-surface)">
          {editing ? t('Cancel', 'បោះបង់') : extras ? t('Change', 'ប្តូរ') : t('Give extras', 'ផ្តល់ចំនួនបន្ថែម')}</button>
      </div>
    </div>
    {editing && <form action={submit} noValidate className="grid gap-3 border-t border-(--bg-border) p-4">
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2 disabled:opacity-60">
        <label className="grid gap-1.5 text-xs font-semibold">{t('Extra tables', 'តុបន្ថែម')}
          <input name="extra_tables" type="number" inputMode="numeric" min={0} max={EXTRA_LIMITS.tables} step={1} defaultValue={extras?.tables ?? 0} className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-xs font-semibold">{t('Extra staff places', 'កន្លែងបុគ្គលិកបន្ថែម')}
          <input name="extra_staff" type="number" inputMode="numeric" min={0} max={EXTRA_LIMITS.staff} step={1} defaultValue={extras?.staff ?? 0} className={inputClass} />
        </label>
        <div className="grid gap-1.5 text-xs font-semibold">{t('Last day (optional)', 'ថ្ងៃចុងក្រោយ (ស្រេចចិត្ត)')}
          <ExpiryDate initial={extras?.active ? extras.expiresOn ?? '' : ''} label={t('Last day', 'ថ្ងៃចុងក្រោយ')} placeholder={t('No end date', 'គ្មានថ្ងៃបញ្ចប់')} />
          <span className="font-normal text-(--text-secondary)">{t('Leave empty to keep them until you remove them.', 'ទុកទទេ ដើម្បីរក្សាទុករហូតដល់អ្នកដកចេញ។')}</span>
        </div>
        <label className="grid content-start gap-1.5 text-xs font-semibold">{t('Reason', 'មូលហេតុ')}
          <input name="reason" required maxLength={200} defaultValue={extras?.reason ?? ''} placeholder={t('e.g. Festival month, paid $10 extra', 'ឧ. ខែបុណ្យ បង់បន្ថែម $10')} className={inputClass} />
        </label>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-[11px] leading-4 text-(--text-secondary)">{hasPlan
          ? t('Added on top of the plan and kept when the plan changes. Applies now.', 'បន្ថែមលើគម្រោង ហើយរក្សាទុកពេលប្តូរគម្រោង។ អនុវត្តឥឡូវនេះ។')
          : t('Extras only count while the shop has a current plan.', 'ចំនួនបន្ថែមរាប់តែពេលហាងមានគម្រោងបច្ចុប្បន្នប៉ុណ្ណោះ។')}</p>
        <button disabled={pending} className="min-h-11 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) disabled:opacity-50">{pending ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Save extras', 'រក្សាទុកចំនួនបន្ថែម')}</button>
      </div>
      {state.error && <p role="alert" className="text-sm text-(--danger)">{state.error}</p>}
    </form>}
    {!editing && (message.error || message.success) && <p role={message.error ? 'alert' : 'status'} className={`border-t border-(--bg-border) px-4 py-3 text-sm ${message.error ? 'text-(--danger)' : 'text-(--fresh)'}`}>{message.error ?? message.success}</p>}
    {confirmDialog}
  </section>
}

/** The extras' optional last day, posted as expires_on ("" = no end). */
function ExpiryDate({ initial, label, placeholder }: { initial: string; label: string; placeholder: string }) {
  const [value, setValue] = useState(initial)
  return <DatePicker name="expires_on" label={label} placeholder={placeholder} value={value} onChange={setValue} shortcuts />
}
