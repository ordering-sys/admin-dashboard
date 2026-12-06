import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { CHECK_GAP_MS, EXPIRY_MARGIN_MS } from '@/lib/bakong/core'
import { checkTransactionByMd5, getBakongConfig } from '@/lib/bakong/server'
import { escapeTelegramHtml, sendPlatformAlert } from '@/lib/telegram'

export type PaymentRow = {
  id: string
  restaurant_id: string
  status: 'pending' | 'paid' | 'expired' | 'failed' | 'cancelled'
  md5: string
  expires_at: string
  last_checked_at: string | null
  check_count: number
  note: string | null
  resolved_at: string | null
}

/** What the owner's screen shows. 'review' = money arrived but a person has to apply it. */
export type PaymentState = 'pending' | 'paid' | 'review' | 'expired' | 'failed' | 'cancelled'

export const PAYMENT_COLUMNS = 'id, restaurant_id, status, md5, expires_at, last_checked_at, check_count, note, resolved_at'

const stateOf = (row: Pick<PaymentRow, 'status' | 'note' | 'resolved_at'>): PaymentState =>
  row.status === 'paid' && row.note && !row.resolved_at ? 'review' : row.status

/**
 * Asks Bakong about one payment and records the answer. Safe to call from many tabs and
 * servers: the database throttle lets one call through per CHECK_GAP_MS, and confirming is
 * idempotent. Expired or replaced QRs get one last look after expiry, in case they were paid.
 */
export async function syncPayment(row: PaymentRow): Promise<PaymentState> {
  const now = Date.now()
  const expiresAt = Date.parse(row.expires_at)
  const finalCheckDue = now > expiresAt + EXPIRY_MARGIN_MS
  const lastChecked = row.last_checked_at ? Date.parse(row.last_checked_at) : 0
  if (row.status === 'paid' || row.status === 'failed') return stateOf(row)
  // Expired/cancelled rows: one check after expiry is enough, because no bank accepts the QR after that.
  if (row.status !== 'pending' && (!finalCheckDue || lastChecked > expiresAt + EXPIRY_MARGIN_MS)) return stateOf(row)

  const config = getBakongConfig()
  if (!config) return stateOf(row)
  const db = createAdminClient()

  // Claim this check: only one caller wins when several poll at once.
  const claimedAt = new Date(now).toISOString()
  const { data: claimed } = await db.from('platform_payments')
    .update({ last_checked_at: claimedAt, check_count: row.check_count + 1, updated_at: claimedAt })
    .eq('id', row.id).eq('status', row.status)
    .or(`last_checked_at.is.null,last_checked_at.lt."${new Date(now - CHECK_GAP_MS).toISOString()}"`)
    .select('id').maybeSingle()
  if (!claimed) return stateOf(row)

  const result = await checkTransactionByMd5(config, row.md5)
  if (result.state === 'paid') {
    const { data, error } = await db.rpc('platform_confirm_plan_payment', {
      p_payment_id: row.id, p_hash: result.hash, p_from_account: result.fromAccountId,
      p_to_account: result.toAccountId, p_amount: result.amount, p_currency: result.currency,
    })
    if (error) { console.error('Bakong payment confirm failed:', row.id, error.message); return stateOf(row) }
    if (data === 'mismatch') console.error('Bakong payment did not match its QR:', row.id)
    if (data === 'paid_needs_review') console.error('Bakong payment needs review:', row.id)
    if (data === 'mismatch' || data === 'paid_needs_review') await alertSuperAdmin(row.id, data)
    // 'paid' comes back only to the one call that confirmed it ('already_paid' after), so this sends once.
    if (data === 'paid') await alertPaymentReceived(row.id)
    return data === 'paid' || data === 'already_paid' ? 'paid' : data === 'paid_needs_review' ? 'review' : data === 'mismatch' ? 'failed' : stateOf(row)
  }
  if (result.state === 'error') {
    console.error('Bakong check failed:', row.id, result.reason, result.httpStatus, result.code ?? '')
    return stateOf(row)
  }
  // Not found or failed at Bakong: a pending QR past its expiry (plus margin) is finished.
  if (row.status === 'pending' && finalCheckDue) {
    await db.from('platform_payments').update({ status: 'expired', updated_at: new Date().toISOString() }).eq('id', row.id).eq('status', 'pending')
    return 'expired'
  }
  return stateOf(row)
}

