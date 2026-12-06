'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { requirePlatformStaff } from '@/lib/platform'
import { writeAudit } from '@/lib/platform-audit'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'
import type { FormState } from '@/lib/platform-schema'
import { VIEW_AS_COOKIE, VIEW_AS_MINUTES, viewAsCookieValue } from '@/lib/view-as'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Opens a shop's admin as its owner sees it, read-only, for one hour (lib/view-as.ts).
 * Each view is written to the audit log.
 */
export async function startViewAsShop(restaurantId: string): Promise<FormState> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  if (!uuid.test(restaurantId)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  const db = createAdminClient()
  const { data: restaurant, error } = await db.from('platform_restaurants').select('name, operations_enabled').eq('id', restaurantId).maybeSingle()
  if (error || !restaurant) return { error: t('Restaurant not found.', 'រកមិនឃើញភោជនីយដ្ឋាន។') }
  if (!restaurant.operations_enabled) return { error: t('This shop’s workspace isn’t set up yet, so there is nothing to view.', 'កន្លែងធ្វើការរបស់ហាងនេះមិនទាន់រៀបចំនៅឡើយ ដូច្នេះគ្មានអ្វីត្រូវមើលទេ។') }
  const value = viewAsCookieValue(restaurantId, actor.id)
  if (!value) return { error: t('NEXTAUTH_SECRET must be set (16+ characters) to view a shop.', 'ត្រូវកំណត់ NEXTAUTH_SECRET (16 តួអក្សរឡើងទៅ) ដើម្បីមើលហាង។') }
  ;(await cookies()).set(VIEW_AS_COOKIE, value, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: VIEW_AS_MINUTES * 60 })
  await writeAudit(db, actor.id, 'clients', restaurantId, 'Viewed the shop admin (read-only)', { name: restaurant.name }, { name: restaurant.name, viewed_as_shop: true })
  redirect('/dashboard')
}

/** Leaves the shop view and goes back to Clients. */
export async function stopViewAsShop(): Promise<void> {
  ;(await cookies()).delete(VIEW_AS_COOKIE)
  redirect('/platform/clients')
}

/**
 * Ends every session of one shop account, or of all accounts in a shop. Passwords and access stay
 * as they are; people just sign in again. Needs database/FORCE-SIGNOUT-SETUP.sql.
 */
export async function forceSignOut(kind: 'restaurant' | 'account', id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformStaff()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid record.', 'កំណត់ត្រាមិនត្រឹមត្រូវ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()
  const now = new Date().toISOString()
  // Super admin accounts are never signed out from here.
  const query = db.from('admin_users').update({ sessions_revoked_at: now }).neq('role', 'super_admin')
  const { data, error } = await (kind === 'restaurant' ? query.eq('restaurant_id', id) : query.eq('id', id)).select('id')
  if (error) {
    if (error.code === '42703' || error.code === 'PGRST204') return { error: t('Run database/FORCE-SIGNOUT-SETUP.sql in Supabase first.', 'សូមដំណើរការ database/FORCE-SIGNOUT-SETUP.sql ក្នុង Supabase ជាមុនសិន។') }
    return { error: t('Could not sign them out. Please try again.', 'មិនអាចចាកចេញពួកគេបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  const count = data?.length ?? 0
  if (!count) return { error: t('No shop accounts found to sign out.', 'រកមិនឃើញគណនីហាងដើម្បីចាកចេញទេ។') }
  await writeAudit(db, actor.id, kind === 'restaurant' ? 'clients' : 'accounts', id, reason, {}, { sessions_revoked_at: now, accounts_signed_out: count })
  revalidatePath('/platform', 'layout')
  return { success: kind === 'restaurant'
    ? t(`Signed out ${count} account${count === 1 ? '' : 's'} on every device. They can sign in again with their password.`, `បានចាកចេញគណនី ${count} ពីគ្រប់ឧបករណ៍។ ពួកគេអាចចូលវិញដោយប្រើពាក្យសម្ងាត់របស់ពួកគេ។`)
    : t('Signed out on every device. They can sign in again with their password.', 'បានចាកចេញពីគ្រប់ឧបករណ៍។ ពួកគេអាចចូលវិញដោយប្រើពាក្យសម្ងាត់របស់ពួកគេ។') }
}
