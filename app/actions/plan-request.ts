'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTenantActor } from '@/lib/tenant'
import { getRestaurantPlan } from '@/lib/subscription'
import { getPlanLocks } from '@/lib/plan-lock'
import { getT } from '@/lib/i18n-server'
import { HELP_PREFIX, HELP_TOPICS, PLAN_REQUEST_PREFIX, type HelpTopic } from '@/lib/support-contact'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX_NOTE = 500
const MINUTE = 60_000

/**
 * The owner asks the platform to move their restaurant to another plan. It becomes a ticket on
 * the super admin Support page. Everything that matters comes from the server, not the form:
 * the restaurant from the signed-in owner, the plan from published plans, usage from the database.
 */
export async function requestPlanChange(planId: string, note: string): Promise<{ error?: string; success?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only the shop owner can request a plan change.', 'មានតែម្ចាស់ហាងទេ ដែលអាចស្នើប្តូរគម្រោងបាន។') }
  if (typeof planId !== 'string' || !uuid.test(planId)) return { error: t('Choose a plan.', 'សូមជ្រើសរើសគម្រោង។') }
  // Plain text only: drop control characters, collapse long blank runs, cap the length.
  const cleanNote = String(note ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (cleanNote.length > MAX_NOTE) return { error: t(`Keep the note under ${MAX_NOTE} characters.`, `សូមសរសេរកំណត់ចំណាំមិនលើសពី ${MAX_NOTE} តួអក្សរ។`) }

  const db = createAdminClient()
  const [{ data: plan, error: planError }, current, locks, { data: owner }, { data: restaurant }] = await Promise.all([
    db.from('platform_plans').select('id, name, offering_type, status, billing_interval, table_limit, staff_limit').eq('id', planId).maybeSingle(),
    getRestaurantPlan(actor.restaurantId),
    getPlanLocks(actor.restaurantId).catch(() => null),
    db.from('admin_users').select('email, name').eq('id', actor.id).maybeSingle(),
    db.from('platform_restaurants').select('name').eq('id', actor.restaurantId).maybeSingle(),
  ])
  if (planError || !plan || plan.offering_type !== 'system' || plan.status !== 'active' || !['monthly', 'yearly'].includes(String(plan.billing_interval))) {
    return { error: t('This plan isn’t available. Refresh and try again.', 'គម្រោងនេះមិនអាចប្រើបានទេ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។') }
  }
  if (current.plan?.planId === plan.id) return { error: t('You’re already on this plan.', 'អ្នកកំពុងប្រើគម្រោងនេះរួចហើយ។') }

  const subject = `${PLAN_REQUEST_PREFIX}${String(plan.name).slice(0, 120)}`
  // One open request per plan: sending again just confirms it's on its way.
  const { data: open, error: openError } = await db.from('platform_support_tickets').select('id')
    .eq('restaurant_id', actor.restaurantId).eq('subject', subject).neq('status', 'resolved').limit(1).maybeSingle()
  if (openError) return { error: t('Could not send. Please try again.', 'មិនអាចផ្ញើបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (open) return { success: t('Already sent. We’ll contact you soon.', 'បានផ្ញើរួចហើយ។ យើងនឹងទាក់ទងអ្នកឆាប់ៗ។') }

  // Rate limit per restaurant, counted from the tickets themselves (shared by every server).
  const since = (ms: number) => new Date(Date.now() - ms).toISOString()
  const [recent, today] = await Promise.all([
    db.from('platform_support_tickets').select('id', { count: 'exact', head: true }).eq('restaurant_id', actor.restaurantId).like('subject', `${PLAN_REQUEST_PREFIX}%`).gte('created_at', since(10 * MINUTE)),
    db.from('platform_support_tickets').select('id', { count: 'exact', head: true }).eq('restaurant_id', actor.restaurantId).like('subject', `${PLAN_REQUEST_PREFIX}%`).gte('created_at', since(24 * 60 * MINUTE)),
  ])
  if (recent.error || today.error) return { error: t('Could not send. Please try again.', 'មិនអាចផ្ញើបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if ((recent.count ?? 0) >= 1 || (today.count ?? 0) >= 5) return { error: t('You just sent a request. Please wait a few minutes.', 'អ្នកទើបតែផ្ញើសំណើ។ សូមរង់ចាំពីរបីនាទី។') }

  const usage = locks ? `Tables ${locks.activeTables}/${locks.tableLimit} · Staff ${locks.activeStaff}/${locks.staffLimit}` : 'Usage unavailable'
  const notes = [
    `Restaurant: ${restaurant?.name ?? actor.restaurantId}`,
    `Current plan: ${current.plan?.planName ?? 'none'}${current.plan ? ` (ends ${current.plan.periodEnd.slice(0, 10)})` : ''}`,
    `Requested plan: ${plan.name} · ${plan.table_limit} tables · ${plan.staff_limit} staff`,
    `Usage: ${usage}`,
    `Owner: ${owner?.name ?? ''} <${owner?.email ?? ''}>`,
    cleanNote ? `\nNote from owner:\n${cleanNote}` : '',
  ].filter(Boolean).join('\n')
  // A shop that is full or out of time waits on this, so mark it high.
  const priority = current.plan && current.plan.daysLeft <= 3 ? 'urgent' : locks && (locks.activeTables >= locks.tableLimit || locks.activeStaff >= locks.staffLimit) ? 'high' : 'normal'

  const { data: ticket, error } = await db.from('platform_support_tickets')
    .insert({ restaurant_id: actor.restaurantId, subject, priority, status: 'open', notes }).select('id').maybeSingle()
  if (error || !ticket) {
    console.error('Plan request failed:', error)
    return { error: t('Could not send. Please try again.', 'មិនអាចផ្ញើបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  const { error: auditError } = await db.from('platform_audit_logs').insert({
    actor_id: actor.id, actor_email: owner?.email ?? null, entity: 'support', record_id: ticket.id, action: 'created',
    reason: 'Plan request from owner', before_data: null, after_data: { restaurant_id: actor.restaurantId, subject, priority, status: 'open' },
  })
  if (auditError) console.error('Plan request audit entry not saved:', auditError.message)
  revalidatePath('/', 'layout')
  return { success: t('Request sent. We’ll contact you soon.', 'បានផ្ញើសំណើ។ យើងនឹងទាក់ទងអ្នកឆាប់ៗ។') }
}

const TOPIC_NAMES: Record<HelpTopic, string> = { question: 'Question', problem: 'Problem', billing: 'Billing', other: 'Other' }

/**
 * General message from the owner (question, problem, billing) to the super admin Support page.
 * Same rules as plan requests: owner only, restaurant from the session, plain text, rate limited.
 */
export async function sendSupportMessage(topic: string, message: string, urgent: boolean): Promise<{ error?: string; success?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only the shop owner can send messages here.', 'មានតែម្ចាស់ហាងទេ ដែលអាចផ្ញើសារនៅទីនេះបាន។') }
  if (!(HELP_TOPICS as readonly string[]).includes(topic)) return { error: t('Choose a topic.', 'សូមជ្រើសរើសប្រធានបទ។') }
  const text = String(message ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length < 10) return { error: t('Please write a little more (at least 10 characters).', 'សូមសរសេរបន្ថែមបន្តិច (យ៉ាងហោចណាស់ ១០ តួអក្សរ)។') }
  if (text.length > 1000) return { error: t('Keep the message under 1000 characters.', 'សូមសរសេរសារមិនលើសពី ១០០០ តួអក្សរ។') }

  const db = createAdminClient()
  const since = (ms: number) => new Date(Date.now() - ms).toISOString()
  const [recent, today] = await Promise.all([
    db.from('platform_support_tickets').select('id', { count: 'exact', head: true }).eq('restaurant_id', actor.restaurantId).like('subject', `${HELP_PREFIX}%`).gte('created_at', since(10 * MINUTE)),
    db.from('platform_support_tickets').select('id', { count: 'exact', head: true }).eq('restaurant_id', actor.restaurantId).like('subject', `${HELP_PREFIX}%`).gte('created_at', since(24 * 60 * MINUTE)),
  ])
  if (recent.error || today.error) return { error: t('Could not send. Please try again.', 'មិនអាចផ្ញើបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if ((recent.count ?? 0) >= 3 || (today.count ?? 0) >= 10) return { error: t('You’ve sent several messages. Please wait a little, or call us if it’s urgent.', 'អ្នកបានផ្ញើសារច្រើនហើយ។ សូមរង់ចាំបន្តិច ឬហៅមកយើងប្រសិនបើបន្ទាន់។') }

  const [{ data: owner }, { data: restaurant }] = await Promise.all([
    db.from('admin_users').select('email, name').eq('id', actor.id).maybeSingle(),
    db.from('platform_restaurants').select('name').eq('id', actor.restaurantId).maybeSingle(),
  ])
  const firstLine = text.split('\n')[0].slice(0, 80)
  const subject = `${HELP_PREFIX}${TOPIC_NAMES[topic as HelpTopic]}: ${firstLine}`
  const notes = [`Restaurant: ${restaurant?.name ?? actor.restaurantId}`, `Owner: ${owner?.name ?? ''} <${owner?.email ?? ''}>`, '', text].join('\n')
  const { data: ticket, error } = await db.from('platform_support_tickets')
    .insert({ restaurant_id: actor.restaurantId, subject, priority: urgent ? 'urgent' : 'normal', status: 'open', notes }).select('id').maybeSingle()
  if (error || !ticket) {
    console.error('Support message failed:', error)
    return { error: t('Could not send. Please try again.', 'មិនអាចផ្ញើបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  const { error: auditError } = await db.from('platform_audit_logs').insert({
    actor_id: actor.id, actor_email: owner?.email ?? null, entity: 'support', record_id: ticket.id, action: 'created',
    reason: 'Message from owner', before_data: null, after_data: { restaurant_id: actor.restaurantId, subject, priority: urgent ? 'urgent' : 'normal', status: 'open' },
  })
  if (auditError) console.error('Support message audit entry not saved:', auditError.message)
  revalidatePath('/help')
  return { success: t('Message sent. We’ll reply soon.', 'បានផ្ញើសារ។ យើងនឹងឆ្លើយតបឆាប់ៗ។') }
}
