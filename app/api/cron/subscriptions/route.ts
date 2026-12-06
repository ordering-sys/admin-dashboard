import { timingSafeEqual } from 'node:crypto'
import { runSubscriptionUpkeep, sendPlanReminders } from '@/lib/subscription-upkeep'

export const dynamic = 'force-dynamic'

/** Only callers that know CRON_SECRET (Vercel Cron sends it as a Bearer token). */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret || secret.length < 16) return false
  const given = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from(`Bearer ${secret}`)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** Optional: daily upkeep and reminders for an outside scheduler (needs CRON_SECRET). Not needed normally: the admin runs them once a day by itself. */
export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const upkeep = await runSubscriptionUpkeep(null)
  const reminders = await sendPlanReminders()
  if (!upkeep || !reminders) return Response.json({ error: 'Not set up: run database/SUBSCRIPTION-UPKEEP-SETUP.sql', upkeep, reminders }, { status: 503 })
  return Response.json({ upkeep, reminders })
}
