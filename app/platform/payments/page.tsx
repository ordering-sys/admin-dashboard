import Link from 'next/link'
import { AlertTriangle, CalendarClock, CircleCheck, Clock3, FileText, Receipt, XCircle } from 'lucide-react'
import { platformToday, requirePlatformStaff } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang, getT } from '@/lib/i18n-server'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { formatUsd } from '@/lib/bakong/core'
import { recheckOpenPayments } from '@/lib/bakong/payments'
import { onlinePaymentReady } from '@/lib/plan-summary'
import { PaymentFollowUp } from '@/components/platform/PaymentFollowUp'

type Row = {
  id: string; bill_number: string; kind: string; amount: string; credit: string; status: string; note: string | null
  bakong_hash: string | null; from_account_id: string | null; created_at: string; paid_at: string | null
  resolved_at: string | null; resolution: string | null
  restaurant: { name: string } | null; plan: { name: string } | null
}
type Booked = {
  id: string; period_end: string; scheduled_from: string
  restaurant: { name: string } | null; current: { name: string } | null; next: { name: string } | null
}

const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card)'

/**
 * Super admin view of KHQR plan payments. What needs a person comes first, with the action
 * right there: paid-but-not-applied (apply or resolve), mismatches (resolve), and booked
 * downgrades (cancel). Everything below is the record.
 */
