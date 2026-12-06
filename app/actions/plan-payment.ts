'use server'

import { randomBytes } from 'node:crypto'
import QRCode from 'qrcode'
import { revalidatePath } from 'next/cache'
import { getAuthenticatedUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'
import { billNumberFrom, kindText, paymentErrorText, QR_TTL_MS, toCents, type PaymentKind } from '@/lib/bakong/core'
import { createPlanQr, getBakongConfig } from '@/lib/bakong/server'
import { PAYMENT_COLUMNS, syncPayment, type PaymentRow, type PaymentState } from '@/lib/bakong/payments'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MINUTE = 60_000

export type StartedPayment = {
  paymentId: string
  qrImage: string
  amount: string
  listPrice: string
  credit: string
  currency: 'USD'
  planName: string
  merchantName: string
  billNumber: string
  summary: string
  expiresAt: string
}

/**
 * The shop owner, read from the session. Allowed while the workspace is open, and also when
 * the plan has ended, so an owner can pay to reopen. Staff and the super admin can't pay.
 */
async function getPayingOwner() {
  const user = await getAuthenticatedUser()
  if (!user || user.role !== 'admin' || !user.restaurantId) return null
  if (!user.workspaceReady && user.subscription !== 'ended') return null
  return { id: user.id, restaurantId: user.restaurantId }
}

/** A cheaper plan (or yearly -> monthly): booked for free, starting when the current period ends. */
export type PlanBooking = { planName: string; startsOn: string; currentEnds: string }

/**
 * Creates a 10-minute KHQR for a plan. Price, kind and dates come from the database quote.
 * A cheaper plan isn't paid now: it returns { booking } so the owner can confirm booking it.
 */
export async function startPlanPayment(planId: string): Promise<{ error: string } | { payment: StartedPayment } | { done: PaymentState } | { booking: PlanBooking }> {
  const t = await getT()
  const owner = await getPayingOwner()
  if (!owner) return { error: t('Only the shop owner can pay for the plan.', 'មានតែម្ចាស់ហាងទេ ដែលអាចបង់ថ្លៃគម្រោងបាន។') }
  if (typeof planId !== 'string' || !uuid.test(planId)) return { error: t('Choose a plan.', 'សូមជ្រើសរើសគម្រោង។') }
  const config = getBakongConfig()
  if (!config) return { error: t('Online payment isn’t available right now. Please contact us.', 'ការបង់ប្រាក់អនឡាញមិនទាន់អាចប្រើបានទេ។ សូមទាក់ទងយើង។') }
  const db = createAdminClient()

  // Before replacing an open QR, make sure it wasn't just paid.
  const { data: open } = await db.from('platform_payments').select(PAYMENT_COLUMNS)
    .eq('restaurant_id', owner.restaurantId).eq('status', 'pending').limit(1).maybeSingle()
  if (open) {
    const state = await syncPayment(open as PaymentRow)
    if (state === 'paid' || state === 'review') { revalidatePath('/', 'layout'); return { done: state } }
  }

  const { data: quoteRows, error: quoteError } = await db.rpc('platform_quote_plan_payment', { p_restaurant_id: owner.restaurantId, p_plan_id: planId })
  const quote = Array.isArray(quoteRows) ? quoteRows[0] : null
  if (quoteError || !quote) return { error: t(paymentErrorText(quoteError?.message ?? '')) }
  const { data: plan } = await db.from('platform_plans').select('name').eq('id', planId).maybeSingle()
  if (quote.kind === 'downgrade') {
    return { booking: { planName: String(plan?.name ?? ''), startsOn: String(quote.starts_on), currentEnds: String(quote.period_end_before) } }
  }

  // Rate limit per restaurant, counted from the table itself (shared by every server).
  const { count, error: countError } = await db.from('platform_payments').select('id', { count: 'exact', head: true })
    .eq('restaurant_id', owner.restaurantId).gte('created_at', new Date(Date.now() - 10 * MINUTE).toISOString())
  if (countError) return { error: t('Could not start the payment. Please try again.', 'មិនអាចចាប់ផ្តើមការទូទាត់បានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if ((count ?? 0) >= 6) return { error: t('Too many QR codes in a short time. Please wait a few minutes.', 'បង្កើត QR ច្រើនពេកក្នុងរយៈពេលខ្លី។ សូមរង់ចាំពីរបីនាទី។') }

  const amountCents = toCents(quote.amount)
  if (!Number.isFinite(amountCents) || amountCents <= 0) return { error: t(paymentErrorText('')) }
  const amount = (amountCents / 100).toFixed(2)

  const billNumber = billNumberFrom(randomBytes(8).toString('hex'))
  const expiresAt = Date.now() + QR_TTL_MS
  let qr: { qr: string; md5: string }
  try {
    qr = createPlanQr(config, { amount, billNumber, expiresAt })
  } catch (error) {
    console.error('KHQR build failed:', error instanceof Error ? error.message : 'unknown error')
    return { error: t('Could not create the QR code. Please contact us.', 'មិនអាចបង្កើតកូដ QR បានទេ។ សូមទាក់ទងយើង។') }
  }

  const { data: paymentId, error: openError } = await db.rpc('platform_open_plan_payment', {
    p_restaurant_id: owner.restaurantId, p_plan_id: planId, p_actor: owner.id, p_amount: amount,
    p_qr: qr.qr, p_md5: qr.md5, p_bill_number: billNumber, p_to_account: config.accountId,
    p_expires_at: new Date(expiresAt).toISOString(),
  })
  if (openError || typeof paymentId !== 'string') {
    if (openError) console.error('Plan payment not opened:', openError.message)
    return { error: t(paymentErrorText(openError?.message ?? '')) }
  }

  const qrImage = await QRCode.toDataURL(qr.qr, { errorCorrectionLevel: 'M', margin: 1, width: 360 })
  return { payment: {
    paymentId, qrImage, amount, currency: 'USD', billNumber,
    listPrice: (toCents(quote.list_price) / 100).toFixed(2),
    credit: (toCents(quote.credit) / 100).toFixed(2),
    planName: String(plan?.name ?? ''),
    merchantName: config.merchantName,
    summary: t(kindText(quote.kind as PaymentKind, String(quote.starts_on), String(quote.ends_on))),
    expiresAt: new Date(expiresAt).toISOString(),
  } }
}

/**
 * Books a cheaper plan for when the current period ends (like most subscription services):
 * nothing is paid now. The database re-checks that it really is a cheaper plan and that the
 * caller is this shop's owner.
 */
export async function bookPlanChange(planId: string): Promise<{ error: string } | { startsOn: string }> {
  const t = await getT()
  const owner = await getPayingOwner()
  if (!owner) return { error: t('Only the shop owner can change the plan.', 'មានតែម្ចាស់ហាងទេ ដែលអាចប្តូរគម្រោងបាន។') }
  if (typeof planId !== 'string' || !uuid.test(planId)) return { error: t('Choose a plan.', 'សូមជ្រើសរើសគម្រោង។') }
  const { data, error } = await createAdminClient().rpc('platform_book_plan_change', { p_restaurant_id: owner.restaurantId, p_plan_id: planId, p_actor: owner.id })
  if (error || !data) {
    if (error) console.error('Plan change not booked:', error.message)
    return { error: t(paymentErrorText(error?.message ?? '')) }
  }
  revalidatePath('/', 'layout')
  return { startsOn: String(data).slice(0, 10) }
}

/** Owner keeps the current plan: removes a booked change that hasn't started or been paid for. */
export async function keepCurrentPlan(): Promise<{ error?: string; success?: string }> {
  const t = await getT()
  const owner = await getPayingOwner()
  if (!owner) return { error: t('Only the shop owner can change the plan.', 'មានតែម្ចាស់ហាងទេ ដែលអាចប្តូរគម្រោងបាន។') }
  const { error } = await createAdminClient().rpc('platform_unbook_plan_change', { p_restaurant_id: owner.restaurantId, p_actor: owner.id })
  if (error) {
    if (!/ALREADY_PAID|NO_SCHEDULE/.test(error.message)) console.error('Booked plan change not removed:', error.message)
    return { error: t(paymentErrorText(error.message)) }
  }
  revalidatePath('/', 'layout')
  return { success: t('Done. You stay on your current plan.', 'រួចរាល់។ អ្នកនៅប្រើគម្រោងបច្ចុប្បន្ន។') }
}

/** Polled by the QR screen. Checks Bakong (throttled) and reports where the payment stands. */
export async function checkPlanPayment(paymentId: string): Promise<{ state: PaymentState } | { error: string }> {
  const t = await getT()
  const owner = await getPayingOwner()
  if (!owner) return { error: t('Please sign in again.', 'សូមចូលម្តងទៀត។') }
  if (typeof paymentId !== 'string' || !uuid.test(paymentId)) return { error: t('Invalid payment.', 'ការទូទាត់មិនត្រឹមត្រូវ។') }
  const { data, error } = await createAdminClient().from('platform_payments').select(PAYMENT_COLUMNS)
    .eq('id', paymentId).eq('restaurant_id', owner.restaurantId).maybeSingle()
  if (error || !data) return { error: t('Payment not found.', 'រកមិនឃើញការទូទាត់។') }
  const state = await syncPayment(data as PaymentRow)
  if (state === 'paid' || state === 'review') revalidatePath('/', 'layout')
  return { state }
}
