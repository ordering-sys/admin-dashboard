'use server'

import bcrypt from 'bcryptjs'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { getAuthenticatedUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'
import { keepThisSessionForPassword } from '@/lib/session-revoke'

export type WelcomeState = { error?: string }

/**
 * The owner's first step after the platform owner gave them a temporary password: they prove
 * they know it, choose their own, and confirm the shop name. Then the dashboard opens.
 */
export async function completeWelcome(_state: WelcomeState, form: FormData): Promise<WelcomeState> {
  const t = await getT()
  const user = await getAuthenticatedUser()
  if (!user || user.role !== 'admin' || !user.restaurantId || user.viewOnly) return { error: t('Please sign in again.', 'សូមចូលម្តងទៀត។') }
  const current = String(form.get('current_password') ?? '')
  const password = String(form.get('password') ?? '')
  const confirm = String(form.get('confirm_password') ?? '')
  const shopName = String(form.get('shop_name') ?? '').trim()
  if (!current) return { error: t('Enter the temporary password you were given.', 'សូមបញ្ចូលពាក្យសម្ងាត់បណ្តោះអាសន្នដែលអ្នកបានទទួល។') }
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) return { error: t('Use a new password of 8 to 72 characters.', 'សូមប្រើពាក្យសម្ងាត់ថ្មីពី 8 ដល់ 72 តួអក្សរ។') }
  if (password !== confirm) return { error: t('The new passwords do not match.', 'ពាក្យសម្ងាត់ថ្មីទាំងពីរមិនដូចគ្នាទេ។') }
  if (password === current) return { error: t('Choose a password different from the temporary one.', 'សូមជ្រើសពាក្យសម្ងាត់ខុសពីពាក្យសម្ងាត់បណ្តោះអាសន្ន។') }
  if (!shopName || shopName.length > 200) return { error: t('Enter a shop name of up to 200 characters.', 'សូមបញ្ចូលឈ្មោះហាងមិនលើសពី 200 តួអក្សរ។') }

  const db = createAdminClient()
  const { data: me } = await db.from('admin_users').select('password_hash').eq('id', user.id).eq('role', 'admin').maybeSingle()
  if (!me?.password_hash || !await bcrypt.compare(current, String(me.password_hash))) return { error: t('The temporary password is not correct.', 'ពាក្យសម្ងាត់បណ្តោះអាសន្នមិនត្រឹមត្រូវទេ។') }

  const password_hash = await bcrypt.hash(password, 10)
  const { data: saved, error } = await db.from('admin_users').update({ password_hash, must_change_password: false })
    .eq('id', user.id).eq('restaurant_id', user.restaurantId).eq('role', 'admin').select('id').maybeSingle()
  if (error || !saved) {
    console.error('Welcome password not saved:', error?.message)
    return { error: t('Could not save your password. Please try again.', 'មិនអាចរក្សាទុកពាក្យសម្ងាត់របស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  // The old password's sessions end now; this browser is moved onto the new password.
  await keepThisSessionForPassword(password_hash, user.id)
  if (shopName !== user.restaurantName) {
    const { error: nameError } = await db.from('platform_restaurants').update({ name: shopName }).eq('id', user.restaurantId).eq('status', 'active')
    if (nameError) console.error('Welcome shop name not saved:', nameError.message)
  }
  revalidatePath('/', 'layout')
  redirect('/dashboard')
}
