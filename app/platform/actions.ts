'use server'

import bcrypt from 'bcryptjs'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { requirePlatformOwner, isPlatformSection, platformSections, platformToday, usableSubscriptionStatuses, type Field } from '@/lib/platform'
import type { FormState } from '@/lib/platform-schema'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function activateWorkspace(id: string): Promise<FormState> {
  await requirePlatformOwner()
  if (!uuid.test(id)) return { error: 'Invalid restaurant.' }
  const db = createAdminClient()
  const { data: restaurant, error } = await db.from('platform_restaurants')
    .select('id, status, operations_enabled').eq('id', id).maybeSingle()
  if (error || !restaurant) return { error: 'Restaurant not found or could not be loaded.' }
  if (restaurant.status !== 'active') return { error: 'Approve the restaurant by setting its status to Active first.' }
  if (restaurant.operations_enabled) return { success: 'Workspace is already active.' }
  const { data: admin, error: adminError } = await db.from('admin_users')
    .select('id').eq('restaurant_id', id).eq('role', 'admin').eq('active', true).limit(1).maybeSingle()
  if (adminError) return { error: 'Could not verify the restaurant admin. Please try again.' }
  if (!admin) return { error: 'Create or enable an admin account linked to this restaurant first.' }
  const { data: subscription, error: subscriptionError } = await db.from('platform_subscriptions')
    .select('id').eq('restaurant_id', id).in('status', usableSubscriptionStatuses).gte('period_end', platformToday()).limit(1).maybeSingle()
  if (subscriptionError) return { error: 'Could not verify the restaurant subscription. Please try again.' }
  if (!subscription) return { error: 'Add a trial or active subscription for this restaurant first, with a period end that has not passed.' }
  // Fail closed if the operational tables have not been migrated for tenants.
  const checks = await Promise.all(['menu_items', 'tables', 'orders'].map(table =>
    db.from(table).select('id').eq('restaurant_id', id).limit(1)
  ))
  if (checks.some(check => check.error)) return { error: 'Restaurant data setup is incomplete. Check the tenant database migration before activation.' }
  const { data: updated, error: updateError } = await db.from('platform_restaurants')
    .update({ operations_enabled: true }).eq('id', id).eq('status', 'active').select('id').maybeSingle()
  if (updateError || !updated) return { error: 'Could not activate the workspace. Check its status and try again.' }
  revalidatePath('/platform', 'layout')
  revalidatePath('/workspace-setup')
  return { success: 'Workspace activated. The restaurant admin can now open it.' }
}

export async function savePlatformRecord(section: string, id: string | null, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  if (!isPlatformSection(section) || (id !== null && !uuid.test(id))) return { error: 'Invalid record.' }
  const config = platformSections[section]
  const data: Record<string, string | number> = {}
  for (const field of config.fields as Field[]) {
    const raw = form.get(field.name)
    if (typeof raw !== 'string') return { error: `Enter ${field.label.toLowerCase()}.` }
    const value = raw.trim()
    if ((field.required && !value) || value.length > (field.type === 'textarea' ? 4000 : 200)) return { error: `Check ${field.label.toLowerCase()}.` }
    if (field.options && !field.options.includes(value)) return { error: `Choose a valid ${field.label.toLowerCase()}.` }
    if (field.source && !uuid.test(value)) return { error: `Choose a valid ${field.label.toLowerCase()}.` }
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { error: 'Enter a valid email address.' }
    if (field.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) return { error: 'Enter a valid date.' }
    if (field.type === 'number') {
      const number = Number(value)
      const money = field.name === 'monthly_price' || field.name === 'price'
      if (!value || !Number.isFinite(number) || number < (field.min ?? 0) || number > (field.max ?? 1000000) || (!money && !Number.isInteger(number)) || (money && Math.abs(number * 100 - Math.round(number * 100)) > 0.000001)) return { error: `Check ${field.label.toLowerCase()}.` }
      data[field.name] = number
    } else data[field.name] = value
  }
  if (section === 'plans' && data.offering_type === 'system' && data.billing_interval !== 'monthly') return { error: 'System plans are paid monthly. Choose Monthly as the payment frequency.' }
  const db = createAdminClient()
  if (section === 'subscriptions') {
    const { data: plan, error: planError } = await db.from('platform_plans').select('offering_type, billing_interval').eq('id', data.plan_id).maybeSingle()
    if (planError || !plan) return { error: 'Could not verify the plan. Apply the plan pricing database update and try again.' }
    if (plan.offering_type !== 'system' || plan.billing_interval === 'one_time') return { error: 'This subscription form is for monthly system plans. Invoice optional add-on services separately.' }
  }
  const { error } = section === 'plans'
    ? await db.rpc('platform_save_priced_plan', { p_id: id, p_data: data, p_actor: actor.id })
    : await db.rpc('platform_write', { p_entity: section, p_id: id, p_data: data, p_actor: actor.id })
  if (error && section === 'plans') return { error: 'Could not save the offer. Apply database/PLAN-PRICING-SETUP.sql in Supabase. If this plan is already assigned, create a new offer to change its payment frequency or type.' }
  if (error) return { error: 'Could not save. Check database setup, linked records, and duplicate subscriptions.' }
  revalidatePath('/platform', 'layout')
  return { success: 'Changes saved.' }
}

export async function deletePlan(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: 'Invalid plan.' }
  if (!reason || reason.length > 200) return { error: 'Enter a reason for deleting this plan (up to 200 characters).' }
  const { error } = await createAdminClient().rpc('platform_delete_plan', { p_id: id, p_actor: actor.id, p_reason: reason })
  if (error) {
    const message = error.message ?? ''
    if (message.includes('PLAN_IN_USE')) return { error: 'This plan has subscription records, so it can’t be deleted without losing billing history. Set Publication to archived to hide it instead.' }
    if (message.includes('PLAN_NOT_FOUND')) return { error: 'Plan not found. It may already have been deleted.' }
    if (error.code === 'PGRST202' || error.code === '42883') return { error: 'Plan deletion is not set up yet. Apply database/PLAN-DELETE-SETUP.sql in Supabase.' }
    return { error: 'Could not delete the plan. Check the database setup and try again.' }
  }
  revalidatePath('/platform', 'layout')
  return { success: 'Plan deleted.' }
}

export async function createClientAdmin(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const name = String(form.get('name') ?? '').trim()
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  const restaurantId = String(form.get('restaurant_id') ?? '')
  if (!name || name.length > 200 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 || !uuid.test(restaurantId)) return { error: 'Enter a name, valid email, restaurant, and password of 8–72 bytes.' }
  const password_hash = await bcrypt.hash(password, 10)
  const { error } = await createAdminClient().rpc('platform_write', { p_entity: 'accounts', p_id: null, p_actor: actor.id, p_data: { name, email, password_hash, role: 'admin', restaurant_id: restaurantId, active: true } })
  if (error) return { error: 'Could not create client admin. Check database setup, restaurant, and whether the email is already in use.' }
  revalidatePath('/platform', 'layout')
  return { success: 'Client admin created. Share their credentials securely.' }
}

export async function setClientAdminAccess(id: string, active: boolean, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id) || !reason || reason.length > 200) return { error: 'Enter an access-change reason (up to 200 characters).' }
  const { error } = await createAdminClient().rpc('platform_write', { p_entity: 'accounts', p_id: id, p_actor: actor.id, p_data: { active }, p_reason: reason })
  if (error) return { error: 'Could not change account access.' }
  revalidatePath('/platform', 'layout')
  return { success: 'Account access updated.' }
}
