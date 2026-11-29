'use server'

import bcrypt from 'bcryptjs'
import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { requirePlatformOwner, isPlatformSection, platformSections, platformToday, usableSubscriptionStatuses, type Field } from '@/lib/platform'
import type { FormState } from '@/lib/platform-schema'
import { getT } from '@/lib/i18n-server'
import { isPerk } from '@/lib/perks'
import { isFeatureStatus } from '@/lib/feature-status-shared'
import { adminMainDomain, adminSubdomainRoot } from '@/lib/admin-domains'
import { addVercelDomain, removeVercelDomain } from '@/lib/vercel-domains'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PLAN_STYLE_DEFAULTS: Record<string, string> = { card_style: 'standard', accent: '#d98a2b', perks: '' }

export async function activateWorkspace(id: string): Promise<FormState> {
  await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(id)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  const db = createAdminClient()
  const { data: restaurant, error } = await db.from('platform_restaurants')
    .select('id, status, operations_enabled').eq('id', id).maybeSingle()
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
    if ((field.required && !value) || value.length > (field.type === 'textarea' ? 4000 : 200)) return { error: t(`Check ${label.en}.`, `សូមពិនិត្យ${label.km}។`) }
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
  if (section === 'plans' && data.offering_type === 'system' && data.billing_interval !== 'monthly') return { error: t('System plans are paid monthly. Choose Monthly as the payment frequency.', 'គម្រោងប្រព័ន្ធបង់ប្រចាំខែ។ សូមជ្រើសរើស ប្រចាំខែ ជាភាពញឹកញាប់នៃការទូទាត់។') }
  const db = createAdminClient()
  if (section === 'subscriptions') {
    const { data: plan, error: planError } = await db.from('platform_plans').select('offering_type, billing_interval').eq('id', data.plan_id).maybeSingle()
    if (planError || !plan) return { error: t('Could not verify the plan. Apply the plan pricing database update and try again.', 'មិនអាចផ្ទៀងផ្ទាត់គម្រោងបានទេ។ សូមអនុវត្តការធ្វើបច្ចុប្បន្នភាពមូលដ្ឋានទិន្នន័យតម្លៃគម្រោង ហើយព្យាយាមម្តងទៀត។') }
    if (plan.offering_type !== 'system' || plan.billing_interval === 'one_time') return { error: t('This subscription form is for monthly system plans. Invoice optional add-on services separately.', 'ទម្រង់ការជាវនេះសម្រាប់គម្រោងប្រព័ន្ធប្រចាំខែ។ សូមចេញវិក្កយបត្រសេវាបន្ថែមដាច់ដោយឡែក។') }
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
