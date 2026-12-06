'use server'

import { revalidatePath } from 'next/cache'
import bcrypt from 'bcryptjs'
import { createAdminClient } from '@/lib/supabase/admin'
import { getTenantActor } from '@/lib/tenant'
import { getRestaurantPlan, planBlockMessage } from '@/lib/subscription'
import { getT } from '@/lib/i18n-server'
import { revokeColumnMissing } from '@/lib/session-revoke'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * The owner pauses or resumes a cashier or chef account in their own restaurant. A paused
 * account is signed out on its next request and frees a staff place, which is how owners
 * choose who keeps access after a downgrade.
 */
export async function setMemberActive(id: string, active: boolean): Promise<{ error?: string; success?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only the owner can pause or resume staff.', 'មានតែម្ចាស់ទេដែលអាចផ្អាក ឬបើកបុគ្គលិកវិញបាន។') }
  if (typeof id !== 'string' || !uuid.test(id) || typeof active !== 'boolean') return { error: t('Invalid staff member.', 'បុគ្គលិកមិនត្រឹមត្រូវ។') }
  const db = createAdminClient()
  const { data: member, error } = await db.from('admin_users').select('id, role, active')
    .eq('id', id).eq('restaurant_id', actor.restaurantId).maybeSingle()
  if (error || !member) return { error: t('Staff member not found.', 'រកមិនឃើញបុគ្គលិក។') }
  if (member.role !== 'cashier' && member.role !== 'chef') return { error: t('Only cashier and chef accounts can be paused.', 'អាចផ្អាកបានតែគណនីអ្នកគិតលុយ និងចុងភៅប៉ុណ្ណោះ។') }
  if ((member.active !== false) === active) return { success: active ? t('Already active.', 'សកម្មរួចហើយ។') : t('Already paused.', 'បានផ្អាករួចហើយ។') }
  if (active) {
    // An account the platform owner disabled stays disabled until the platform owner enables it.
    // Platform changes are audited; owner pauses are not, so the latest audited access change decides.
    const { data: lastPlatformChange, error: auditError } = await db.from('platform_audit_logs').select('after_data')
      .eq('entity', 'accounts').eq('record_id', id).not('after_data->>active', 'is', null)
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (auditError) return { error: t('Unable to check this account. Please try again.', 'មិនអាចពិនិត្យគណនីនេះបានទេ។ សូមព្យាយាមម្តងទៀត។') }
    if ((lastPlatformChange?.after_data as { active?: unknown } | null)?.active === false) return { error: t('This account was disabled by the platform. Please contact support to restore it.', 'គណនីនេះត្រូវបានបិទដោយប្រព័ន្ធ។ សូមទាក់ទងផ្នែកជំនួយដើម្បីស្តារវា។') }
    // Resuming takes a staff place, like adding an account.
    const plan = await getRestaurantPlan(actor.restaurantId)
    const blocked = planBlockMessage(plan)
    if (blocked || !plan.plan) return { error: blocked ? t(blocked) : t('Unable to check your subscription.', 'មិនអាចពិនិត្យការជាវរបស់អ្នកបានទេ។') }
    const { count, error: countError } = await db.from('admin_users').select('id', { count: 'exact', head: true })
      .eq('restaurant_id', actor.restaurantId).neq('role', 'super_admin').not('active', 'is', false)
    if (countError) return { error: t('Unable to check your plan. Please try again.', 'មិនអាចពិនិត្យគម្រោងរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
    if ((count ?? 0) >= plan.plan.staffLimit) return { error: t(`Your ${plan.plan.planName} plan allows ${plan.plan.staffLimit} accounts, including you. Pause someone else first, or upgrade your plan.`, `គម្រោង ${plan.plan.planName} អនុញ្ញាត ${plan.plan.staffLimit} គណនី រួមទាំងអ្នក។ សូមផ្អាកអ្នកផ្សេងជាមុន ឬដំឡើងគម្រោង។`) }
  }
  const { data: updated, error: updateError } = await db.from('admin_users').update({ active })
    .eq('id', id).eq('restaurant_id', actor.restaurantId).in('role', ['cashier', 'chef']).select('id').maybeSingle()
  if (updateError || !updated) return { error: t('Could not update this account. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពគណនីនេះបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  revalidatePath('/users')
  return { success: active ? t('Account resumed.', 'បានបើកគណនីវិញ។') : t('Account paused. They are signed out now.', 'បានផ្អាកគណនី។ ពួកគេត្រូវបានចាកចេញឥឡូវនេះ។') }
}

/**
 * The owner signs one cashier or chef out on every device (a lost phone, someone leaving).
 * Their password and access stay the same; use Pause to stop them signing in again.
 */
export async function signOutMember(id: string): Promise<{ error?: string; success?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only the owner can sign staff out.', 'មានតែម្ចាស់ទេដែលអាចចាកចេញបុគ្គលិកបាន។') }
  if (typeof id !== 'string' || !uuid.test(id)) return { error: t('Invalid staff member.', 'បុគ្គលិកមិនត្រឹមត្រូវ។') }
  const { data, error } = await createAdminClient().from('admin_users').update({ sessions_revoked_at: new Date().toISOString() })
    .eq('id', id).eq('restaurant_id', actor.restaurantId).in('role', ['cashier', 'chef']).select('id').maybeSingle()
  if (error && revokeColumnMissing(error)) return { error: t('This isn’t available yet. Please contact support.', 'មុខងារនេះមិនទាន់អាចប្រើបានទេ។ សូមទាក់ទងផ្នែកជំនួយ។') }
  if (error || !data) return { error: t('Could not sign this person out. Please try again.', 'មិនអាចចាកចេញអ្នកនេះបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  return { success: t('Signed out on all their devices. They can sign in again with their password.', 'បានចាកចេញពីគ្រប់ឧបករណ៍របស់ពួកគេ។ ពួកគេអាចចូលវិញដោយប្រើពាក្យសម្ងាត់។') }
}

/**
 * The owner sets a new password for one of their cashiers or chefs who forgot theirs (there is no
 * email reset). The new password replaces the old one at once, which also signs that person out on
 * every device (lib/password-stamp.ts). The owner then tells them the new password in person or by
 * a private message.
 */
export async function resetMemberPassword(id: string, password: string, confirm: string): Promise<{ error?: string; success?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only the owner can reset staff passwords.', 'មានតែម្ចាស់ទេដែលអាចកំណត់ពាក្យសម្ងាត់បុគ្គលិកឡើងវិញបាន។') }
  if (typeof id !== 'string' || !uuid.test(id) || typeof password !== 'string' || typeof confirm !== 'string') return { error: t('Invalid staff member.', 'បុគ្គលិកមិនត្រឹមត្រូវ។') }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) return { error: t('Use a password of 8 to 72 characters.', 'សូមប្រើពាក្យសម្ងាត់ពី 8 ដល់ 72 តួអក្សរ។') }
  if (password !== confirm) return { error: t('The two passwords do not match.', 'ពាក្យសម្ងាត់ទាំងពីរមិនដូចគ្នាទេ។') }
  const password_hash = await bcrypt.hash(password, 10)
  const { data, error } = await createAdminClient().from('admin_users').update({ password_hash })
    .eq('id', id).eq('restaurant_id', actor.restaurantId).in('role', ['cashier', 'chef']).select('id').maybeSingle()
  if (error || !data) return { error: t('Could not change this password. Please try again.', 'មិនអាចប្តូរពាក្យសម្ងាត់នេះបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  return { success: t('Password changed. They are signed out everywhere; give them the new password privately.', 'បានប្តូរពាក្យសម្ងាត់។ ពួកគេត្រូវបានចាកចេញពីគ្រប់ទីកន្លែង។ សូមផ្តល់ពាក្យសម្ងាត់ថ្មីដល់ពួកគេដោយឯកជន។') }
}
