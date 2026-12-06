'use client'

import { useState, useSyncExternalStore } from 'react'
import { CalendarClock, CalendarX2, CreditCard, MessageCircle, Table2, Users, X } from 'lucide-react'
import { ContactDialog } from '@/components/ContactDialog'
import { useI18n } from '@/components/LanguageProvider'
import type { Lang } from '@/lib/i18n'
import type { PlanSummary } from '@/lib/plan-summary'
import { CALENDAR_NAMES } from '@/lib/calendar'

// Keep in step with SUBSCRIPTION_GRACE_DAYS in lib/subscription.ts (server-only).
const GRACE_DAYS = 3
const WARN_DAYS = 7
const LIMIT_DISMISS_KEY = 'admin-plan-limit-dismissed'

/**
 * "9 Dec" / "9 ធ្នូ" for a YYYY-MM-DD calendar day, without time-zone drift. Uses our own month
 * names, not Intl: browsers and Node disagree on Khmer dates, which broke hydration.
 */
function shortDate(day: string, lang: Lang) {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  const month = CALENDAR_NAMES[lang].months[date.getUTCMonth()]
  return `${date.getUTCDate()} ${lang === 'km' ? month : month.slice(0, 3)}`
}

type Stage = 'ok' | 'soon' | 'today' | 'grace'
/** Where the plan is in its life: fine, ending within a week, ending today, or ended (grace days). */
function stageOf(daysLeft: number): Stage {
  if (daysLeft < 0) return 'grace'
  if (daysLeft === 0) return 'today'
  return daysLeft <= WARN_DAYS ? 'soon' : 'ok'
}

const isFull = (meter: { used: number; limit: number }) => meter.limit > 0 && meter.used >= meter.limit

/** Session-only "hide" for the limit banner; expiry banners can't be hidden. */
function useLimitDismissed() {
  const dismissed = useSyncExternalStore(
    callback => { window.addEventListener('admin-plan-limit', callback); return () => window.removeEventListener('admin-plan-limit', callback) },
    () => { try { return sessionStorage.getItem(LIMIT_DISMISS_KEY) === '1' } catch { return false } },
    () => true,
  )
  const dismiss = () => { try { sessionStorage.setItem(LIMIT_DISMISS_KEY, '1') } catch {} window.dispatchEvent(new Event('admin-plan-limit')) }
  return [dismissed, dismiss] as const
}

/**
 * Banner under the top bar, for the owner only. Expiry comes first; when the plan is fine,
 * a full table or staff allowance is shown instead (and can be hidden for the session).
 */
