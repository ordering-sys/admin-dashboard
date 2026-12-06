'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { platformToday, requirePlatformOwner } from '@/lib/platform'
import type { FormState } from '@/lib/platform-schema'
import { getT } from '@/lib/i18n-server'
import { writeAudit } from '@/lib/platform-audit'
import { isMissingTable } from '@/lib/rate-limit-settings'
import { EXTRA_LIMITS } from '@/lib/restaurant-extras'

/*
 * Extra tables and staff places for one restaurant, on top of its plan
 * (database/RESTAURANT-EXTRAS-SETUP.sql). The database adds them to the plan's allowance in
 * platform_restaurant_plan(), so the admin app and the guest website enforce them with no other change.
 * Every change is audited under "restaurant_extras".
 */

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isoDate = /^\d{4}-\d{2}-\d{2}$/

type Extras = { extra_tables: number; extra_staff: number; expires_on: string | null; reason: string }

/** A whole number from min to max, or null. Empty counts as 0. */
function wholeNumber(value: FormDataEntryValue | null, max: number) {
  const text = String(value ?? '').trim()
  if (!text) return 0
  if (!/^\d+$/.test(text)) return null
  const number = Number(text)
  return number <= max ? number : null
}

function realDate(value: string) {
  if (!isoDate.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

async function setupMissing() {
  const t = await getT()
  return { error: t('Apply database/RESTAURANT-EXTRAS-SETUP.sql in Supabase to give extras.', 'សូមអនុវត្ត database/RESTAURANT-EXTRAS-SETUP.sql នៅក្នុង Supabase ដើម្បីផ្តល់ចំនួនបន្ថែម។') }
}

/** Loads the restaurant's name and its current extras row (null when it has none). */
async function load(restaurantId: string) {
  const db = createAdminClient()
  const [restaurant, extras] = await Promise.all([
    db.from('platform_restaurants').select('id, name').eq('id', restaurantId).maybeSingle(),
    db.from('platform_restaurant_extras').select('extra_tables, extra_staff, expires_on, reason').eq('restaurant_id', restaurantId).maybeSingle(),
  ])
  return { db, restaurant, extras }
}

function describe(row: Extras | null) {
  if (!row) return { extra_tables: 0, extra_staff: 0, expires_on: '', reason: '' }
  return { extra_tables: row.extra_tables, extra_staff: row.extra_staff, expires_on: row.expires_on ?? 'No end date', reason: row.reason }
}

export async function saveRestaurantExtras(restaurantId: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(restaurantId)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  const tables = wholeNumber(form.get('extra_tables'), EXTRA_LIMITS.tables)
  const staff = wholeNumber(form.get('extra_staff'), EXTRA_LIMITS.staff)
  const expiresOn = String(form.get('expires_on') ?? '').trim()
  const reason = String(form.get('reason') ?? '').trim()
  if (tables === null) return { error: t(`Extra tables: enter a whole number from 0 to ${EXTRA_LIMITS.tables}.`, `តុបន្ថែម៖ សូមបញ្ចូលចំនួនគត់ពី 0 ដល់ ${EXTRA_LIMITS.tables}។`) }
  if (staff === null) return { error: t(`Extra staff: enter a whole number from 0 to ${EXTRA_LIMITS.staff}.`, `បុគ្គលិកបន្ថែម៖ សូមបញ្ចូលចំនួនគត់ពី 0 ដល់ ${EXTRA_LIMITS.staff}។`) }
  if (tables === 0 && staff === 0) return { error: t('Add at least 1 table or 1 staff place. To take extras away, use Remove.', 'សូមបន្ថែមយ៉ាងហោចណាស់តុ 1 ឬកន្លែងបុគ្គលិក 1។ ដើម្បីដកចំនួនបន្ថែមចេញ សូមប្រើ ដកចេញ។') }
  if (expiresOn && (!realDate(expiresOn) || expiresOn < platformToday())) return { error: t('Choose an end date from today on, or leave it empty for no end date.', 'សូមជ្រើសរើសថ្ងៃបញ្ចប់ចាប់ពីថ្ងៃនេះតទៅ ឬទុកទទេប្រសិនបើគ្មានថ្ងៃបញ្ចប់។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }

  const { db, restaurant, extras } = await load(restaurantId)
  if (extras.error && isMissingTable(extras.error)) return setupMissing()
  if (restaurant.error || extras.error) return { error: t('Could not load the restaurant. Please try again.', 'មិនអាចផ្ទុកភោជនីយដ្ឋានបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!restaurant.data) return { error: t('Restaurant not found.', 'រកមិនឃើញភោជនីយដ្ឋាន។') }

  const next: Extras = { extra_tables: tables, extra_staff: staff, expires_on: expiresOn || null, reason }
  const { error } = await db.from('platform_restaurant_extras').upsert({
    restaurant_id: restaurantId, ...next, updated_at: new Date().toISOString(), updated_by: actor.id,
  })
  if (error) {
    console.error('Restaurant extras save failed:', error.message)
    if (isMissingTable(error)) return setupMissing()
    return { error: t('Could not save the extras. Please try again.', 'មិនអាចរក្សាទុកចំនួនបន្ថែមបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  const name = String(restaurant.data.name ?? '')
  await writeAudit(db, actor.id, 'restaurant_extras', restaurantId, reason,
    { name, ...describe(extras.data as Extras | null) }, { name, ...describe(next) })
  revalidatePath('/platform', 'layout')
  return { success: t('Saved. The new allowance applies now.', 'បានរក្សាទុក។ ចំនួនអនុញ្ញាតថ្មីអនុវត្តឥឡូវនេះ។') }
}

export async function removeRestaurantExtras(restaurantId: string): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  if (!uuid.test(restaurantId)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  const { db, restaurant, extras } = await load(restaurantId)
  if (extras.error && isMissingTable(extras.error)) return setupMissing()
  if (restaurant.error || extras.error) return { error: t('Could not load the restaurant. Please try again.', 'មិនអាចផ្ទុកភោជនីយដ្ឋានបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if (!extras.data) return { success: t('This restaurant has no extras.', 'ភោជនីយដ្ឋាននេះគ្មានចំនួនបន្ថែមទេ។') }
  const { error } = await db.from('platform_restaurant_extras').delete().eq('restaurant_id', restaurantId)
  if (error) {
    console.error('Restaurant extras remove failed:', error.message)
    return { error: t('Could not remove the extras. Please try again.', 'មិនអាចដកចំនួនបន្ថែមចេញបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  const name = String(restaurant.data?.name ?? '')
  await writeAudit(db, actor.id, 'restaurant_extras', restaurantId, 'Removed extra allowance',
    { name, ...describe(extras.data as Extras) }, { name, ...describe(null) })
  revalidatePath('/platform', 'layout')
  return { success: t('Extras removed. The plan’s own allowance applies now.', 'បានដកចំនួនបន្ថែមចេញ។ ចំនួនអនុញ្ញាតរបស់គម្រោងអនុវត្តឥឡូវនេះ។') }
}
