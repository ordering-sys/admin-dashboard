import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { escapeTelegramHtml, sendPlatformAlert, sendRestaurantTelegram } from '@/lib/telegram'

export type UpkeepResult = { plansSwitched: number; markedPastDue: number }
export type ReminderResult = { sent: number; noTelegram: number; failed: number; skipped: number }

/** True when SUBSCRIPTION-UPKEEP-SETUP.sql hasn't been run yet. */
const missing = (error: { code?: string }) => error.code === 'PGRST202' || error.code === '42883'

/**
 * Starts booked plans whose date has come and marks subscriptions past their grace period as
 * past_due (database/SUBSCRIPTION-UPKEEP-SETUP.sql). Returns null when the SQL isn't set up yet.
 */
export async function runSubscriptionUpkeep(actorId: string | null): Promise<UpkeepResult | null> {
  const { data, error } = await createAdminClient().rpc('platform_subscription_upkeep', { p_actor: actorId })
  if (error) {
    if (!missing(error)) console.error('Subscription upkeep failed:', error.message)
    return null
  }
  const row = data as { plans_switched?: number; marked_past_due?: number } | null
  return { plansSwitched: Number(row?.plans_switched) || 0, markedPastDue: Number(row?.marked_past_due) || 0 }
}

type Due = { subscription_id: string; restaurant_id: string; restaurant_name: string; plan_name: string; period_end: string; days_left: number; stage: '7d' | '3d' | '1d' | 'ended' }

/** Day/month/year, the same in both languages. */
function dmy(date: string) {
  const [y, m, d] = date.split('-')
  return `${d}/${m}/${y}`
}

function reminderText(row: Due): string {
  const plan = escapeTelegramHtml(row.plan_name)
  const end = dmy(row.period_end)
  const where = 'Admin → My plan · ផ្ទាំងគ្រប់គ្រង → គម្រោងរបស់ខ្ញុំ'
  if (row.stage === 'ended') {
    const lockDay = Math.max(0, 3 + row.days_left)
    return [
      `<b>Your ${plan} plan ended on ${end}.</b> The shop keeps working for ${lockDay} more day${lockDay === 1 ? '' : 's'}; renew to avoid a pause.`,
      `<b>គម្រោង ${plan} របស់អ្នកបានផុតកំណត់នៅ ${end}។</b> ហាងនៅដំណើរការបាន ${lockDay} ថ្ងៃទៀត។ សូមបន្តដើម្បីកុំឱ្យផ្អាក។`,
      where,
    ].join('\n\n')
  }
  const days = Math.max(0, row.days_left)
  const en = days === 0 ? 'ends today' : `ends in ${days} day${days === 1 ? '' : 's'}`
  const km = days === 0 ? 'ផុតកំណត់ថ្ងៃនេះ' : `នឹងផុតកំណត់ក្នុងរយៈពេល ${days} ថ្ងៃ`
  return [
    `<b>Your ${plan} plan ${en} (${end}).</b> Renew any time before then.`,
    `<b>គម្រោង ${plan} របស់អ្នក${km} (${end})។</b> អាចបន្តបានគ្រប់ពេលមុនថ្ងៃនោះ។`,
    where,
  ].join('\n\n')
}

/**
 * Sends today's plan reminders to each shop's Telegram chat (7, 3 and 1 days before the end,
 * and once after it), each at most once per billing period, then a short summary to the
 * platform owner's alert chat. Shops without Telegram just see the banner in their admin.
 */
export async function sendPlanReminders(): Promise<ReminderResult | null> {
  const db = createAdminClient()
  const { data, error } = await db.rpc('platform_due_reminders')
  if (error) {
    if (!missing(error)) console.error('Plan reminders failed:', error.message)
    return null
  }
  let sent = 0, noTelegram = 0, failed = 0, skipped = 0
  const lines: string[] = []
  for (const row of (data ?? []) as Due[]) {
    // Claim first, so two runs at once never send the same reminder twice.
    const claim = await db.rpc('platform_claim_reminder', { p_subscription_id: row.subscription_id, p_period_end: row.period_end, p_stage: row.stage })
    if (claim.error || claim.data !== true) { skipped++; continue }
    const result = await sendRestaurantTelegram(row.restaurant_id, reminderText(row), 'plan_reminder')
    if (result === 'failed') {
      // Give the claim back so the next daily run tries again.
      await db.rpc('platform_release_reminder', { p_subscription_id: row.subscription_id, p_period_end: row.period_end, p_stage: row.stage })
      failed++
      lines.push(`• ${escapeTelegramHtml(row.restaurant_name)}: NOT delivered (Telegram error), will retry tomorrow`)
      continue
    }
    // No Telegram connected: the owner still sees the plan banner in the admin, so no retry.
    if (result === 'no_chat') { noTelegram++; continue }
    sent++
    lines.push(`• ${escapeTelegramHtml(row.restaurant_name)}: ${row.stage === 'ended' ? `ended ${dmy(row.period_end)}` : `${Math.max(0, row.days_left)}d left`}`)
  }
  if (lines.length) await sendPlatformAlert(`<b>Plan reminders: ${sent} sent${failed ? `, ${failed} failed` : ''}${noTelegram ? `, ${noTelegram} shop(s) without Telegram` : ''}</b>\n${lines.join('\n')}`)
  return { sent, noTelegram, failed, skipped }
}

/** Cambodia date of the last day this server already handled, so most page loads skip the database. */
let handledDay = ''

/**
 * Runs the daily upkeep and reminders once per Cambodia day, started by whoever opens the admin
 * first that day. Call it inside after(), so it never slows a page down. Never throws.
 */
export async function runDailyJobsOnce(): Promise<void> {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  if (handledDay === today) return
  try {
    const { data, error } = await createAdminClient().rpc('platform_claim_daily_job', { p_job: 'subscriptions' })
    if (error) {
      if (missing(error)) handledDay = today // SQL not run yet: don't ask again until tomorrow
      else console.error('Daily job claim failed:', error.message)
      return
    }
    handledDay = today
    if (data !== true) return // another server already ran it today
    await runSubscriptionUpkeep(null)
    await sendPlanReminders()
  } catch (error) {
    console.error('Daily subscription job failed:', error instanceof Error ? error.message : error)
  }
}