export function PlanBanner({ plan, restaurantName }: { plan: PlanSummary | null; restaurantName: string }) {
  const { t, lang } = useI18n()
  const [limitDismissed, dismissLimit] = useLimitDismissed()
  const [contactOpen, setContactOpen] = useState(false)
  if (!plan) return null
  const stage = stageOf(plan.daysLeft)
  const date = shortDate(plan.periodEnd, lang)

  if (stage !== 'ok') {
    const closesIn = Math.max(GRACE_DAYS + plan.daysLeft, 0)
    const message = stage === 'grace'
      ? closesIn === 0
        ? t('Your plan has ended. Your shop closes tonight.', 'គម្រោងរបស់អ្នកបានផុតកំណត់។ ហាងរបស់អ្នកនឹងបិទយប់នេះ។')
        : t(`Your plan has ended. Your shop closes in ${closesIn} day${closesIn === 1 ? '' : 's'}.`, `គម្រោងរបស់អ្នកបានផុតកំណត់។ ហាងរបស់អ្នកនឹងបិទក្នុង ${closesIn} ថ្ងៃ។`)
      : stage === 'today'
        ? t(`Your ${plan.planName} plan ends today.`, `គម្រោង ${plan.planName} របស់អ្នកផុតកំណត់ថ្ងៃនេះ។`)
        : t(`Your ${plan.planName} plan ends ${date} · ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left.`, `គម្រោង ${plan.planName} របស់អ្នកផុតកំណត់ ${date} · នៅសល់ ${plan.daysLeft} ថ្ងៃ។`)
    return <div role={stage === 'soon' ? 'status' : 'alert'} className="admin-subscription-banner" data-tone={stage === 'soon' ? 'warning' : 'danger'}>
      {stage === 'soon' ? <CalendarClock size={17} aria-hidden /> : <CalendarX2 size={17} aria-hidden />}
      <span className="min-w-0 flex-1">{message}</span>
      <button type="button" className="admin-banner-action" onClick={() => setContactOpen(true)}><MessageCircle size={15} aria-hidden />{t('Renew', 'បន្ត')}</button>
      {contactOpen && <ContactDialog contact={plan.contact} plans={plan.plans} canRequest canPay={plan.canPay} openRequest={plan.openRequest} booked={plan.scheduled} subject={`Renew plan: ${restaurantName}`} onClose={() => setContactOpen(false)}
        title={t('Renew your plan', 'បន្តគម្រោងរបស់អ្នក')}
        message={t(`Keep ${plan.planName} running. Contact us and we'll renew it for you.`, `រក្សា ${plan.planName} ឱ្យដំណើរការ។ ទាក់ទងយើង ហើយយើងនឹងបន្តជូន។`)} />}
    </div>
  }

  const tablesFull = isFull(plan.tables)
  const staffFull = isFull(plan.staff)
  if ((!tablesFull && !staffFull) || limitDismissed) return null
  const message = tablesFull && staffFull
    ? t(`Tables and staff are full on ${plan.planName}.`, `តុ និងបុគ្គលិកពេញហើយលើ ${plan.planName}។`)
    : tablesFull
      ? t(`Tables full · ${plan.tables.used} of ${plan.tables.limit} on ${plan.planName}.`, `តុពេញ · ${plan.tables.used} នៃ ${plan.tables.limit} លើ ${plan.planName}។`)
      : t(`Staff full · ${plan.staff.used} of ${plan.staff.limit} on ${plan.planName}.`, `បុគ្គលិកពេញ · ${plan.staff.used} នៃ ${plan.staff.limit} លើ ${plan.planName}។`)
  return <div role="status" className="admin-subscription-banner" data-tone="info">
    <CreditCard size={17} aria-hidden />
    <span className="min-w-0 flex-1">{message}</span>
    <button type="button" className="admin-banner-action" onClick={() => setContactOpen(true)}><MessageCircle size={15} aria-hidden />{t('Upgrade', 'ដំឡើង')}</button>
    {contactOpen && <ContactDialog contact={plan.contact} plans={plan.plans} canRequest canPay={plan.canPay} openRequest={plan.openRequest} booked={plan.scheduled} subject={`Upgrade plan: ${restaurantName}`} onClose={() => setContactOpen(false)}
      title={t('Upgrade your plan', 'ដំឡើងគម្រោងរបស់អ្នក')}
      message={t('Get more tables and staff. Contact us and we’ll upgrade you today.', 'ទទួលបានតុ និងបុគ្គលិកច្រើនជាងនេះ។ ទាក់ទងយើង ហើយយើងនឹងដំឡើងជូនថ្ងៃនេះ។')} />}
    <button type="button" className="admin-banner-close" onClick={dismissLimit} aria-label={t('Hide for now', 'លាក់សិន')}><X size={16} /></button>
  </div>
}

