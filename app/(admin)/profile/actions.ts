'use server'

import { revalidatePath } from 'next/cache'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { uploadMenuImage, discardMenuImage } from '@/lib/r2'
import { getT } from '@/lib/i18n-server'
import { localizedText } from '@/lib/i18n'
import { parseReceiptSettings, type ReceiptSettings } from '@/lib/receipt'
import { keepThisSessionAfter, revokeColumnMissing } from '@/lib/session-revoke'

export type ProfileState = { message: string; success: boolean }

export async function updateProfile(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Your session has expired. Please sign in again.', 'វគ្គរបស់អ្នកបានផុតកំណត់។ សូមចូលម្តងទៀត។'), success: false }
  const value = formData.get('name')
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 200) return { message: t('Enter a name of up to 200 characters.', 'សូមបញ្ចូលឈ្មោះមិនលើសពី 200 តួអក្សរ។'), success: false }
  const { data, error } = await createAdminClient().from('admin_users').update({ name })
    .eq('id', actor.id).eq('restaurant_id', actor.restaurantId).eq('role', 'admin').select('id').maybeSingle()
  if (error || !data) return { message: t('Could not update your profile. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពប្រវត្តិរូបរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។'), success: false }
  revalidatePath('/profile')
  return { message: t('Your profile has been updated.', 'ប្រវត្តិរូបរបស់អ្នកត្រូវបានធ្វើបច្ចុប្បន្នភាព។'), success: true }
}

export async function updateShopName(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }
  const value = formData.get('shopName')
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 200) return { message: t('Enter a shop name of up to 200 characters.', 'សូមបញ្ចូលឈ្មោះហាងមិនលើសពី 200 តួអក្សរ។'), success: false }
  const { data, error } = await createAdminClient().from('platform_restaurants').update({ name })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: t('Could not update the shop name. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពឈ្មោះហាងបានទេ។ សូមព្យាយាមម្តងទៀត។'), success: false }
  revalidatePath('/', 'layout')
  return { message: t('Shop name updated.', 'បានធ្វើបច្ចុប្បន្នភាពឈ្មោះហាង។'), success: true }
}

/**
 * Save the receipt design. `settings` is the form's JSON; every field is checked again here.
 * A chosen `logo_file` replaces the logo; `remove_logo=1` clears it.
 */
export async function updateReceiptDesign(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }

  const rawSettings = formData.get('settings')
  let parsed: unknown
  try {
    parsed = typeof rawSettings === 'string' && rawSettings.length <= 16_384 ? JSON.parse(rawSettings) : null
  } catch {
    parsed = null
  }
  if (!parsed || typeof parsed !== 'object') return { message: t('Could not read the receipt design. Refresh and try again.', 'មិនអាចអានការរចនាវិក្កយបត្របានទេ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។'), success: false }
  const settings = parseReceiptSettings(parsed)

  const update: { receipt_settings: ReceiptSettings; receipt_logo_url?: string | null } = { receipt_settings: settings }
  const file = formData.get('logo_file')
  let uploadedKey: string | undefined
  if (file instanceof File && file.size > 0) {
    try {
      const uploaded = await uploadMenuImage(file)
      uploadedKey = uploaded.key
      update.receipt_logo_url = uploaded.url
    } catch (cause) {
      const text = localizedText(cause)
      return { message: text ? t(text) : t('Could not upload the logo. Please try again.', 'មិនអាចផ្ទុកឡូហ្គោឡើងបានទេ។ សូមព្យាយាមម្តងទៀត។'), success: false }
    }
  } else if (formData.get('remove_logo') === '1') {
    update.receipt_logo_url = null
  }

  const { data, error } = await createAdminClient().from('platform_restaurants').update(update)
    .eq('id', actor.restaurantId).eq('status', 'active').select('id').maybeSingle()
  if (error || !data) {
    if (uploadedKey) {
      try { await discardMenuImage(uploadedKey) } catch { /* cleanup best-effort */ }
    }
    return {
      message: error?.code === '42703'
        ? t('Receipt design is not set up yet. Apply RECEIPT-DESIGN-SETUP.sql and try again.', 'ការរចនាវិក្កយបត្រមិនទាន់បានរៀបចំទេ។ សូមអនុវត្ត RECEIPT-DESIGN-SETUP.sql ហើយព្យាយាមម្តងទៀត។')
        : t('Could not save the receipt design. Please try again.', 'មិនអាចរក្សាទុកការរចនាវិក្កយបត្របានទេ។ សូមព្យាយាមម្តងទៀត។'),
      success: false,
    }
  }

  revalidatePath('/profile')
  revalidatePath('/kds')
  return { message: t('Receipt design saved.', 'បានរក្សាទុកការរចនាវិក្កយបត្រ។'), success: true }
}

