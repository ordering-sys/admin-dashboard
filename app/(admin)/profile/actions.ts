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

export async function updatePublicShopInfo(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: 'Admin access is required. Please sign in again.', success: false }

  const fields = {
    public_description: 2000,
    public_about_quote: 300,
    public_address: 500,
    public_phone: 50,
    public_email: 254,
    public_hours: 500,
  } as const
  const values: Record<string, string | null> = {}
  for (const [field, max] of Object.entries(fields)) {
    const input = formData.get(field)
    if (typeof input !== 'string') return { message: 'Invalid shop information. Please refresh and try again.', success: false }
    const value = input.trim()
    if (value.length > max) return { message: `${field.replaceAll('_', ' ')} is too long.`, success: false }
    values[field] = value || null
  }
  if (values.public_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.public_email)) {
    return { message: 'Enter a valid public email address.', success: false }
  }
  if (values.public_phone && !/^[+\d ()-]+$/.test(values.public_phone)) {
    return { message: 'Enter a valid public phone number.', success: false }
  }
  const { data, error } = await createAdminClient().from('platform_restaurants').update(values)
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: 'Could not save shop information. Check that the public profile database setup has been applied.', success: false }
  revalidatePath('/profile')
  return { message: 'Public shop information saved.', success: true }
}

export async function updatePublicAppearance(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: 'Admin access is required. Please sign in again.', success: false }
  const accent = formData.get('public_accent_color')
  const glass = formData.get('public_glass_color')
  if (typeof accent !== 'string' || typeof glass !== 'string') return { message: 'Choose valid colors.', success: false }
  const valid = (value: string) => value === '' || /^#[0-9a-fA-F]{6}$/.test(value)
  if (!valid(accent) || !valid(glass)) return { message: 'Choose valid six-digit hex colors.', success: false }
  const { data, error } = await createAdminClient().from('platform_restaurants')
    .update({ public_accent_color: accent || null, public_glass_color: glass || null })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: 'Could not save colors. Check that the appearance database setup has been applied.', success: false }
  revalidatePath('/profile')
  return { message: 'Guest website colors saved.', success: true }
}

export async function updateSeasonalTemplate(_state: ProfileState, formData: FormData): Promise<ProfileState> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { message: 'Admin access is required. Please sign in again.', success: false }
  const key = formData.get('template_key')
  const mode = formData.get('template_mode')
  const startsAt = formData.get('starts_at')
  const endsAt = formData.get('ends_at')
  const allowed = ['christmas', 'khmer_new_year', 'chinese_new_year', 'new_year', 'water_festival']
  if (typeof key !== 'string' || (key !== '' && !allowed.includes(key)) || (mode !== 'manual' && mode !== 'scheduled')) return { message: 'Choose a valid template.', success: false }
  if (typeof startsAt !== 'string' || typeof endsAt !== 'string') return { message: 'Choose valid schedule dates.', success: false }
  let start: string | null = null
  let end: string | null = null
  if (key && mode === 'scheduled') {
    const startMs = Date.parse(startsAt)
    const endMs = Date.parse(endsAt)
    if (!startsAt || !endsAt || !Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs >= endMs || endMs <= Date.now()) {
      return { message: 'Choose a start and a later end time in the future.', success: false }
    }
    start = new Date(startMs).toISOString()
    end = new Date(endMs).toISOString()
  }
  const { data, error } = await createAdminClient().from('platform_restaurants')
    .update({ public_template_key: key || null, public_template_starts_at: start, public_template_ends_at: end })
    .eq('id', actor.restaurantId).eq('status', 'active').eq('operations_enabled', true).select('id').maybeSingle()
  if (error || !data) return { message: 'Could not save template. Apply SEASONAL-TEMPLATE-SETUP.sql and try again.', success: false }
  revalidatePath('/profile')
  return { message: key ? 'Seasonal template saved.' : 'Normal website appearance restored.', success: true }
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
