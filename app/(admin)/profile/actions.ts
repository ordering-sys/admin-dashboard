'use server'

import { revalidatePath } from 'next/cache'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { uploadMenuImage, discardMenuImage } from '@/lib/r2'

export type ProfileState = { message: string; success: boolean }

export async function updateProfile(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: 'Your session has expired. Please sign in again.', success: false }
  const value = formData.get('name')
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 200) return { message: 'Enter a name of up to 200 characters.', success: false }
  const { data, error } = await createAdminClient().from('admin_users').update({ name })
    .eq('id', actor.id).eq('restaurant_id', actor.restaurantId).eq('role', 'admin').select('id').maybeSingle()
  if (error || !data) return { message: 'Could not update your profile. Please try again.', success: false }
  revalidatePath('/profile')
  return { message: 'Your profile has been updated.', success: true }
}

export async function updateShopName(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: 'Admin access is required. Please sign in again.', success: false }
  const value = formData.get('shopName')
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 200) return { message: 'Enter a shop name of up to 200 characters.', success: false }
  const { data, error } = await createAdminClient().from('platform_restaurants').update({ name })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: 'Could not update the shop name. Please try again.', success: false }
  revalidatePath('/', 'layout')
  return { message: 'Shop name updated.', success: true }
}

/** Fetch the restaurant's current receipt QR URL (null if not set). */
export async function getReceiptQr(): Promise<{ url: string | null; error?: string }> {
  const actor = await getTenantActor(['admin', 'chef', 'cashier'])
  if (!actor) return { url: null, error: 'Not authorised.' }
  const { data, error } = await createAdminClient()
    .from('platform_restaurants')
    .select('receipt_qr_url')
    .eq('id', actor.restaurantId)
    .maybeSingle()
  if (error) return { url: null, error: 'Could not load QR settings.' }
  return { url: (data as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null }
}

/** Save or clear the receipt QR URL. Accepts a file upload or a plain URL. */
export async function updateReceiptQr(
  _state: ProfileState,
  formData: FormData,
): Promise<ProfileState> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: 'Admin access is required. Please sign in again.', success: false }

  let qrUrl = String(formData.get('qr_url') ?? '').trim()

  // Validate plain URL when provided
  if (qrUrl) {
    try {
      const parsed = new URL(qrUrl)
      if (parsed.protocol !== 'https:') throw new Error()
    } catch {
      return { message: 'QR image URL must be a valid HTTPS URL.', success: false }
    }
    if (qrUrl.length > 2048) return { message: 'URL is too long (max 2048 characters).', success: false }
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
        message:
          cause instanceof Error && cause.message.startsWith('Choose ')
            ? cause.message
            : 'Could not upload the QR image. Check the R2 configuration and try again.',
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
    return { message: 'Could not save the QR image. Please try again.', success: false }
  }

  revalidatePath('/profile')
  revalidatePath('/kds')
  return {
    message: qrUrl ? 'Receipt QR code updated.' : 'Receipt QR code removed.',
    success: true,
  }
}