/** "60 on your plan + 4 extra · extra until 31 Dec", or null when there are no extras of this kind. */
function useExtraNote(extra: number, extras: PlanSummary['extras'], limit: number) {
  const { t, lang } = useI18n()
  if (!extras || extra <= 0) return null
  const base = t(`${limit - extra} on your plan + ${extra} extra`, `${limit - extra} តាមគម្រោង + ${extra} បន្ថែម`)
  if (!extras.expiresOn || extras.daysLeft === null) return { text: base, soon: false }
  const date = shortDate(extras.expiresOn, lang)
  const soon = extras.daysLeft <= WARN_DAYS
  const until = extras.daysLeft === 0
    ? t('extra ends after today', 'ចំនួនបន្ថែមបញ្ចប់ក្រោយថ្ងៃនេះ')
    : soon
      ? t(`extra ends after ${date}`, `ចំនួនបន្ថែមបញ្ចប់ក្រោយ ${date}`)
      : t(`extra until ${date}`, `បន្ថែមរហូតដល់ ${date}`)
  return { text: `${base} · ${until}`, soon }
}

function Meter({ icon: Icon, label, used, limit, note }: { icon: typeof Table2; label: string; used: number; limit: number; note?: { text: string; soon: boolean } | null }) {
  const full = isFull({ used, limit })
  const near = !full && limit > 0 && used / limit >= 0.8
  const percent = limit > 0 ? Math.min(100, Math.round(used / limit * 100)) : 0
  return <div className="min-w-0">
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="flex items-center gap-1.5 text-(--text-secondary)"><Icon size={14} aria-hidden />{label}</span>
      <span className={`font-semibold tabular-nums ${full ? 'text-(--danger)' : ''}`}>{used} / {limit}</span>
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-(--bg-elevated)" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={used}>
      <div className={`h-full rounded-full ${full ? 'bg-(--danger)' : near ? 'bg-(--primary)' : 'bg-(--fresh)'}`} style={{ width: `${percent}%` }} />
    </div>
    {note && <p className={`mt-1.5 text-xs ${note.soon ? 'font-semibold text-(--primary)' : 'text-(--text-secondary)'}`}>{note.text}</p>}
  </div>
}