/**
 * Tells the platform owner on Telegram that money arrived but needs a person. Runs once per
 * payment: only the call that moved it to paid/failed gets here. Best effort, never throws.
 */
async function alertSuperAdmin(paymentId: string, outcome: 'mismatch' | 'paid_needs_review') {
  try {
    const { data } = await createAdminClient().from('platform_payments')
      .select('bill_number, amount, paid_amount, restaurant:platform_restaurants!platform_payments_restaurant_id_fkey(name)')
      .eq('id', paymentId).maybeSingle()
    const row = data as unknown as { bill_number: string; amount: string; paid_amount: string | null; restaurant: { name: string } | null } | null
    const shop = escapeTelegramHtml(row?.restaurant?.name ?? 'A shop')
    const bill = escapeTelegramHtml(row?.bill_number ?? paymentId)
    const base = process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, '')
    const link = base && /^https?:\/\//.test(base) ? `\n${escapeTelegramHtml(base)}/platform/payments` : ''
    const amount = escapeTelegramHtml(String(row?.amount ?? '?'))
    await sendPlatformAlert(outcome === 'mismatch'
      ? `⚠️ <b>KHQR payment didn't match its QR</b>\n${shop} · ${bill}\nExpected $${amount}, received $${escapeTelegramHtml(String(row?.paid_amount ?? '?'))}. Check it in your bank app, then resolve it.${link}`
      : `💰 <b>KHQR payment needs applying</b>\n${shop} · ${bill} · $${amount}\nPaid, but the plan changed while they paid. Apply or resolve it.${link}`)
  } catch {
    console.error('Platform alert skipped:', paymentId)
  }
}

/** Tells the platform owner on Telegram that a shop paid. Best effort, never throws. */
async function alertPaymentReceived(paymentId: string) {
  try {
    const { data } = await createAdminClient().from('platform_payments')
      .select('bill_number, amount, kind, ends_on, restaurant:platform_restaurants!platform_payments_restaurant_id_fkey(name), plan:platform_plans!platform_payments_plan_id_fkey(name)')
      .eq('id', paymentId).maybeSingle()
    const row = data as unknown as { bill_number: string; amount: string; kind: string; ends_on: string; restaurant: { name: string } | null; plan: { name: string } | null } | null
    const kind = ({ new: 'New plan', renew: 'Renewal', upgrade: 'Upgrade' } as Record<string, string>)[row?.kind ?? ''] ?? 'Payment'
    const base = process.env.NEXTAUTH_URL?.trim().replace(/\/+$/, '')
    const link = base && /^https?:\/\//.test(base) ? `\n${escapeTelegramHtml(base)}/receipt/${paymentId}` : ''
    await sendPlatformAlert(`✅ <b>KHQR payment received</b>\n${escapeTelegramHtml(row?.restaurant?.name ?? 'A shop')} · ${escapeTelegramHtml(row?.plan?.name ?? '')} · <b>$${escapeTelegramHtml(String(row?.amount ?? '?'))}</b>
${kind}, paid until ${escapeTelegramHtml(String(row?.ends_on ?? '?'))} · ${escapeTelegramHtml(row?.bill_number ?? '')}${link}`)
  } catch {
    console.error('Payment alert skipped:', paymentId)
  }
}

/**
 * Re-checks payments that may still turn out paid: open QRs, and expired or replaced ones
 * that haven't had their last look yet. Runs when the owner's or super admin's pages load,
 * so a payment counts even if the owner closed the QR. Bounded, and never throws.
 */
export async function recheckOpenPayments(restaurantId: string | null, limit = 5): Promise<void> {
  if (!getBakongConfig()) return
  try {
    const since = new Date(Date.now() - 60 * 60_000).toISOString()
    let query = createAdminClient().from('platform_payments').select(PAYMENT_COLUMNS)
      .in('status', ['pending', 'expired', 'cancelled']).gte('expires_at', since)
      .order('created_at', { ascending: false }).limit(limit)
    if (restaurantId) query = query.eq('restaurant_id', restaurantId)
    const { data } = await query
    await Promise.all(((data ?? []) as PaymentRow[]).map(row => syncPayment(row).catch(() => null)))
  } catch (error) {
    console.error('Bakong re-check skipped:', error instanceof Error ? error.message : 'unknown error')
  }
}
