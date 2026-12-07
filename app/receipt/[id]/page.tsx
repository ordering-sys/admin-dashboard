import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getAuthenticatedUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang, getT } from '@/lib/i18n-server'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { formatUsd } from '@/lib/bakong/core'
import { PrintButton } from '@/components/PrintButton'

export const metadata: Metadata = { title: 'Receipt', robots: { index: false, follow: false } }

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Row = {
  id: string; restaurant_id: string; bill_number: string; kind: string; status: string; note: string | null; resolved_at: string | null
  list_price: string; credit: string; amount: string; currency: string; billing_interval: string; starts_on: string; ends_on: string
  bakong_hash: string | null; from_account_id: string | null; paid_at: string | null
  restaurant: { name: string } | null; plan: { name: string } | null
}

/**
 * Receipt for one paid KHQR plan payment, printable or saved as PDF. The shop's owner sees their
 * own receipts (also after the plan ended); the super admin sees any. Others get a 404, so a
 * receipt id reveals nothing. Only money actually received gets a receipt.
 */
export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/auth/login')
  const { id } = await params
  if (!uuid.test(id) || (user.role !== 'admin' && user.role !== 'super_admin')) notFound()
  const [t, lang] = await Promise.all([getT(), getLang()])
  const db = createAdminClient()
  const [{ data }, settings] = await Promise.all([
    db.from('platform_payments')
      .select('id, restaurant_id, bill_number, kind, status, note, resolved_at, list_price, credit, amount, currency, billing_interval, starts_on, ends_on, bakong_hash, from_account_id, paid_at, restaurant:platform_restaurants!platform_payments_restaurant_id_fkey(name), plan:platform_plans!platform_payments_plan_id_fkey(name)')
      .eq('id', id).eq('status', 'paid').maybeSingle(),
    db.from('platform_settings').select('name, support_email').limit(1).maybeSingle(),
  ])
  const row = data as unknown as Row | null
  if (!row || (user.role === 'admin' && row.restaurant_id !== user.restaurantId)) notFound()

  const platform = String(settings.data?.name ?? '').trim() || 'Bok Tou'
  const email = typeof settings.data?.support_email === 'string' ? settings.data.support_email.trim() : ''
  // A payment applied by hand may cover different dates than the QR quoted, so only show the
  // period when it was applied automatically.
  const appliedAutomatically = !row.note
  const kind = ({ renew: t('Renewal', 'ការបន្ត'), upgrade: t('Upgrade', 'ការដំឡើង'), downgrade: t('Plan change', 'ការប្តូរគម្រោង'), new: t('New period', 'រយៈពេលថ្មី') } as Record<string, string>)[row.kind] ?? row.kind
  const interval = row.billing_interval === 'yearly' ? t('yearly', 'ប្រចាំឆ្នាំ') : t('monthly', 'ប្រចាំខែ')
  const back = user.role === 'super_admin' ? '/platform/payments' : '/help'
  const line = 'flex justify-between gap-4 py-2'

  return <main className="min-h-[calc(100*var(--vh))] bg-(--bg-surface) px-4 py-8 text-(--text-primary) print:bg-white print:p-0 print:text-black">
    <div className="mx-auto mb-4 flex max-w-2xl flex-wrap items-center justify-between gap-3 print:hidden">
      <Link href={back} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-(--primary)"><ArrowLeft size={16} aria-hidden />{t('Back', 'ត្រឡប់ក្រោយ')}</Link>
      <PrintButton />
    </div>

    <article className="mx-auto max-w-2xl rounded-2xl border border-(--bg-border) bg-(--bg-card) p-6 sm:p-10 print:max-w-none print:rounded-none print:border-0 print:bg-white">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-(--bg-border) pb-6 print:border-black/20">
        <div>
          <p className="text-xl font-semibold">{platform}</p>
          {email && <p className="mt-1 text-sm text-(--text-secondary) print:text-black/70">{email}</p>}
        </div>
        <div className="text-right">
          <h1 className="text-2xl font-semibold tracking-tight">{t('Receipt', 'បង្កាន់ដៃ')}</h1>
          <p className="mt-1 font-mono text-sm">{row.bill_number}</p>
          {row.paid_at && <p className="mt-1 text-sm text-(--text-secondary) print:text-black/70">{t('Paid', 'បានបង់')} {formatCambodiaDateTime(row.paid_at, lang)}</p>}
        </div>
      </header>

      <section aria-label={t('Billed to', 'ចេញជូន')} className="border-b border-(--bg-border) py-6 print:border-black/20">
        <p className="text-xs font-semibold text-(--text-secondary) print:text-black/70">{t('Billed to', 'ចេញជូន')}</p>
        <p className="mt-1 text-lg font-semibold [overflow-wrap:anywhere]">{row.restaurant?.name ?? '—'}</p>
      </section>

      <section aria-label={t('Details', 'ព័ត៌មានលម្អិត')} className="border-b border-(--bg-border) py-4 text-sm print:border-black/20">
        <div className={line}><span>{row.plan?.name ?? t('Plan', 'គម្រោង')} · {kind} · {interval}</span><span className="tabular-nums">{formatUsd(row.list_price)}</span></div>
        {appliedAutomatically && <p className="-mt-1 pb-2 text-xs text-(--text-secondary) print:text-black/70">{t(`Service period ${row.starts_on} to ${row.ends_on}`, `រយៈពេលសេវា ${row.starts_on} ដល់ ${row.ends_on}`)}</p>}
        {Number(row.credit) > 0 && <div className={line}><span>{t('Credit for unused days', 'ឥណទានសម្រាប់ថ្ងៃមិនបានប្រើ')}</span><span className="tabular-nums">−{formatUsd(row.credit)}</span></div>}
        <div className={`${line} border-t border-(--bg-border) pt-3 text-base font-semibold print:border-black/20`}><span>{t('Total paid', 'សរុបបានបង់')}</span><span className="tabular-nums">{formatUsd(row.amount)} {row.currency}</span></div>
      </section>

      <section aria-label={t('Payment', 'ការបង់ប្រាក់')} className="grid gap-2 py-6 text-sm">
        <div className={line}><span className="text-(--text-secondary) print:text-black/70">{t('Paid with', 'បង់តាម')}</span><span>Bakong KHQR</span></div>
        {row.from_account_id && <div className={line}><span className="text-(--text-secondary) print:text-black/70">{t('From account', 'ពីគណនី')}</span><span className="[overflow-wrap:anywhere]">{row.from_account_id}</span></div>}
        {row.bakong_hash && <div className="grid gap-1 py-2"><span className="text-(--text-secondary) print:text-black/70">{t('Bakong transaction', 'ប្រតិបត្តិការ Bakong')}</span><span className="font-mono text-xs [overflow-wrap:anywhere]">{row.bakong_hash}</span></div>}
        {!appliedAutomatically && !row.resolved_at && <p className="rounded-xl bg-(--primary-glow) p-3 text-xs text-(--primary) print:bg-transparent print:p-0 print:text-black">{t('Payment received. Our team is applying it to your plan.', 'បានទទួលការបង់ប្រាក់។ ក្រុមរបស់យើងកំពុងអនុវត្តវាទៅគម្រោងរបស់អ្នក។')}</p>}
      </section>

      <footer className="border-t border-(--bg-border) pt-6 text-xs text-(--text-secondary) print:border-black/20 print:text-black/70">
        {t('Thank you for your payment. Keep this receipt for your records.', 'សូមអរគុណសម្រាប់ការបង់ប្រាក់។ សូមរក្សាបង្កាន់ដៃនេះទុកសម្រាប់កំណត់ត្រារបស់អ្នក។')}
      </footer>
    </article>
  </main>
}