/** "My plan" card on the owner's dashboard: plan, end date, usage and one contact button. */
export function MyPlanCard({ plan, restaurantName }: { plan: PlanSummary; restaurantName: string }) {
  const { t, lang } = useI18n()
  const [contactOpen, setContactOpen] = useState(false)
  const stage = stageOf(plan.daysLeft)
  const anyFull = isFull(plan.tables) || isFull(plan.staff)
  const extraTablesNote = plan.extras?.tables ? ` (incl. ${plan.extras.tables} extra)` : ''
  const extraTablesNoteKm = plan.extras?.tables ? ` (រួមបន្ថែម ${plan.extras.tables})` : ''
  const tablesNote = useExtraNote(plan.extras?.tables ?? 0, plan.extras, plan.tables.limit)
  const staffNote = useExtraNote(plan.extras?.staff ?? 0, plan.extras, plan.staff.limit)
  const status = stage === 'grace'
    ? { text: t('Ended', 'បានផុត'), tone: 'bg-(--danger)/10 text-(--danger)' }
    : stage === 'ok'
      ? { text: plan.trial ? t('Trial', 'សាកល្បង') : t('Active', 'សកម្ម'), tone: 'bg-(--fresh-glow) text-(--fresh)' }
      : { text: t('Ending soon', 'ជិតផុត'), tone: 'bg-(--primary-glow) text-(--primary)' }
  const when = stage === 'grace'
    ? t(`Ended ${shortDate(plan.periodEnd, lang)}`, `បានផុត ${shortDate(plan.periodEnd, lang)}`)
    : stage === 'today'
      ? t('Ends today', 'ផុតថ្ងៃនេះ')
      : t(`Renews ${shortDate(plan.periodEnd, lang)} · ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left`, `បន្ត ${shortDate(plan.periodEnd, lang)} · នៅសល់ ${plan.daysLeft} ថ្ងៃ`)
  const action = stage !== 'ok' ? t('Renew plan', 'បន្តគម្រោង') : anyFull ? t('Upgrade plan', 'ដំឡើងគម្រោង') : t('Contact us', 'ទាក់ទងយើង')
  return <section aria-labelledby="my-plan-title" className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 sm:p-6">
    <div className="flex flex-wrap items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><CreditCard size={20} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-(--text-secondary)">{t('My plan', 'គម្រោងរបស់ខ្ញុំ')}</p>
        <h2 id="my-plan-title" className="flex flex-wrap items-center gap-2 text-lg font-semibold">{plan.planName}<span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.tone}`}>{status.text}</span></h2>
        <p className={`mt-0.5 text-xs ${stage === 'ok' ? 'text-(--text-secondary)' : stage === 'grace' ? 'text-(--danger)' : 'text-(--primary)'}`}>{when}</p>
        {plan.scheduled && <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-(--primary)"><CalendarClock size={13} aria-hidden />{plan.scheduled.paid ? t(`Changes to ${plan.scheduled.planName} on ${shortDate(plan.scheduled.from, lang)} (paid)`, `ប្តូរទៅ ${plan.scheduled.planName} នៅ ${shortDate(plan.scheduled.from, lang)} (បានបង់)`) : t(`Changes to ${plan.scheduled.planName} on ${shortDate(plan.scheduled.from, lang)} (not paid yet)`, `ប្តូរទៅ ${plan.scheduled.planName} នៅ ${shortDate(plan.scheduled.from, lang)} (មិនទាន់បង់)`)}</p>}
      </div>
      <button type="button" onClick={() => setContactOpen(true)}
        className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold sm:w-auto ${stage !== 'ok' || anyFull ? 'bg-(--primary) text-(--text-invert)' : 'border border-(--bg-border) hover:border-(--primary) hover:text-(--primary)'}`}>
        <MessageCircle size={16} aria-hidden />{action}
      </button>
      {contactOpen && <ContactDialog contact={plan.contact} plans={plan.plans} canRequest canPay={plan.canPay} openRequest={plan.openRequest} booked={plan.scheduled} subject={`${stage !== 'ok' ? 'Renew' : 'Upgrade'} plan: ${restaurantName}`} onClose={() => setContactOpen(false)}
        title={stage !== 'ok' ? t('Renew your plan', 'បន្តគម្រោងរបស់អ្នក') : t('Change your plan', 'ប្តូរគម្រោងរបស់អ្នក')}
        message={plan.canPay
          ? t(`You're on ${plan.planName}: ${plan.tables.limit} tables${extraTablesNote}, ${plan.staff.limit} staff. Renew or change below and pay with KHQR.`, `អ្នកកំពុងប្រើ ${plan.planName}៖ តុ ${plan.tables.limit}${extraTablesNoteKm} បុគ្គលិក ${plan.staff.limit}។ បន្ត ឬប្តូរខាងក្រោម ហើយបង់តាម KHQR។`)
          : plan.scheduled
            ? t(`You're on ${plan.planName} until your change to ${plan.scheduled.planName} on ${shortDate(plan.scheduled.from, lang)}. Contact us to change that.`, `អ្នកប្រើ ${plan.planName} រហូតដល់ប្តូរទៅ ${plan.scheduled.planName} នៅ ${shortDate(plan.scheduled.from, lang)}។ ទាក់ទងយើងដើម្បីកែប្រែ។`)
            : t(`You're on ${plan.planName}: ${plan.tables.limit} tables${extraTablesNote}, ${plan.staff.limit} staff. Contact us to renew or upgrade.`, `អ្នកកំពុងប្រើ ${plan.planName}៖ តុ ${plan.tables.limit}${extraTablesNoteKm} បុគ្គលិក ${plan.staff.limit}។ ទាក់ទងយើងដើម្បីបន្ត ឬដំឡើង។`)} />}
    </div>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <Meter icon={Table2} label={t('Tables', 'តុ')} used={plan.tables.used} limit={plan.tables.limit} note={tablesNote} />
      <Meter icon={Users} label={t('Staff (incl. you)', 'បុគ្គលិក (រួមទាំងអ្នក)')} used={plan.staff.used} limit={plan.staff.limit} note={staffNote} />
    </div>
  </section>
}