export default async function PlatformPaymentsPage() {
  await requirePlatformStaff()
  const [t, lang] = await Promise.all([getT(), getLang()])
  await recheckOpenPayments(null, 10)
  const db = createAdminClient()
  const [payments, booked] = await Promise.all([
    db.from('platform_payments')
      .select('id, bill_number, kind, amount, credit, status, note, bakong_hash, from_account_id, created_at, paid_at, resolved_at, resolution, restaurant:platform_restaurants!platform_payments_restaurant_id_fkey(name), plan:platform_plans!platform_payments_plan_id_fkey(name)')
      .order('created_at', { ascending: false }).limit(100),
    db.from('platform_subscriptions')
      .select('id, period_end, scheduled_from, restaurant:platform_restaurants(name), current:platform_plans!platform_subscriptions_plan_id_fkey(name), next:platform_plans!platform_subscriptions_scheduled_plan_id_fkey(name)')
      .not('scheduled_plan_id', 'is', null).gt('scheduled_from', platformToday()).order('scheduled_from').limit(50),
  ])
  const rows = (payments.data ?? []) as unknown as Row[]
  const bookedRows = (booked.data ?? []) as unknown as Booked[]
  const open = (row: Row) => !row.resolved_at && (row.status === 'failed' || (row.status === 'paid' && !!row.note))
  const attention = rows.filter(open)
  const others = rows.filter(row => !open(row))

  const kind = (value: string) => ({ renew: t('Renew', 'បន្ត'), upgrade: t('Upgrade', 'ដំឡើង'), downgrade: t('Downgrade', 'បន្ថយ'), new: t('New period', 'រយៈពេលថ្មី') })[value] ?? value
  const badge = (row: Row) => {
    if (row.resolved_at) return <span className="inline-flex items-center gap-1 rounded-full bg-(--bg-elevated) px-2.5 py-1 text-[11px] font-semibold text-(--text-secondary)"><CircleCheck size={12} aria-hidden />{t('Resolved', 'បានដោះស្រាយ')}</span>
    if (row.status === 'paid' && row.note) return <span className="inline-flex items-center gap-1 rounded-full bg-(--primary-glow) px-2.5 py-1 text-[11px] font-semibold text-(--primary)"><AlertTriangle size={12} aria-hidden />{t('Paid · not applied', 'បានបង់ · មិនទាន់អនុវត្ត')}</span>
    if (row.status === 'paid') return <span className="inline-flex items-center gap-1 rounded-full bg-(--fresh-glow) px-2.5 py-1 text-[11px] font-semibold text-(--fresh)"><CircleCheck size={12} aria-hidden />{t('Paid', 'បានបង់')}</span>
    if (row.status === 'failed') return <span className="inline-flex items-center gap-1 rounded-full bg-(--danger)/10 px-2.5 py-1 text-[11px] font-semibold text-(--danger)"><XCircle size={12} aria-hidden />{t('Mismatch', 'មិនត្រូវគ្នា')}</span>
    if (row.status === 'pending') return <span className="inline-flex items-center gap-1 rounded-full bg-(--bg-elevated) px-2.5 py-1 text-[11px] font-semibold text-(--text-secondary)"><Clock3 size={12} aria-hidden />{t('Waiting', 'កំពុងរង់ចាំ')}</span>
    return <span className="rounded-full bg-(--bg-elevated) px-2.5 py-1 text-[11px] font-semibold text-(--text-secondary)">{row.status === 'expired' ? t('Expired', 'ផុតកំណត់') : t('Replaced', 'បានជំនួស')}</span>
  }
  const list = (items: Row[], withActions: boolean) => <ul className="divide-y divide-(--bg-border)">{items.map(row => <li key={row.id} className="grid gap-1.5 px-5 py-4 sm:px-6">
    <div className="flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere]">{row.restaurant?.name ?? '—'} · {row.plan?.name ?? '—'} · {kind(row.kind)}</p>
      <span className="text-sm font-semibold tabular-nums">{formatUsd(row.amount)}</span>
      {badge(row)}
      {row.status === 'paid' && <Link href={`/receipt/${row.id}`} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-(--bg-border) px-2.5 text-xs font-semibold hover:border-(--primary) hover:text-(--primary)"><FileText size={13} aria-hidden />{t('Receipt', 'បង្កាន់ដៃ')}</Link>}
    </div>
    <p className="text-xs text-(--text-secondary) [overflow-wrap:anywhere]"><span className="font-mono">{row.bill_number}</span> · {formatCambodiaDateTime(String(row.paid_at ?? row.created_at), lang)}
      {Number(row.credit) > 0 && <> · {t(`credit ${formatUsd(row.credit)}`, `ឥណទាន ${formatUsd(row.credit)}`)}</>}
      {row.from_account_id && <> · {t('from', 'ពី')} {row.from_account_id}</>}
      {row.bakong_hash && <> · <span className="font-mono">{row.bakong_hash}</span></>}</p>
    {row.note && !row.resolved_at && <p className="text-xs text-(--danger)">{row.note}</p>}
    {row.resolution && <p className="text-xs text-(--text-secondary)">{t('Resolution:', 'ដំណោះស្រាយ៖')} {row.resolution}</p>}
    {withActions && <PaymentFollowUp kind={row.status === 'failed' ? 'mismatch' : 'review'} id={row.id} />}
  </li>)}</ul>

  return <div className="mx-auto max-w-5xl space-y-6 text-(--text-primary)">
    <header>
      <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight"><Receipt size={26} className="text-(--primary)" aria-hidden />{t('KHQR payments', 'ការបង់ប្រាក់ KHQR')}</h1>
      <p className="mt-2 text-sm text-(--text-secondary)">{t('Plan payments owners made with Bakong KHQR. Matching payments extend the subscription automatically.', 'ការបង់ថ្លៃគម្រោងដែលម្ចាស់ហាងបានធ្វើតាម Bakong KHQR។ ការបង់ដែលត្រូវគ្នានឹងបន្តការជាវដោយស្វ័យប្រវត្តិ។')}</p>
      {!onlinePaymentReady() && <p role="status" className="mt-3 rounded-xl bg-(--danger)/10 p-3 text-sm text-(--danger)">{t('Bakong isn’t set up: check the BAKONG_* settings on the server. Owners can’t pay online until then.', 'Bakong មិនទាន់រៀបចំទេ៖ សូមពិនិត្យការកំណត់ BAKONG_* នៅលើម៉ាស៊ីនមេ។ ម្ចាស់ហាងមិនអាចបង់អនឡាញបានទេរហូតដល់ពេលនោះ។')}</p>}
    </header>
    {payments.error ? <p className={`${card} p-6 text-sm text-(--danger)`}>{t('Could not load payments. Make sure database/BAKONG-PAYMENT-SETUP.sql has been applied.', 'មិនអាចផ្ទុកការបង់ប្រាក់បានទេ។ សូមប្រាកដថាបានដំណើរការ database/BAKONG-PAYMENT-SETUP.sql។')}</p>
      : <>
        {attention.length > 0 && <section aria-labelledby="attention-title" className={`${card} border-(--danger)/40`}>
          <div className="border-b border-(--bg-border) px-5 py-4 sm:px-6">
            <h2 id="attention-title" className="font-semibold">{t(`Needs your attention (${attention.length})`, `ត្រូវការការយកចិត្តទុកដាក់ (${attention.length})`)}</h2>
            <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Money arrived but wasn’t applied automatically, or didn’t match its QR. Check the Bakong hash in your bank app first.', 'ប្រាក់បានមកដល់ ប៉ុន្តែមិនត្រូវបានអនុវត្តដោយស្វ័យប្រវត្តិ ឬមិនត្រូវនឹង QR។ សូមពិនិត្យ Bakong hash ក្នុងកម្មវិធីធនាគាររបស់អ្នកជាមុន។')}</p>
          </div>
          {list(attention, true)}
        </section>}

        {!booked.error && bookedRows.length > 0 && <section aria-labelledby="booked-title" className={card}>
          <div className="border-b border-(--bg-border) px-5 py-4 sm:px-6">
            <h2 id="booked-title" className="flex items-center gap-2 font-semibold"><CalendarClock size={18} className="text-(--primary)" aria-hidden />{t('Booked plan changes', 'ការប្តូរគម្រោងដែលបានកក់')}</h2>
            <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Cheaper plans owners booked for the end of their period. Owners can undo a booking themselves until they pay for it.', 'គម្រោងថោកជាងដែលម្ចាស់ហាងបានកក់សម្រាប់ចុងរយៈពេល។ ម្ចាស់ហាងអាចបោះបង់ការកក់ដោយខ្លួនឯង រហូតដល់ពួកគេបង់សម្រាប់វា។')}</p>
          </div>
          <ul className="divide-y divide-(--bg-border)">{bookedRows.map(row => <li key={row.id} className="grid gap-2 px-5 py-4 sm:px-6">
            <p className="text-sm font-semibold [overflow-wrap:anywhere]">{row.restaurant?.name ?? '—'}: {row.current?.name ?? '—'} → {row.next?.name ?? '—'}</p>
            {row.period_end >= row.scheduled_from
              ? <p className="text-xs text-(--text-secondary)">{t(`Starts ${row.scheduled_from}. Paid ahead to ${row.period_end}, so it can't be cancelled here: refund or settle the difference with the owner first.`, `ចាប់ផ្តើម ${row.scheduled_from}។ បានបង់ជាមុនដល់ ${row.period_end} ដូច្នេះមិនអាចបោះបង់នៅទីនេះបានទេ៖ សូមប្រគល់ប្រាក់ ឬទូទាត់ភាពខុសគ្នាជាមួយម្ចាស់ហាងជាមុន។`)}</p>
              : <>
                <p className="text-xs text-(--text-secondary)">{t(`Starts ${row.scheduled_from}. Not paid yet: the current period ends ${row.period_end}.`, `ចាប់ផ្តើម ${row.scheduled_from}។ មិនទាន់បង់ទេ៖ រយៈពេលបច្ចុប្បន្នផុត ${row.period_end}។`)}</p>
                <PaymentFollowUp kind="schedule" id={row.id} />
              </>}
          </li>)}</ul>
        </section>}

        <section aria-labelledby="all-title" className={card}>
          <h2 id="all-title" className="border-b border-(--bg-border) px-5 py-4 font-semibold sm:px-6">{t('Recent payments', 'ការបង់ប្រាក់ថ្មីៗ')}</h2>
          {others.length ? list(others, false) : <p className="px-6 py-10 text-center text-sm text-(--text-secondary)">{t('No payments yet.', 'មិនទាន់មានការបង់ប្រាក់ទេ។')}</p>}
        </section>
      </>}
  </div>
}
