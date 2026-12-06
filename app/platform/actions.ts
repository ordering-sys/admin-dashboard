'use server'

import bcrypt from 'bcryptjs'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { checkLogin, loginClientIp, recordLoginFailure } from '@/lib/login-limit'
import { writeAudit } from '@/lib/platform-audit'
import { createAdminClient } from '@/lib/supabase/admin'
import { requirePlatformOwner, requirePlatformStaff, isPlatformSection, platformSections, platformToday, usableSubscriptionStatuses, type Field } from '@/lib/platform'
import type { FormState } from '@/lib/platform-schema'
import { getT } from '@/lib/i18n-server'
import { isPerk } from '@/lib/perks'
import { SUBSCRIPTION_GRACE_DAYS } from '@/lib/subscription'
import { normalizePhone, normalizeTelegram } from '@/lib/support-contact'
import { isFeatureStatus } from '@/lib/feature-status-shared'
import { adminMainDomain, adminSubdomainRoot } from '@/lib/admin-domains'
import { addVercelDomain, removeVercelDomain } from '@/lib/vercel-domains'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const PLAN_STYLE_DEFAULTS: Record<string, string> = { card_style: 'standard', accent: '#d98a2b', perks: '' }

export async function activateWorkspace(id: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  const db = createAdminClient()
  const { data: restaurant, error } = await db.from('platform_restaurants')
    .select('id, name, status, operations_enabled').eq('id', id).maybeSingle()
  if (error || !restaurant) return { error: t('Restaurant not found or could not be loaded.', 'រកមិនឃើញភោជនីយដ្ឋាន ឬមិនអាចផ្ទុកបានទេ។') }
  if (restaurant.status !== 'active') return { error: t('Approve the restaurant by setting its status to Active first.', 'សូមអនុម័តភោជនីយដ្ឋានដោយកំណត់ស្ថានភាពជា សកម្ម ជាមុនសិន។') }
  if (restaurant.operations_enabled) return { success: t('Workspace is already active.', 'កន្លែងធ្វើការកំពុងដំណើរការរួចហើយ។') }
  const { data: admin, error: adminError } = await db.from('admin_users')
    .select('id').eq('restaurant_id', id).eq('role', 'admin').eq('active', true).limit(1).maybeSingle()
  if (adminError) return { error: t('Could not verify the restaurant admin. Please try again.', 'មិនអាចផ្ទៀងផ្ទាត់អ្នកគ្រប់គ្រងភោជនីយដ្ឋានបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!admin) return { error: t('Create or enable an admin account linked to this restaurant first.', 'សូមបង្កើត ឬបើកគណនីអ្នកគ្រប់គ្រងដែលភ្ជាប់នឹងភោជនីយដ្ឋាននេះជាមុនសិន។') }
  const { data: subscription, error: subscriptionError } = await db.from('platform_subscriptions')
    .select('id').eq('restaurant_id', id).in('status', usableSubscriptionStatuses).gte('period_end', platformToday()).limit(1).maybeSingle()
  if (subscriptionError) return { error: t('Could not verify the restaurant subscription. Please try again.', 'មិនអាចផ្ទៀងផ្ទាត់ការជាវរបស់ភោជនីយដ្ឋានបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!subscription) return { error: t('Add a trial or active subscription for this restaurant first, with a period end that has not passed.', 'សូមបន្ថែមការជាវសាកល្បង ឬសកម្មសម្រាប់ភោជនីយដ្ឋាននេះជាមុនសិន ដែលថ្ងៃបញ្ចប់មិនទាន់កន្លងផុត។') }
  // Fail closed if the operational tables have not been migrated for tenants.
  const checks = await Promise.all(['menu_items', 'tables', 'orders'].map(table =>
    db.from(table).select('id').eq('restaurant_id', id).limit(1)
  ))
  if (checks.some(check => check.error)) return { error: t('Restaurant data setup is incomplete. Check the tenant database migration before activation.', 'ការរៀបចំទិន្នន័យភោជនីយដ្ឋានមិនទាន់ពេញលេញ។ សូមពិនិត្យការផ្លាស់ប្តូរមូលដ្ឋានទិន្នន័យមុនពេលដំណើរការ។') }
  const { data: updated, error: updateError } = await db.from('platform_restaurants')
    .update({ operations_enabled: true }).eq('id', id).eq('status', 'active').select('id').maybeSingle()
  if (!updateError && updated) await writeAudit(db, actor.id, 'clients', id, 'Workspace activated', { id, name: restaurant.name, operations_enabled: false }, { id, name: restaurant.name, operations_enabled: true })
  if (updateError || !updated) return { error: t('Could not activate the workspace. Check its status and try again.', 'មិនអាចដំណើរការកន្លែងធ្វើការបានទេ។ សូមពិនិត្យស្ថានភាព ហើយព្យាយាមម្តងទៀត។') }
  revalidatePath('/platform', 'layout')
  revalidatePath('/workspace-setup')
  return { success: t('Workspace activated. The restaurant admin can now open it.', 'កន្លែងធ្វើការបានដំណើរការ។ អ្នកគ្រប់គ្រងភោជនីយដ្ឋានអាចបើកវាបានហើយ។') }
}

export async function savePlatformRecord(section: string, id: string | null, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!isPlatformSection(section) || (id !== null && !uuid.test(id))) return { error: t('Invalid record.', 'កំណត់ត្រាមិនត្រឹមត្រូវ។') }
  const config = platformSections[section]
  const data: Record<string, string | number> = {}
  for (const field of config.fields as Field[]) {
    const label = { en: field.label.en.toLowerCase(), km: field.label.km }
    // Plan card style is optional in a submission; older forms post without it.
    const raw = form.get(field.name) ?? (section === 'plans' ? PLAN_STYLE_DEFAULTS[field.name] ?? null : null)
    if (typeof raw !== 'string') return { error: t(`Enter ${label.en}.`, `សូមបញ្ចូល${label.km}។`) }
    const value = raw.trim()
    if ((field.required && !value) || value.length > (field.maxLength ?? (field.type === 'textarea' ? 4000 : 200))) return { error: t(`Check ${label.en}.`, `សូមពិនិត្យ${label.km}។`) }
    if (field.options && !field.options.includes(value)) return { error: t(`Choose a valid ${label.en}.`, `សូមជ្រើសរើស${label.km}ត្រឹមត្រូវ។`) }
    if (field.source && !uuid.test(value)) return { error: t(`Choose a valid ${label.en}.`, `សូមជ្រើសរើស${label.km}ត្រឹមត្រូវ។`) }
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { error: t('Enter a valid email address.', 'សូមបញ្ចូលអាសយដ្ឋានអ៊ីមែលត្រឹមត្រូវ។') }
    if (field.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value)) return { error: t('Enter a valid date.', 'សូមបញ្ចូលកាលបរិច្ឆេទត្រឹមត្រូវ។') }
    if (field.type === 'number') {
      const number = Number(value)
      const money = field.name === 'monthly_price' || field.name === 'price'
      if (!value || !Number.isFinite(number) || number < (field.min ?? 0) || number > (field.max ?? 1000000) || (!money && !Number.isInteger(number)) || (money && Math.abs(number * 100 - Math.round(number * 100)) > 0.000001)) return { error: t(`Check ${label.en}.`, `សូមពិនិត្យ${label.km}។`) }
      data[field.name] = number
    } else data[field.name] = value
  }
  if (section === 'plans' && data.offering_type === 'system' && data.billing_interval !== 'monthly' && data.billing_interval !== 'yearly') return { error: t('System plans are paid monthly or yearly. Choose Monthly or Yearly as the payment frequency.', 'គម្រោងប្រព័ន្ធបង់ប្រចាំខែ ឬប្រចាំឆ្នាំ។ សូមជ្រើសរើស ប្រចាំខែ ឬ ប្រចាំឆ្នាំ ជាភាពញឹកញាប់នៃការទូទាត់។') }
  const db = createAdminClient()
  if (section === 'settings' && id === null) {
    // Platform settings are a single record: create it once, then edit it.
    const { data: existing, error: settingsError } = await db.from('platform_settings').select('id').limit(1).maybeSingle()
    if (settingsError) return { error: t('Could not verify settings. Please try again.', 'មិនអាចផ្ទៀងផ្ទាត់ការកំណត់បានទេ។ សូមព្យាយាមម្តងទៀត។') }
    if (existing) return { error: t('Settings already exist. Reload the page and edit them instead.', 'ការកំណត់មានរួចហើយ។ សូមផ្ទុកទំព័រឡើងវិញ ហើយកែវាជំនួសវិញ។') }
  }
  if (section === 'subscriptions') {
    const { data: plan, error: planError } = await db.from('platform_plans').select('offering_type, billing_interval').eq('id', data.plan_id).maybeSingle()
    if (planError || !plan) return { error: t('Could not verify the plan. Apply the plan pricing database update and try again.', 'មិនអាចផ្ទៀងផ្ទាត់គម្រោងបានទេ។ សូមអនុវត្តការធ្វើបច្ចុប្បន្នភាពមូលដ្ឋានទិន្នន័យតម្លៃគម្រោង ហើយព្យាយាមម្តងទៀត។') }
    if (plan.offering_type !== 'system' || plan.billing_interval === 'one_time') return { error: t('This subscription form is for monthly or yearly system plans. Invoice optional add-on services separately.', 'ទម្រង់ការជាវនេះសម្រាប់គម្រោងប្រព័ន្ធប្រចាំខែ ឬប្រចាំឆ្នាំ។ សូមចេញវិក្កយបត្រសេវាបន្ថែមដាច់ដោយឡែក។') }
    const { data: restaurant, error: restaurantError } = await db.from('platform_restaurants').select('id').eq('id', data.restaurant_id).maybeSingle()
    if (restaurantError || !restaurant) return { error: t('Choose a valid restaurant.', 'សូមជ្រើសរើសភោជនីយដ្ឋានត្រឹមត្រូវ។') }
  }
  if (section === 'plans') {
    // Before PLAN-STYLE-SETUP.sql the columns don't exist; save everything else and skip the style.
    const { error: styleColumns } = await db.from('platform_plans').select('card_style, accent').limit(1)
    if (styleColumns) { delete data.card_style; delete data.accent }
    else {
      data.accent = String(data.accent ?? '').toLowerCase()
      if (!/^#[0-9a-f]{6}$/.test(data.accent)) return { error: t('Choose a valid card colour.', 'សូមជ្រើសរើសពណ៌កាតត្រឹមត្រូវ។') }
    }
    // Plan permissions: only known perk names, sorted and de-duplicated.
    const perks = String(data.perks ?? '').split(',').map(perk => perk.trim()).filter(Boolean)
    if (perks.some(perk => !isPerk(perk))) return { error: t('Choose valid plan permissions.', 'សូមជ្រើសរើសសិទ្ធិគម្រោងត្រឹមត្រូវ។') }
    data.perks = [...new Set(perks)].sort().join(',')
    // Before PLAN-PERKS-SETUP.sql the column doesn't exist; save the plan without permissions.
    const { error: perkColumn } = await db.from('platform_plans').select('perks').limit(1)
    if (perkColumn) delete data.perks
  }
  const { error } = section === 'plans'
    ? await db.rpc('platform_save_priced_plan', { p_id: id, p_data: data, p_actor: actor.id })
    : await db.rpc('platform_write', { p_entity: section, p_id: id, p_data: data, p_actor: actor.id })
  // Hex card colours need PLAN-ACCENT-HEX-SETUP.sql; before it the database only accepts colour names.
  if (error && section === 'plans' && /accent|colour/i.test(error.message ?? '')) return { error: t('Could not save the card colour. Apply database/PLAN-ACCENT-HEX-SETUP.sql in Supabase, then try again.', 'មិនអាចរក្សាទុកពណ៌កាតបានទេ។ សូមអនុវត្ត database/PLAN-ACCENT-HEX-SETUP.sql នៅក្នុង Supabase រួចព្យាយាមម្តងទៀត។') }
  if (error && section === 'plans') return { error: t('Could not save the offer. Apply database/PLAN-PRICING-SETUP.sql in Supabase. If this plan is already assigned, create a new offer to change its payment frequency or type.', 'មិនអាចរក្សាទុកការផ្តល់ជូនបានទេ។ សូមអនុវត្ត database/PLAN-PRICING-SETUP.sql នៅក្នុង Supabase។ ប្រសិនបើគម្រោងនេះត្រូវបានប្រើរួច សូមបង្កើតការផ្តល់ជូនថ្មី ដើម្បីប្តូរភាពញឹកញាប់ ឬប្រភេទ។') }
  if (error) return { error: t('Could not save. Check database setup, linked records, and duplicate subscriptions.', 'មិនអាចរក្សាទុកបានទេ។ សូមពិនិត្យការរៀបចំមូលដ្ឋានទិន្នន័យ កំណត់ត្រាដែលភ្ជាប់ និងការជាវស្ទួន។') }
  revalidatePath('/platform', 'layout')
  return { success: t('Changes saved.', 'បានរក្សាទុកការផ្លាស់ប្តូរ។') }
}

export async function deletePlan(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid plan.', 'គម្រោងមិនត្រឹមត្រូវ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason for deleting this plan (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុនៃការលុបគម្រោងនេះ (មិនលើសពី 200 តួអក្សរ)។') }
  const { error } = await createAdminClient().rpc('platform_delete_plan', { p_id: id, p_actor: actor.id, p_reason: reason })
  if (error) {
    const message = error.message ?? ''
    if (message.includes('PLAN_IN_USE')) return { error: t('This plan has subscription records, so it can’t be deleted without losing billing history. Set Publication to archived to hide it instead.', 'គម្រោងនេះមានកំណត់ត្រាការជាវ ដូច្នេះមិនអាចលុបបានទេ បើមិនចង់បាត់ប្រវត្តិវិក្កយបត្រ។ សូមកំណត់ការផ្សព្វផ្សាយជា បានទុកក្នុងបណ្ណសារ ដើម្បីលាក់វាជំនួសវិញ។') }
    if (message.includes('PLAN_NOT_FOUND')) return { error: t('Plan not found. It may already have been deleted.', 'រកមិនឃើញគម្រោង។ វាប្រហែលជាត្រូវបានលុបរួចហើយ។') }
    if (error.code === 'PGRST202' || error.code === '42883') return { error: t('Plan deletion is not set up yet. Apply database/PLAN-DELETE-SETUP.sql in Supabase.', 'ការលុបគម្រោងមិនទាន់បានរៀបចំទេ។ សូមអនុវត្ត database/PLAN-DELETE-SETUP.sql នៅក្នុង Supabase។') }
    return { error: t('Could not delete the plan. Check the database setup and try again.', 'មិនអាចលុបគម្រោងបានទេ។ សូមពិនិត្យការរៀបចំមូលដ្ឋានទិន្នន័យ ហើយព្យាយាមម្តងទៀត។') }
  }
  revalidatePath('/platform', 'layout')
  return { success: t('Plan deleted.', 'បានលុបគម្រោង។') }
}

/**
 * A password the platform owner chose is temporary: the owner must replace it on first sign-in
 * (OWNER-ONBOARDING-SETUP.sql). Best effort: before that SQL runs the column is missing and this
 * does nothing.
 */
async function markPasswordTemporary(email: string | null, id?: string) {
  const query = createAdminClient().from('admin_users').update({ must_change_password: true }).eq('role', 'admin')
  const { error } = await (id ? query.eq('id', id) : query.eq('email', email ?? ''))
  if (error && error.code !== '42703' && error.code !== 'PGRST204') console.error('Temporary password flag not set:', error.message)
}

/**
 * "Owner pays first": opens the workspace with the chosen plan waiting for its first KHQR payment.
 * The subscription is recorded as past due with yesterday's end, so the shop has no plan (and the
 * owner sees only the pay screen) until Bakong confirms the payment, which makes it active from today.
 */
export async function openForFirstPayment(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const planId = String(form.get('plan_id') ?? '')
  if (!uuid.test(id) || !uuid.test(planId)) return { error: t('Choose a plan.', 'សូមជ្រើសរើសគម្រោង។') }
  const db = createAdminClient()
  const [{ data: restaurant }, { data: admin }, { data: plan }, { data: existing, error: existingError }] = await Promise.all([
    db.from('platform_restaurants').select('id, name, status, operations_enabled').eq('id', id).maybeSingle(),
    db.from('admin_users').select('id').eq('restaurant_id', id).eq('role', 'admin').eq('active', true).limit(1).maybeSingle(),
    db.from('platform_plans').select('id, name, offering_type, status, billing_interval, price').eq('id', planId).maybeSingle(),
    db.from('platform_subscriptions').select('id').eq('restaurant_id', id).neq('status', 'cancelled').limit(1).maybeSingle(),
  ])
  if (!restaurant) return { error: t('Restaurant not found.', 'រកមិនឃើញភោជនីយដ្ឋាន។') }
  if (restaurant.status !== 'active') return { error: t('Approve the restaurant by setting its status to Active first.', 'សូមអនុម័តភោជនីយដ្ឋានដោយកំណត់ស្ថានភាពជា សកម្ម ជាមុនសិន។') }
  if (!admin) return { error: t('Create or enable an admin account linked to this restaurant first.', 'សូមបង្កើត ឬបើកគណនីអ្នកគ្រប់គ្រងដែលភ្ជាប់នឹងភោជនីយដ្ឋាននេះជាមុនសិន។') }
  if (!plan || plan.offering_type !== 'system' || plan.status !== 'active' || !['monthly', 'yearly'].includes(String(plan.billing_interval)) || !(Number(plan.price) > 0)) return { error: t('Choose an active monthly or yearly plan with a price.', 'សូមជ្រើសគម្រោងប្រចាំខែ ឬប្រចាំឆ្នាំដែលសកម្ម និងមានតម្លៃ។') }
  if (existingError) return { error: t('Could not check subscriptions. Please try again.', 'មិនអាចពិនិត្យការជាវបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (existing) return { error: t('This restaurant already has a subscription. Use Activate workspace instead.', 'ភោជនីយដ្ឋាននេះមានការជាវរួចហើយ។ សូមប្រើ ដំណើរការកន្លែងធ្វើការ ជំនួសវិញ។') }
  const yesterday = new Date(Date.parse(`${platformToday()}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  const { error: subError } = await db.rpc('platform_write', { p_entity: 'subscriptions', p_id: null, p_actor: actor.id,
    p_data: { restaurant_id: id, plan_id: planId, status: 'past_due', period_end: yesterday, billing_reference: 'Awaiting first KHQR payment' }, p_reason: 'Owner pays first' })
  if (subError) { console.error('First-payment subscription not created:', subError.message); return { error: t('Could not record the plan. Please try again.', 'មិនអាចកត់ត្រាគម្រោងបានទេ។ សូមព្យាយាមម្តងទៀត។') } }
  const { data: updated, error: updateError } = await db.from('platform_restaurants').update({ operations_enabled: true }).eq('id', id).eq('status', 'active').select('id').maybeSingle()
  if (updateError || !updated) return { error: t('The plan is recorded, but the workspace could not be opened. Try again.', 'គម្រោងត្រូវបានកត់ត្រា ប៉ុន្តែមិនអាចបើកកន្លែងធ្វើការបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  await writeAudit(db, actor.id, 'clients', id, 'Workspace opened, waiting for first payment', { id, name: restaurant.name, operations_enabled: false }, { id, name: restaurant.name, operations_enabled: true, plan: plan.name })
  revalidatePath('/platform', 'layout')
  return { success: t(`Ready. When the owner signs in, they pay for ${plan.name} with KHQR and their shop opens.`, `រួចរាល់។ នៅពេលម្ចាស់ចូល ពួកគេបង់ថ្លៃ ${plan.name} តាម KHQR ហើយហាងរបស់ពួកគេនឹងបើក។`) }
}

export async function createClientAdmin(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const name = String(form.get('name') ?? '').trim()
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  const restaurantId = String(form.get('restaurant_id') ?? '')
  if (!name || name.length > 200 || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72 || !uuid.test(restaurantId)) return { error: t('Enter a name, valid email, restaurant, and password of 8–72 bytes.', 'សូមបញ្ចូលឈ្មោះ អ៊ីមែលត្រឹមត្រូវ ភោជនីយដ្ឋាន និងពាក្យសម្ងាត់ប្រវែង 8–72 បៃ។') }
  const password_hash = await bcrypt.hash(password, 10)
  const { error } = await createAdminClient().rpc('platform_write', { p_entity: 'accounts', p_id: null, p_actor: actor.id, p_data: { name, email, password_hash, role: 'admin', restaurant_id: restaurantId, active: true } })
  if (error) return { error: t('Could not create client admin. Check database setup, restaurant, and whether the email is already in use.', 'មិនអាចបង្កើតអ្នកគ្រប់គ្រងអតិថិជនបានទេ។ សូមពិនិត្យការរៀបចំមូលដ្ឋានទិន្នន័យ ភោជនីយដ្ឋាន និងថាតើអ៊ីមែលត្រូវបានប្រើរួចឬនៅ។') }
  await markPasswordTemporary(email)
  revalidatePath('/platform', 'layout')
  return { success: t('Client admin created. Share their credentials securely.', 'បានបង្កើតអ្នកគ្រប់គ្រងអតិថិជន។ សូមចែករំលែកព័ត៌មានចូលដោយសុវត្ថិភាព។') }
}

export async function setClientAdminAccess(id: string, active: boolean, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id) || !reason || reason.length > 200) return { error: t('Enter an access-change reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុនៃការផ្លាស់ប្តូរសិទ្ធិ (មិនលើសពី 200 តួអក្សរ)។') }
  const { error } = await createAdminClient().rpc('platform_write', { p_entity: 'accounts', p_id: id, p_actor: actor.id, p_data: { active }, p_reason: reason })
  if (error) return { error: t('Could not change account access.', 'មិនអាចផ្លាស់ប្តូរសិទ្ធិគណនីបានទេ។') }
  revalidatePath('/platform', 'layout')
  return { success: t('Account access updated.', 'បានធ្វើបច្ចុប្បន្នភាពសិទ្ធិគណនី។') }
}

/**
 * Suspends a restaurant (owner and staff are signed out at once and can't sign in; guests can't order)
 * or reactivates it. Nothing is deleted. The reason is recorded in the audit log and shown to the
 * owner when they try to sign in.
 */
export async function setRestaurantSuspended(id: string, suspend: boolean, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()
  const { data: restaurant, error } = await db.from('platform_restaurants').select('status').eq('id', id).maybeSingle()
  if (error || !restaurant) return { error: t('Restaurant not found.', 'រកមិនឃើញភោជនីយដ្ឋាន។') }
  if (suspend && restaurant.status === 'suspended') return { success: t('This restaurant is already suspended.', 'ភោជនីយដ្ឋាននេះត្រូវបានផ្អាករួចហើយ។') }
  if (!suspend && restaurant.status !== 'suspended') return { success: t('This restaurant is not suspended.', 'ភោជនីយដ្ឋាននេះមិនត្រូវបានផ្អាកទេ។') }
  const { error: writeError } = await db.rpc('platform_write', { p_entity: 'clients', p_id: id, p_actor: actor.id, p_data: { status: suspend ? 'suspended' : 'active' }, p_reason: reason })
  if (writeError) return { error: suspend ? t('Could not suspend the restaurant.', 'មិនអាចផ្អាកភោជនីយដ្ឋានបានទេ។') : t('Could not reactivate the restaurant.', 'មិនអាចដំណើរការភោជនីយដ្ឋានឡើងវិញបានទេ។') }
  revalidatePath('/platform', 'layout')
  return { success: suspend ? t('Restaurant suspended. Its staff are signed out now.', 'បានផ្អាកភោជនីយដ្ឋាន។ បុគ្គលិករបស់វាត្រូវបានចាកចេញឥឡូវនេះ។') : t('Restaurant reactivated. Its staff can sign in again.', 'បានដំណើរការភោជនីយដ្ឋានឡើងវិញ។ បុគ្គលិករបស់វាអាចចូលបានវិញ។') }
}

/**
 * Turns a restaurant's cashier or chef account on or off. Owner (admin) accounts use
 * setClientAdminAccess. A disabled account is signed out on its next request.
 */
export async function setStaffAccess(id: string, active: boolean, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid account.', 'គណនីមិនត្រឹមត្រូវ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()
  const { data: account, error } = await db.from('admin_users').select('id, name, email, role, active, restaurant_id').eq('id', id).maybeSingle()
  if (error || !account) return { error: t('Account not found.', 'រកមិនឃើញគណនី។') }
  if (!['cashier', 'chef'].includes(String(account.role))) return { error: t('Only cashier and chef accounts can be changed here.', 'អាចផ្លាស់ប្តូរបានតែគណនីអ្នកគិតលុយ និងចុងភៅប៉ុណ្ណោះនៅទីនេះ។') }
  if ((account.active !== false) === active) return { success: active ? t('Account is already active.', 'គណនីសកម្មរួចហើយ។') : t('Account is already disabled.', 'គណនីបានបិទរួចហើយ។') }
  // Re-enabling must respect the plan's staff allowance, as adding staff does.
  if (active && account.restaurant_id) {
    const [{ data: plan }, { count, error: countError }] = await Promise.all([
      db.rpc('platform_restaurant_plan', { p_restaurant_id: account.restaurant_id }).maybeSingle(),
      db.from('admin_users').select('id', { count: 'exact', head: true }).eq('restaurant_id', account.restaurant_id).neq('role', 'super_admin').not('active', 'is', false),
    ])
    const limit = Number((plan as { staff_limit?: number } | null)?.staff_limit)
    if (countError) return { error: t('Could not check the plan’s staff allowance. Please try again.', 'មិនអាចពិនិត្យចំនួនបុគ្គលិកអនុញ្ញាតបានទេ។ សូមព្យាយាមម្តងទៀត។') }
    if (Number.isFinite(limit) && (count ?? 0) >= limit) return { error: t(`This restaurant already uses all ${limit} staff places on its plan. Disable another account or upgrade the plan first.`, `ភោជនីយដ្ឋាននេះបានប្រើកន្លែងបុគ្គលិកទាំង ${limit} របស់គម្រោងហើយ។ សូមបិទគណនីផ្សេង ឬដំឡើងគម្រោងជាមុនសិន។`) }
  }
  const { data: updated, error: updateError } = await db.from('admin_users').update({ active })
    .eq('id', id).in('role', ['cashier', 'chef']).select('id').maybeSingle()
  if (updateError || !updated) return { error: t('Could not change account access.', 'មិនអាចផ្លាស់ប្តូរសិទ្ធិគណនីបានទេ។') }
  const snapshot = { id, name: account.name, email: account.email, role: account.role, restaurant_id: account.restaurant_id }
  await writeAudit(db, actor.id, 'accounts', id, reason, { ...snapshot, active: !active }, { ...snapshot, active })
  revalidatePath('/platform', 'layout')
  return { success: active ? t('Account enabled.', 'បានបើកគណនី។') : t('Account disabled. They are signed out now.', 'បានបិទគណនី។ ពួកគេត្រូវបានចាកចេញឥឡូវនេះ។') }
}

/**
 * Moves a restaurant's current subscription to another system plan, from the Usage dialog.
 * Only the plan changes: period end, status and billing reference stay as they are, so no
 * days are added or lost. New limits apply at once; after a downgrade the extra tables and
 * staff are locked (lib/plan-lock.ts), never deleted, and unlock again on upgrade.
 */
export async function changeRestaurantPlan(restaurantId: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const planId = String(form.get('plan_id') ?? '')
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(restaurantId)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  if (!uuid.test(planId)) return { error: t('Choose a plan.', 'សូមជ្រើសរើសគម្រោង។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()
  // The same subscription the admin app enforces: usable, newest period end, grace days included.
  const [{ data: current, error: currentError }, { data: plan, error: planError }] = await Promise.all([
    db.from('platform_subscriptions').select('id, restaurant_id, plan_id, status, period_end, billing_reference')
      .eq('restaurant_id', restaurantId).in('status', usableSubscriptionStatuses).gte('period_end', shiftDays(platformToday(), -SUBSCRIPTION_GRACE_DAYS))
      .order('period_end', { ascending: false }).limit(1).maybeSingle(),
    db.from('platform_plans').select('id, name, status, offering_type, billing_interval, table_limit, staff_limit').eq('id', planId).maybeSingle(),
  ])
  if (currentError || planError) return { error: t('Could not load the subscription. Please try again.', 'មិនអាចផ្ទុកការជាវបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!current) return { error: t('This restaurant has no current subscription. Add one in Subscriptions & billing first.', 'ភោជនីយដ្ឋាននេះគ្មានការជាវបច្ចុប្បន្នទេ។ សូមបន្ថែមនៅ ការជាវ និងវិក្កយបត្រ ជាមុនសិន។') }
  if (!plan || plan.offering_type !== 'system' || plan.status !== 'active' || !['monthly', 'yearly'].includes(String(plan.billing_interval))) return { error: t('Choose a published system plan.', 'សូមជ្រើសរើសគម្រោងប្រព័ន្ធដែលបានផ្សព្វផ្សាយ។') }
  if (plan.id === current.plan_id) return { success: t('The restaurant is already on this plan.', 'ភោជនីយដ្ឋាននេះប្រើគម្រោងនេះរួចហើយ។') }
  const { error: writeError } = await db.rpc('platform_write', {
    p_entity: 'subscriptions', p_id: current.id, p_actor: actor.id, p_reason: reason,
    p_data: { restaurant_id: current.restaurant_id, plan_id: plan.id, status: current.status, period_end: current.period_end, billing_reference: current.billing_reference ?? '' },
  })
  if (writeError) {
    console.error('Plan change failed:', writeError)
    return { error: t('Could not change the plan. Please try again.', 'មិនអាចប្តូរគម្រោងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  revalidatePath('/platform', 'layout')
  return { success: t(`Moved to ${plan.name}. The new limits apply now.`, `បានប្តូរទៅ ${plan.name}។ កម្រិតថ្មីអនុវត្តឥឡូវនេះ។`) }
}

/** YYYY-MM-DD moved by whole days, in UTC so time zones can't shift the date. */
function shiftDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

/**
 * Phone and Telegram that restaurant owners see in the Upgrade / Renew box. Separate from the main
 * settings form because the columns come from SUPPORT-CONTACT-SETUP.sql; audited like other changes.
 */
export async function saveSupportContact(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const phone = normalizePhone(String(form.get('support_phone') ?? ''))
  const telegram = normalizeTelegram(String(form.get('support_telegram') ?? ''))
  if (phone === null) return { error: t('Enter a phone number like +855 12 345 678.', 'សូមបញ្ចូលលេខទូរស័ព្ទ ដូចជា +855 12 345 678។') }
  if (telegram === null) return { error: t('Enter a Telegram username like @yourshop (5–32 letters, numbers or _).', 'សូមបញ្ចូលឈ្មោះ Telegram ដូចជា @yourshop (៥–៣២ អក្សរ លេខ ឬ _)។') }
  const db = createAdminClient()
  const { data: current, error } = await db.from('platform_settings').select('*').limit(1).maybeSingle()
  if (error || !current) return { error: t('Save System settings first.', 'សូមរក្សាទុកការកំណត់ប្រព័ន្ធជាមុនសិន។') }
  if (!('support_phone' in current) || !('support_telegram' in current)) return { error: t('Run database/SUPPORT-CONTACT-SETUP.sql in Supabase first.', 'សូមដំណើរការ database/SUPPORT-CONTACT-SETUP.sql នៅក្នុង Supabase ជាមុនសិន។') }
  const next = { support_phone: phone || null, support_telegram: telegram || null }
  const { error: updateError } = await db.from('platform_settings').update(next).eq('id', current.id)
  if (updateError) {
    console.error('Support contact save failed:', updateError)
    return { error: t('Could not save. Please try again.', 'មិនអាចរក្សាទុកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  await writeAudit(db, actor.id, 'settings', String(current.id), 'Support contact updated',
    { support_phone: current.support_phone ?? null, support_telegram: current.support_telegram ?? null }, next)
  revalidatePath('/platform', 'layout')
  revalidatePath('/', 'layout')
  return { success: t('Contact saved. Owners see it in the Upgrade box.', 'បានរក្សាទុកទំនាក់ទំនង។ ម្ចាស់ហាងឃើញវានៅក្នុងប្រអប់ដំឡើង។') }
}

/** Platform-wide status of a guest website feature (custom colours, a theme), from /platform/themes. */
export async function setFeatureStatus(key: string, status: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!isPerk(key) || !isFeatureStatus(status)) return { error: t('Choose a valid feature and status.', 'សូមជ្រើសរើសមុខងារ និងស្ថានភាពត្រឹមត្រូវ។') }
  const { error } = await createAdminClient().rpc('platform_set_feature_status', { p_key: key, p_status: status, p_actor: actor.id })
  if (error) {
    console.error('Feature status save failed:', error)
    if (error.code === 'PGRST202' || error.code === '42883' || error.code === '42P01') return { error: t('Feature status is not set up yet. Apply database/FEATURE-STATUS-SETUP.sql in Supabase.', 'ស្ថានភាពមុខងារមិនទាន់បានរៀបចំទេ។ សូមអនុវត្ត database/FEATURE-STATUS-SETUP.sql នៅក្នុង Supabase។') }
    return { error: t('Could not save the status. Please try again.', 'មិនអាចរក្សាទុកស្ថានភាពបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  revalidatePath('/platform', 'layout')
  revalidatePath('/website')
  return { success: t('Status saved.', 'បានរក្សាទុកស្ថានភាព។') }
}

/** Adds one month to a YYYY-MM-DD date, clamping to the last day of the month (Jan 31 → Feb 28/29). */
function addOneMonth(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

/** Same day next year; 29 Feb becomes 28 Feb. */
function addOneYear(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year + 1, month, 0)).getUTCDate()
  return new Date(Date.UTC(year + 1, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

/**
 * Records a paid period: moves the period end forward one month (one year for yearly plans) from whichever is later,
 * the current period end or today, and marks the subscription active. Audited like any edit.
 */
export async function renewSubscription(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Invalid subscription.', 'ការជាវមិនត្រឹមត្រូវ។') }
  const reference = String(form.get('billing_reference') ?? '').trim()
  if (reference.length > 200) return { error: t('Check invoice or payment reference.', 'សូមពិនិត្យលេខយោងវិក្កយបត្រ ឬការទូទាត់។') }
  const db = createAdminClient()
  const { data: row, error } = await db.from('platform_subscriptions')
    .select('restaurant_id, plan_id, status, period_end, billing_reference').eq('id', id).maybeSingle()
  if (error || !row) return { error: t('Subscription not found or could not be loaded.', 'រកមិនឃើញការជាវ ឬមិនអាចផ្ទុកបានទេ។') }
  if (row.status === 'cancelled') return { error: t('This subscription is cancelled. Edit it to reactivate first.', 'ការជាវនេះត្រូវបានបោះបង់។ សូមកែវាដើម្បីបើកឡើងវិញជាមុនសិន។') }
  const { data: plan, error: planError } = await db.from('platform_plans').select('offering_type, billing_interval').eq('id', row.plan_id).maybeSingle()
  if (planError || !plan || plan.offering_type !== 'system' || plan.billing_interval === 'one_time') return { error: t('Could not verify the plan for this subscription.', 'មិនអាចផ្ទៀងផ្ទាត់គម្រោងសម្រាប់ការជាវនេះបានទេ។') }
  const today = platformToday()
  const current = String(row.period_end ?? '').slice(0, 10)
  const base = /^\d{4}-\d{2}-\d{2}$/.test(current) && current > today ? current : today
  const { error: writeError } = await db.rpc('platform_write', {
    p_entity: 'subscriptions', p_id: id, p_actor: actor.id,
    p_data: { restaurant_id: row.restaurant_id, plan_id: row.plan_id, status: 'active', period_end: plan.billing_interval === 'yearly' ? addOneYear(base) : addOneMonth(base), billing_reference: reference || String(row.billing_reference ?? '') },
  })
  if (writeError) return { error: t('Could not renew. Please try again.', 'មិនអាចបន្តបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  revalidatePath('/platform', 'layout')
  return { success: plan.billing_interval === 'yearly' ? t('Renewed for one year.', 'បានបន្តមួយឆ្នាំ។') : t('Renewed for one month.', 'បានបន្តមួយខែ។') }
}

const supportStatuses = ['open', 'in_progress', 'resolved'] as const

/** Moves a support ticket to another status without re-entering the ticket. Audited like any edit. */
export async function setSupportStatus(id: string, status: string, _state: FormState, _form: FormData): Promise<FormState> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  if (!uuid.test(id) || !(supportStatuses as readonly string[]).includes(status)) return { error: t('Invalid request.', 'សំណើមិនត្រឹមត្រូវ។') }
  const db = createAdminClient()
  const { data: row, error } = await db.from('platform_support_tickets')
    .select('restaurant_id, subject, priority, status, notes').eq('id', id).maybeSingle()
  if (error || !row) return { error: t('Request not found or could not be loaded.', 'រកមិនឃើញសំណើ ឬមិនអាចផ្ទុកបានទេ។') }
  if (row.status === status) return { success: t('Already up to date.', 'បានធ្វើបច្ចុប្បន្នភាពរួចហើយ។') }
  const { error: writeError } = await db.rpc('platform_write', {
    p_entity: 'support', p_id: id, p_actor: actor.id,
    p_data: { restaurant_id: row.restaurant_id, subject: row.subject, priority: row.priority, status, notes: row.notes },
  })
  if (writeError) return { error: t('Could not update. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  revalidatePath('/platform', 'layout')
  return { success: t('Status updated.', 'បានធ្វើបច្ចុប្បន្នភាពស្ថានភាព។') }
}

/** Password rule shared with createClientAdmin: 8–72 bytes (bcrypt reads at most 72). */
const validPassword = (password: string) => password.length >= 8 && Buffer.byteLength(password, 'utf8') <= 72

/**
 * Sets a new password for a client admin (restaurant owner) who can't sign in. Only accounts with
 * the 'admin' role can be reset here, never another super admin. Audited through platform_write.
 */
export async function resetClientAdminPassword(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const password = String(form.get('password') ?? '')
  const confirm = String(form.get('confirm_password') ?? '')
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid account.', 'គណនីមិនត្រឹមត្រូវ។') }
  if (!validPassword(password)) return { error: t('Use a password of 8–72 bytes.', 'សូមប្រើពាក្យសម្ងាត់ប្រវែង 8–72 បៃ។') }
  if (password !== confirm) return { error: t('The two passwords do not match.', 'ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason for the reset (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុនៃការកំណត់ឡើងវិញ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()
  const { data: account, error } = await db.from('admin_users').select('id, role').eq('id', id).maybeSingle()
  if (error || !account) return { error: t('Account not found.', 'រកមិនឃើញគណនី។') }
  if (account.role !== 'admin') return { error: t('Only client admin passwords can be reset here.', 'អាចកំណត់ពាក្យសម្ងាត់ឡើងវិញបានតែអ្នកគ្រប់គ្រងអតិថិជនប៉ុណ្ណោះនៅទីនេះ។') }
  const password_hash = await bcrypt.hash(password, 10)
  // platform_write does not accept password_hash for accounts, so update directly, scoped to client admins only.
  const { data: updated, error: writeError } = await db.from('admin_users').update({ password_hash }).eq('id', id).eq('role', 'admin').select('id')
  if (writeError || !updated?.length) {
    console.error('Password reset failed:', writeError)
    return { error: t('Could not reset the password. Please try again.', 'មិនអាចកំណត់ពាក្យសម្ងាត់ឡើងវិញបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  // Best-effort audit entry; the hash itself is never stored in the log.
  await writeAudit(db, actor.id, 'accounts', id, reason, { id }, { id, password: 'reset' })
  await markPasswordTemporary(null, id)
  revalidatePath('/platform', 'layout')
  return { success: t('Password reset. Share the new password with the owner securely.', 'បានកំណត់ពាក្យសម្ងាត់ឡើងវិញ។ សូមចែករំលែកពាក្យសម្ងាត់ថ្មីជាមួយម្ចាស់ដោយសុវត្ថិភាព។') }
}

/** The signed-in super admin changes their own password; the current password is required. */
export async function changeOwnPassword(_state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const current = String(form.get('current_password') ?? '')
  const password = String(form.get('password') ?? '')
  const confirm = String(form.get('confirm_password') ?? '')
  if (!current) return { error: t('Enter your current password.', 'សូមបញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នក។') }
  if (!validPassword(password)) return { error: t('Use a new password of 8–72 bytes.', 'សូមប្រើពាក្យសម្ងាត់ថ្មីប្រវែង 8–72 បៃ។') }
  if (password !== confirm) return { error: t('The new passwords do not match.', 'ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នាទេ។') }
  if (password === current) return { error: t('Choose a password different from your current one.', 'សូមជ្រើសពាក្យសម្ងាត់ខុសពីពាក្យសម្ងាត់បច្ចុប្បន្ន។') }
  const db = createAdminClient()
  const { data: me, error } = await db.from('admin_users').select('email, password_hash').eq('id', actor.id).eq('role', 'super_admin').maybeSingle()
  if (error || !me?.password_hash) return { error: t('Could not load your account. Please try again.', 'មិនអាចផ្ទុកគណនីរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  // Shares the sign-in limit, so a stolen session can't be used to guess the real password here.
  const limitEmail = String(me.email ?? actor.id)
  const ip = loginClientIp(await headers())
  const gate = await checkLogin(limitEmail, ip)
  if (gate.blocked) return { error: t(`Too many wrong passwords. Try again in ${gate.retryMinutes} min.`, `ពាក្យសម្ងាត់ខុសច្រើនដងពេក។ សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល ${gate.retryMinutes} នាទី។`) }
  // Same message for a wrong password whatever the cause, and bcrypt keeps the timing even.
  if (!await bcrypt.compare(current, String(me.password_hash))) {
    await recordLoginFailure(limitEmail, ip)
    return { error: t('Your current password is incorrect.', 'ពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នកមិនត្រឹមត្រូវទេ។') }
  }
  const password_hash = await bcrypt.hash(password, 10)
  const { data: updated, error: updateError } = await db.from('admin_users').update({ password_hash })
    .eq('id', actor.id).eq('role', 'super_admin').select('id').maybeSingle()
  if (updateError || !updated) return { error: t('Could not change your password. Please try again.', 'មិនអាចប្តូរពាក្យសម្ងាត់របស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  await writeAudit(db, actor.id, 'accounts', actor.id, 'Changed own password', { id: actor.id }, { id: actor.id, password: 'changed' })
  // Every session, this one included, used the old password and is now signed out.
  return { success: t('Password changed. You’ll be signed out — sign in again with your new password.', 'បានប្តូរពាក្យសម្ងាត់។ អ្នកនឹងត្រូវចាកចេញ — សូមចូលម្តងទៀតដោយប្រើពាក្យសម្ងាត់ថ្មី។') }
}

/**
 * Turns an activated workspace off again (the reverse of activateWorkspace). The restaurant stays
 * approved and its data is kept; its staff are sent to the setup page until it is activated again.
 */
export async function deactivateWorkspace(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()
  const { data: updated, error } = await db.from('platform_restaurants')
    .update({ operations_enabled: false }).eq('id', id).eq('operations_enabled', true).select('id, name').maybeSingle()
  if (error) return { error: t('Could not deactivate the workspace. Please try again.', 'មិនអាចបិទកន្លែងធ្វើការបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!updated) return { success: t('Workspace is already inactive.', 'កន្លែងធ្វើការបានបិទរួចហើយ។') }
  await writeAudit(db, actor.id, 'clients', id, reason, { id, name: updated.name, operations_enabled: true }, { id, name: updated.name, operations_enabled: false })
  revalidatePath('/platform', 'layout')
  revalidatePath('/workspace-setup')
  return { success: t('Workspace deactivated. Its data is kept; activate it again at any time.', 'បានបិទកន្លែងធ្វើការ។ ទិន្នន័យត្រូវបានរក្សាទុក; អាចដំណើរការវាឡើងវិញនៅពេលណាក៏បាន។') }
}

const DOMAIN_PATTERN = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
const SUBDOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]{1,61}[a-z0-9])$/
const RESERVED_ADMIN_NAMES = new Set(['www', 'admin', 'api', 'app', 'mail', 'shop', 'kitchen', 'kds', 'dashboard', 'platform', 'static', 'cdn', 'assets', 'help', 'support', 'status', 'billing', 'login', 'auth'])
const toHost = (value: string) => value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, '')

/** Set or remove a restaurant's own admin dashboard address (free subdomain or its own domain). */
export async function setAdminDomain(restaurantId: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(restaurantId)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  const mode = form.get('mode')
  const remove = form.get('remove') === '1'
  const input = String(form.get(mode === 'subdomain' ? 'admin_subdomain' : 'admin_custom_domain') ?? '')
  const root = adminSubdomainRoot()
  let domain: string | null = null

  if (!remove) {
    if (mode === 'subdomain') {
      if (!root) return { error: t('Set ADMIN_MAIN_DOMAIN to enable free admin addresses.', 'សូមកំណត់ ADMIN_MAIN_DOMAIN ដើម្បីបើកអាសយដ្ឋានអ្នកគ្រប់គ្រងឥតគិតថ្លៃ។') }
      const host = toHost(input)
      const name = host.endsWith(`.${root}`) ? host.slice(0, -root.length - 1) : host
      if (!SUBDOMAIN_PATTERN.test(name)) return { error: t('Use 3–63 letters, numbers or hyphens, such as kopihouse.', 'ប្រើអក្សរ លេខ ឬសញ្ញា - ពី ៣ ដល់ ៦៣ តួ ដូចជា kopihouse។') }
      if (RESERVED_ADMIN_NAMES.has(name)) return { error: t('This name is reserved. Please choose another.', 'ឈ្មោះនេះត្រូវបានបម្រុងទុក។ សូមជ្រើសឈ្មោះផ្សេង។') }
      domain = `${name}.${root}`
    } else if (mode === 'custom') {
      domain = toHost(input)
      if (!domain || domain.length > 253 || !DOMAIN_PATTERN.test(domain)) return { error: t('Enter a valid domain, such as admin.kopihouse.com.', 'សូមបញ្ចូលដែនត្រឹមត្រូវ ដូចជា admin.kopihouse.com។') }
      if (domain === adminMainDomain() || (root && domain.endsWith(`.${root}`))) return { error: t('Use the free address option for this name.', 'សូមប្រើជម្រើសអាសយដ្ឋានឥតគិតថ្លៃសម្រាប់ឈ្មោះនេះ។') }
    } else return { error: t('Choose an address type.', 'សូមជ្រើសរើសប្រភេទអាសយដ្ឋាន។') }
  }

  const db = createAdminClient()
  const { data: current, error: loadError } = await db.from('platform_restaurants').select('admin_custom_domain').eq('id', restaurantId).maybeSingle()
  if (loadError || !current) return { error: t('Could not load the restaurant. Apply database/ADMIN-DOMAIN-SETUP.sql in Supabase.', 'មិនអាចផ្ទុកភោជនីយដ្ឋានបានទេ។ សូមអនុវត្ត database/ADMIN-DOMAIN-SETUP.sql នៅក្នុង Supabase។') }
  const previous = (current.admin_custom_domain as string | null) ?? null
  if (domain === previous) return { success: t('No change.', 'គ្មានការផ្លាស់ប្តូរ។') }
  if (domain) {
    // An admin address must not clash with any shop's guest website address either.
    const [admins, shops] = await Promise.all([
      db.from('platform_restaurants').select('id').eq('admin_custom_domain', domain).neq('id', restaurantId).limit(1),
      db.from('platform_restaurants').select('id').eq('public_custom_domain', domain).limit(1),
    ])
    if (admins.data?.length || shops.data?.length) return { error: t('This address is already in use.', 'អាសយដ្ឋាននេះត្រូវបានប្រើរួចហើយ។') }
  }

  // Free names are covered by the *.root wildcard; only the restaurant's own domain is attached to the project.
  const adminProject = process.env.VERCEL_ADMIN_PROJECT_ID
  const isOwn = (value: string | null) => !!value && !(root && value.endsWith(`.${root}`))
  if (adminProject && isOwn(domain) && !(await addVercelDomain(domain!, adminProject))) return { error: t('Could not connect the domain to the hosting. Please try again later.', 'មិនអាចភ្ជាប់ដែនទៅម៉ាស៊ីនបម្រើបានទេ។ សូមព្យាយាមម្តងទៀតពេលក្រោយ។') }
  const { error } = await db.rpc('platform_set_admin_domain', { p_restaurant: restaurantId, p_domain: domain, p_actor: actor.id })
  if (error) return { error: t('Could not save the admin address. Apply database/ADMIN-DOMAIN-SETUP.sql in Supabase.', 'មិនអាចរក្សាទុកអាសយដ្ឋានអ្នកគ្រប់គ្រងបានទេ។ សូមអនុវត្ត database/ADMIN-DOMAIN-SETUP.sql នៅក្នុង Supabase។') }
  if (adminProject && isOwn(previous)) await removeVercelDomain(previous!, adminProject)
  revalidatePath('/platform', 'layout')
  return { success: domain ? t(`Admin address set to ${domain}.`, `បានកំណត់អាសយដ្ឋានអ្នកគ្រប់គ្រងជា ${domain}។`) : t('Admin address removed.', 'បានដកអាសយដ្ឋានអ្នកគ្រប់គ្រងចេញ។') }
}
