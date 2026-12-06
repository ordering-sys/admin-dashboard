'use server'

import { revalidatePath } from 'next/cache'
import { requirePlatformOwner } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
type Result = { error?: string; success?: string }

const cleanReason = (value: unknown) => String(value ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * Super admin closes a KHQR payment that needs a person: 'apply' adds the paid period to the
 * shop's subscription; 'dismiss' records how it was handled (refund, applied by hand…).
 * The database re-checks the role and that the payment is still open, and writes the audit log.
 */
export async function resolvePlanPayment(paymentId: string, action: 'apply' | 'dismiss', reason: string): Promise<Result> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const text = cleanReason(reason)
  if (!uuid.test(String(paymentId)) || (action !== 'apply' && action !== 'dismiss')) return { error: t('Invalid request.', 'សំណើមិនត្រឹមត្រូវ។') }
  if (text.length < 3 || text.length > 300) return { error: t('Write a short reason (3–300 characters).', 'សូមសរសេរមូលហេតុខ្លី (៣–៣០០ តួអក្សរ)។') }
  const { error } = await createAdminClient().rpc('platform_resolve_plan_payment', { p_payment_id: paymentId, p_actor: actor.id, p_action: action, p_reason: text })
  if (error) {
    if (error.message.includes('PAYMENT_NOT_OPEN')) return { error: t('This payment was already handled. Refresh the page.', 'ការបង់ប្រាក់នេះត្រូវបានដោះស្រាយរួចហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។') }
    if (error.message.includes('NO_SUBSCRIPTION')) return { error: t('This shop has no subscription to extend. Add one in Subscriptions & billing first.', 'ហាងនេះគ្មានការជាវដើម្បីបន្តទេ។ សូមបន្ថែមនៅ ការជាវ និងវិក្កយបត្រ ជាមុនសិន។') }
    console.error('Resolve payment failed:', error.message)
    return { error: t('Could not save. Please try again.', 'មិនអាចរក្សាទុកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  revalidatePath('/platform', 'layout')
  return { success: action === 'apply' ? t('Applied to the subscription.', 'បានអនុវត្តទៅការជាវ។') : t('Marked as resolved.', 'បានកត់ថាដោះស្រាយរួច។') }
}

/** Super admin cancels a booked downgrade; the shop keeps its current plan. Audited. */
export async function cancelPlanSchedule(subscriptionId: string, reason: string): Promise<Result> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const text = cleanReason(reason)
  if (!uuid.test(String(subscriptionId))) return { error: t('Invalid request.', 'សំណើមិនត្រឹមត្រូវ។') }
  if (text.length < 3 || text.length > 300) return { error: t('Write a short reason (3–300 characters).', 'សូមសរសេរមូលហេតុខ្លី (៣–៣០០ តួអក្សរ)។') }
  const { error } = await createAdminClient().rpc('platform_cancel_plan_schedule', { p_subscription_id: subscriptionId, p_actor: actor.id, p_reason: text })
  if (error) {
    if (error.message.includes('NO_SCHEDULE')) return { error: t('There is no booked change any more. Refresh the page.', 'លែងមានការប្តូរដែលបានកក់ទៀតហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។') }
    if (error.message.includes('ALREADY_PAID')) return { error: t('The owner already paid for the booked plan, so cancelling would give them the bigger plan for the cheaper price. Refund that payment or settle the difference first, then change the subscription by hand.', 'ម្ចាស់ហាងបានបង់សម្រាប់គម្រោងដែលបានកក់រួចហើយ ដូច្នេះការបោះបង់នឹងផ្តល់គម្រោងធំក្នុងតម្លៃថោក។ សូមប្រគល់ប្រាក់នោះវិញ ឬទូទាត់ភាពខុសគ្នាជាមុន រួចកែការជាវដោយដៃ។') }
    console.error('Cancel booked plan change failed:', error.message)
    return { error: t('Could not save. Please try again.', 'មិនអាចរក្សាទុកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  revalidatePath('/platform', 'layout')
  return { success: t('Booked change cancelled.', 'បានបោះបង់ការប្តូរដែលបានកក់។') }
}
