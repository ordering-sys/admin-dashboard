import Link from 'next/link'
import { redirect } from 'next/navigation'
import { CircleCheck, Clock3, FileText, Headset, Inbox, LifeBuoy, LoaderCircle, MessageSquare, QrCode, Receipt, Sparkles } from 'lucide-react'
import { requireRestaurantUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { getPlanSummary } from '@/lib/plan-summary'
import { contactFromSettings, HELP_PREFIX, PLAN_REQUEST_PREFIX } from '@/lib/support-contact'
import { getLang, getT } from '@/lib/i18n-server'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { MyPlanCard } from '@/components/PlanNotice'
import { ContactLinks, PlanPicker } from '@/components/PlanPicker'
import { HelpMessageForm } from '@/components/HelpMessageForm'
import { recheckOpenPayments } from '@/lib/bakong/payments'
import { formatUsd } from '@/lib/bakong/core'

const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card)'

/** Owner's Plan & help page: current plan, compare and request plans, message the platform, follow requests. */
export default async function HelpPage() {
  const actor = await requireRestaurantUser()
  if (actor.role !== 'admin') redirect(actor.role === 'chef' ? '/kds' : '/dashboard')
  const [t, lang] = await Promise.all([getT(), getLang()])
  const db = createAdminClient()
  // A QR paid after the owner closed it still counts: the plan and payment history are read only
  // after this recheck. The tickets and contact settings don't depend on it, so they load meanwhile.
  // The owner's own tickets and payments only: restaurant comes from the session.
  const afterRecheck = recheckOpenPayments(actor.restaurantId).then(() => Promise.all([
    getPlanSummary(actor.restaurantId).catch(() => null),
    // Missing table (SQL not applied yet) just means no history.
    db.from('platform_payments').select('id, bill_number, amount, status, note, resolved_at, kind, created_at, paid_at, platform_plans!platform_payments_plan_id_fkey(name)')
      .eq('restaurant_id', actor.restaurantId).in('status', ['paid', 'failed']).order('created_at', { ascending: false }).limit(8),
  ]))
  const [[plan, payments], planRequests, messages, settings] = await Promise.all([
    afterRecheck,
    db.from('platform_support_tickets').select('id, subject, status, priority, created_at').eq('restaurant_id', actor.restaurantId).like('subject', `${PLAN_REQUEST_PREFIX}%`).order('created_at', { ascending: false }).limit(10),
    db.from('platform_support_tickets').select('id, subject, status, priority, created_at').eq('restaurant_id', actor.restaurantId).like('subject', `${HELP_PREFIX}%`).order('created_at', { ascending: false }).limit(10),
    // Only used when there is no current plan, but cheap, so it loads alongside instead of after.
    db.from('platform_settings').select('*').limit(1).maybeSingle(),
  ])
  const paymentRows = (payments.data ?? []) as unknown as { id: string; bill_number: string; amount: string; status: string; note: string | null; resolved_at: string | null; kind: string; created_at: string; paid_at: string | null; platform_plans: { name: string } | null }[]
  const requests = [...(planRequests.data ?? []).map(row => ({ ...row, kind: 'plan' as const })), ...(messages.data ?? []).map(row => ({ ...row, kind: 'help' as const }))]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 12)
  const historyFailed = !!planRequests.error || !!messages.error
  // Without a current plan the summary is null; still show how to reach us.
  const contact = plan?.contact ?? contactFromSettings(settings.data as Record<string, unknown> | null)
  const shop = actor.restaurantName ?? ''

  const statusBadge = (status: string) => status === 'resolved'
    ? <span className="inline-flex items-center gap-1 rounded-full bg-(--fresh-glow) px-2.5 py-1 text-[11px] font-semibold text-(--fresh)"><CircleCheck size={12} aria-hidden />{t('Done', 'រួចរាល់')}</span>
    : status === 'in_progress'
      ? <span className="inline-flex items-center gap-1 rounded-full bg-(--primary-glow) px-2.5 py-1 text-[11px] font-semibold text-(--primary)"><LoaderCircle size={12} aria-hidden />{t('In progress', 'កំពុងដំណើរការ')}</span>
      : <span className="inline-flex items-center gap-1 rounded-full bg-(--bg-elevated) px-2.5 py-1 text-[11px] font-semibold text-(--text-secondary)"><Clock3 size={12} aria-hidden />{t('Sent', 'បានផ្ញើ')}</span>

  return <div className="mx-auto max-w-7xl space-y-6 text-(--text-primary)">
    <header>
      <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-[0.14em] text-(--primary)"><LifeBuoy size={14} aria-hidden />{t('WE’RE HERE TO HELP', 'យើងនៅទីនេះដើម្បីជួយ')}</span>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{t('Plan & help', 'គម្រោង និងជំនួយ')}</h1>
      <p className="mt-2 text-sm text-(--text-secondary)">{t('Your plan, upgrades and messages to our team.', 'គម្រោង ការដំឡើង និងសារទៅក្រុមរបស់យើង។')}</p>
    </header>

    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid min-w-0 gap-6">
        {plan ? <MyPlanCard plan={plan} restaurantName={shop} /> : <section className={`${card} p-5 text-sm text-(--text-secondary)`}>{t('No current plan. Contact us to start or renew one.', 'គ្មានគម្រោងបច្ចុប្បន្ន។ ទាក់ទងយើងដើម្បីចាប់ផ្តើម ឬបន្តគម្រោង។')}</section>}

        {plan && <section aria-labelledby="compare-title" className={`${card} p-5 sm:p-6`}>
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Sparkles size={18} aria-hidden /></span>
            <div><h2 id="compare-title" className="font-semibold">{t('Compare plans', 'ប្រៀបធៀបគម្រោង')}</h2>
              <p className="mt-0.5 text-xs text-(--text-secondary)">{plan.canPay
                ? t('Renew or upgrade with KHQR: upgrades start right away. A cheaper plan is booked for free and starts when your current period ends; pay for it before then.', 'បន្ត ឬដំឡើងតាម KHQR៖ ការដំឡើងចាប់ផ្តើមភ្លាមៗ។ គម្រោងថោកជាងត្រូវបានកក់ដោយឥតគិតថ្លៃ ហើយចាប់ផ្តើមពេលរយៈពេលបច្ចុប្បន្នផុត សូមបង់សម្រាប់វាមុនពេលនោះ។')
                : t('Choose a plan and send a request. We’ll confirm and switch it for you.', 'ជ្រើសរើសគម្រោង ហើយផ្ញើសំណើ។ យើងនឹងបញ្ជាក់ និងប្តូរជូន។')}</p></div>
          </div>
          <PlanPicker plans={plan.plans} canRequest canPay={plan.canPay} openRequest={plan.openRequest} booked={plan.scheduled} layout="cards"
            need={plan.tables.used >= plan.tables.limit ? 'tables' : plan.staff.used >= plan.staff.limit ? 'staff' : undefined} />
        </section>}

        {payments.error && payments.error.code !== '42P01' && payments.error.code !== 'PGRST205' && <p role="alert" className={`${card} p-5 text-sm text-(--danger)`}>{t('Could not load your payments. Refresh to try again.', 'មិនអាចផ្ទុកការបង់ប្រាក់របស់អ្នកបានទេ។ សូមផ្ទុកឡើងវិញ។')}</p>}
        {paymentRows.length > 0 && <section aria-labelledby="payments-title" className={card}>
          <div className="flex items-center gap-3 border-b border-(--bg-border) px-5 py-4 sm:px-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Receipt size={18} aria-hidden /></span>
            <div><h2 id="payments-title" className="font-semibold">{t('Payments', 'ការបង់ប្រាក់')}</h2>
              <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Plan payments made with KHQR.', 'ការបង់ថ្លៃគម្រោងតាម KHQR។')}</p></div>
          </div>
          <ul className="divide-y divide-(--bg-border)">{paymentRows.map(row => {
            const review = row.status === 'paid' && !!row.note && !row.resolved_at
            return <li key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-(--bg-elevated) text-(--text-secondary)"><QrCode size={16} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold [overflow-wrap:anywhere]">{row.platform_plans?.name ?? t('Plan', 'គម្រោង')} · <span className="tabular-nums">{formatUsd(row.amount)}</span></p>
                <p className="mt-0.5 text-xs text-(--text-secondary)"><span className="font-mono">{row.bill_number}</span> · {formatCambodiaDateTime(String(row.paid_at ?? row.created_at), lang)}</p>
              </div>
              {row.status === 'failed' && row.resolved_at
                ? <span className="rounded-full bg-(--bg-elevated) px-2.5 py-1 text-[11px] font-semibold text-(--text-secondary)">{t('Resolved', 'បានដោះស្រាយ')}</span>
                : row.status === 'failed'
                ? <span className="rounded-full bg-(--danger)/10 px-2.5 py-1 text-[11px] font-semibold text-(--danger)">{t('Needs checking', 'ត្រូវពិនិត្យ')}</span>
                : review
                  ? <span className="rounded-full bg-(--primary-glow) px-2.5 py-1 text-[11px] font-semibold text-(--primary)">{t('Paid · being applied', 'បានបង់ · កំពុងអនុវត្ត')}</span>
                  : <span className="inline-flex items-center gap-1 rounded-full bg-(--fresh-glow) px-2.5 py-1 text-[11px] font-semibold text-(--fresh)"><CircleCheck size={12} aria-hidden />{t('Paid', 'បានបង់')}</span>}
              {row.status === 'paid' && <Link href={`/receipt/${row.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-(--bg-border) px-3 text-xs font-semibold hover:border-(--primary) hover:text-(--primary)"><FileText size={14} aria-hidden />{t('Receipt', 'បង្កាន់ដៃ')}</Link>}
            </li>
          })}</ul>
        </section>}

        <section aria-labelledby="history-title" className={card}>
          <div className="flex items-center gap-3 border-b border-(--bg-border) px-5 py-4 sm:px-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Inbox size={18} aria-hidden /></span>
            <div><h2 id="history-title" className="font-semibold">{t('My requests', 'សំណើរបស់ខ្ញុំ')}</h2>
              <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Plan requests and messages you sent.', 'សំណើគម្រោង និងសារដែលអ្នកបានផ្ញើ។')}</p></div>
          </div>
          {historyFailed ? <p className="px-6 py-8 text-sm text-(--danger)">{t('Could not load your requests. Refresh to try again.', 'មិនអាចផ្ទុកសំណើរបស់អ្នកបានទេ។ សូមផ្ទុកឡើងវិញ។')}</p>
            : !requests.length ? <div className="px-6 py-10 text-center"><MessageSquare size={26} className="mx-auto text-(--text-secondary)" aria-hidden /><p className="mt-3 text-sm text-(--text-secondary)">{t('Nothing sent yet.', 'មិនទាន់បានផ្ញើអ្វីទេ។')}</p></div>
            : <ul className="divide-y divide-(--bg-border)">{requests.map(row => {
              const title = row.kind === 'plan'
                ? t(`Plan request: ${String(row.subject).slice(PLAN_REQUEST_PREFIX.length)}`, `ស្នើគម្រោង៖ ${String(row.subject).slice(PLAN_REQUEST_PREFIX.length)}`)
                : String(row.subject).slice(HELP_PREFIX.length)
              return <li key={row.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
                <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${row.kind === 'plan' ? 'bg-(--primary-glow) text-(--primary)' : 'bg-(--bg-elevated) text-(--text-secondary)'}`}>{row.kind === 'plan' ? <Sparkles size={16} aria-hidden /> : <MessageSquare size={16} aria-hidden />}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold" title={title}>{title}</p>
                  <p className="mt-0.5 text-xs text-(--text-secondary)">{formatCambodiaDateTime(String(row.created_at), lang)}{row.priority === 'urgent' && <span className="ml-2 font-semibold text-(--danger)">{t('Urgent', 'បន្ទាន់')}</span>}</p>
                </div>
                {statusBadge(String(row.status))}
              </li>
            })}</ul>}
        </section>
      </div>

      <aside className="grid gap-6 lg:sticky lg:top-24">
        <section aria-labelledby="contact-title" className={`${card} p-5 sm:p-6`}>
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Headset size={18} aria-hidden /></span>
            <div><h2 id="contact-title" className="font-semibold">{t('Contact us', 'ទាក់ទងយើង')}</h2>
              <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Fastest for urgent help.', 'លឿនបំផុតសម្រាប់ជំនួយបន្ទាន់។')}</p></div>
          </div>
          <ContactLinks contact={contact} subject={`Help: ${shop}`} />
        </section>
        <section aria-labelledby="message-title" className={`${card} p-5 sm:p-6`}>
          <div className="mb-4 flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><MessageSquare size={18} aria-hidden /></span>
            <div><h2 id="message-title" className="font-semibold">{t('Send a message', 'ផ្ញើសារ')}</h2>
              <p className="mt-0.5 text-xs text-(--text-secondary)">{t('It goes straight to our support team.', 'វាទៅដល់ក្រុមជំនួយរបស់យើងផ្ទាល់។')}</p></div>
          </div>
          <HelpMessageForm />
        </section>
      </aside>
    </div>
  </div>
}