/** Fetch the restaurant's current receipt QR URL (null if not set). */
export async function getReceiptQr(): Promise<{ url: string | null; error?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'chef', 'cashier'], { read: true })
  if (!actor) return { url: null, error: t('Not authorised.', 'គ្មានសិទ្ធិ។') }
  const { data, error } = await createAdminClient()
    .from('platform_restaurants')
    .select('receipt_qr_url')
    .eq('id', actor.restaurantId)
    .maybeSingle()
  if (error) return { url: null, error: t('Could not load QR settings.', 'មិនអាចផ្ទុកការកំណត់ QR បានទេ។') }
  return { url: (data as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null }
}

/** Save or clear the receipt QR URL. Accepts a file upload or a plain URL. */
export async function updateReceiptQr(
  _state: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Admin access is required. Please sign in again.', 'ត្រូវការសិទ្ធិអ្នកគ្រប់គ្រង។ សូមចូលម្តងទៀត។'), success: false }

  let qrUrl = String(formData.get('qr_url') ?? '').trim()

  // Validate plain URL when provided
  if (qrUrl) {
    try {
      const parsed = new URL(qrUrl)
      if (parsed.protocol !== 'https:') throw new Error()
    } catch {
      return { message: t('QR image URL must be a valid HTTPS URL.', 'URL រូបភាព QR ត្រូវតែជា URL HTTPS ត្រឹមត្រូវ។'), success: false }
    }
    if (qrUrl.length > 2048) return { message: t('URL is too long (max 2048 characters).', 'URL វែងពេក (អតិបរមា 2048 តួអក្សរ)។'), success: false }
  }

  // File upload takes priority over a typed URL
  const file = formData.get('qr_file')
  let uploadedKey: string | undefined
  if (file instanceof File && file.size > 0) {
    try {
      const uploaded = await uploadMenuImage(file)
      uploadedKey = uploaded.key
      qrUrl = uploaded.url
    } catch (cause) {
      return {
        message: localizedText(cause)
          ? t(localizedText(cause)!)
          : t('Could not upload the QR image. Check the R2 configuration and try again.', 'មិនអាចផ្ទុករូបភាព QR ឡើងបានទេ។ សូមពិនិត្យការកំណត់ R2 ហើយព្យាយាមម្តងទៀត។'),
        success: false,
      }
    }
  }

  const { error } = await createAdminClient()
    .from('platform_restaurants')
    .update({ receipt_qr_url: qrUrl || null })
    .eq('id', actor.restaurantId)
    .eq('status', 'active')

  if (error) {
    if (uploadedKey) {
      try { await discardMenuImage(uploadedKey) } catch { /* cleanup best-effort */ }
    }
    return { message: t('Could not save the QR image. Please try again.', 'មិនអាចរក្សាទុករូបភាព QR បានទេ។ សូមព្យាយាមម្តងទៀត។'), success: false }
  }

  revalidatePath('/profile')
  revalidatePath('/kds')
  return {
    message: qrUrl ? t('Receipt QR code updated.', 'បានធ្វើបច្ចុប្បន្នភាពកូដ QR វិក្កយបត្រ។') : t('Receipt QR code removed.', 'បានដកកូដ QR វិក្កយបត្រចេញ។'),
    success: true,
  }
}
/**
 * Signs the owner out on every other phone and computer (a lost phone, a borrowed computer).
 * The device in use stays signed in; the password doesn't change. Needs FORCE-SIGNOUT-SETUP.sql.
 */
export async function signOutOtherDevices(): Promise<ProfileState> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: t('Not authorised.', 'គ្មានសិទ្ធិ។'), success: false }
  const now = Date.now()
  const { data, error } = await createAdminClient().from('admin_users').update({ sessions_revoked_at: new Date(now).toISOString() })
    .eq('id', actor.id).eq('restaurant_id', actor.restaurantId).select('id').maybeSingle()
  if (error || !data) {
    return { message: error && revokeColumnMissing(error)
      ? t('This isn’t available yet. Please contact support.', 'មុខងារនេះមិនទាន់អាចប្រើបានទេ។ សូមទាក់ទងផ្នែកជំនួយ។')
      : t('Could not sign out your other devices. Please try again.', 'មិនអាចចាកចេញពីឧបករណ៍ផ្សេងទៀតរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។'), success: false }
  }
  const kept = await keepThisSessionAfter(now, actor.id)
  return kept
    ? { message: t('Signed out on all your other devices. This one stays signed in.', 'បានចាកចេញពីឧបករណ៍ផ្សេងទៀតទាំងអស់។ ឧបករណ៍នេះនៅតែបានចូល។'), success: true }
    : { message: t('Signed out on all devices, this one included. Please sign in again.', 'បានចាកចេញពីគ្រប់ឧបករណ៍ រួមទាំងឧបករណ៍នេះ។ សូមចូលម្តងទៀត។'), success: true }
}
