'use server'

import { isSugarSchemaUnavailable, parseSugarSettings } from '@/lib/sugar'
import { revalidatePath } from 'next/cache'
import { getTenantActor, tenantData } from '@/lib/tenant'
import { uploadMenuImage, discardMenuImage } from '@/lib/r2'

export async function saveMenuItem(id: string | null, form: FormData) {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: 'Only restaurant admins can manage menu items.' }
  const db = tenantData(actor)
  if (id !== null) {
    if (typeof id !== 'string' || !id) return { error: 'Invalid menu item.' }
    const { data, error } = await db.legacyMenu().eq('id', id).maybeSingle()
    if (error || !data) return { error: 'Menu item not found.' }
  }

  const name_en = String(form.get('name_en') ?? '').trim()
  const name_km = String(form.get('name_km') ?? '').trim()
  const category = String(form.get('category') ?? '').trim()
  const description = String(form.get('description') ?? '').trim()
  let image_url = String(form.get('image_url') ?? '').trim()
  const rawPrice = String(form.get('price') ?? '').trim()
  const price = Number(rawPrice)
  if (!name_en || !name_km || !category) return { error: 'English name, Khmer name, and category are required.' }
  if (name_en.length > 200 || name_km.length > 200 || category.length > 100 || description.length > 2000 || image_url.length > 2048) {
    return { error: 'One or more fields exceed the allowed length.' }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(rawPrice) || !Number.isFinite(price) || price < 0 || price > 999999.99) {
    return { error: 'Enter a price between 0 and 999999.99 with at most two decimal places.' }
  }
  if (image_url) {
    try {
      if (!['https:', 'http:'].includes(new URL(image_url).protocol)) throw new Error()
    } catch {
      return { error: 'Image URL must be a valid HTTP or HTTPS URL.' }
    }
  }
  let sugar: ReturnType<typeof parseSugarSettings>
  try { sugar = parseSugarSettings(form, category) }
  catch (error) { return { error: error instanceof Error ? error.message : 'Invalid sugar options.' } }
  const file = form.get('image')
  let uploadedKey: string | undefined
  if (file instanceof File && file.size > 0) {
    try {
      const uploaded = await uploadMenuImage(file)
      uploadedKey = uploaded.key
      image_url = uploaded.url
    } catch (cause) {
      console.error('Menu image upload failed:', cause)
      return { error: cause instanceof Error && (cause.message.startsWith('Choose ') || cause.message.startsWith('Image uploads are not configured.')) ? cause.message : 'Could not upload the image. Check the R2 configuration and try again.' }
    }
  }
  const values = { ...sugar, name_en, name_km, category, description, image_url, price, available: form.get('available') === 'on' }
  try {
    const query = id ? db.updateMenu(id, values) : db.insertMenu(values)
    let { data, error } = await query.select('id').maybeSingle()
    if (isSugarSchemaUnavailable(error)) {
      if (sugar.sugar_levels.length) {
        if (uploadedKey) {
          try { await discardMenuImage(uploadedKey) } catch (cleanupError) { console.error('Menu image cleanup failed:', cleanupError) }
        }
        return { error: 'The database is missing sugar-level columns. Run SUGAR-LEVEL-SETUP.sql in the shared Supabase SQL Editor, then try again.' }
      }
      const legacyValues = Object.fromEntries(Object.entries(values).filter(([key]) =>
        key !== 'sugar_levels' && key !== 'default_sugar_level'
      ))
      const fallbackQuery = id ? db.updateMenu(id, legacyValues) : db.insertMenu(legacyValues)
      const fallbackResult = await fallbackQuery.select('id').maybeSingle()
      data = fallbackResult.data
      error = fallbackResult.error
    }
    if (error) throw error
    if (!data) throw new Error('Menu item no longer exists')
  } catch (cause) {
    console.error('Menu save failed:', cause)
    if (uploadedKey) {
      try { await discardMenuImage(uploadedKey) } catch (cleanupError) { console.error('Menu image cleanup failed:', cleanupError) }
    }
    const message = cause instanceof Error ? cause.message : ''
    if (message.includes('menu_items_sugar_values_check') || message.includes('menu_items_sugar_check')) {
      return { error: 'Sugar settings are invalid. Choose allowed sugar levels and a default level from that list, then try again.' }
    }
    if (message.includes('Menu item no longer exists')) {
      return { error: 'This menu item could not be updated because it no longer exists. Refresh the menu and try again.' }
    }
    return {
      error: message
        ? `Could not save the menu item: ${message}`
        : 'Could not save the menu item. Refresh and try again.',
    }
  }
  revalidatePath('/menu')
  return { success: true }
}

export async function deleteMenuItem(id: string) {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: 'Only restaurant admins can manage menu items.' }
  if (typeof id !== 'string' || !id) return { error: 'Invalid menu item.' }
  const { data, error } = await tenantData(actor).deleteMenu(id).select('id').maybeSingle()
  if (error) {
    console.error('Menu delete failed:', error)
    return { error: 'Could not delete this item. If it is used by orders, mark it unavailable instead.' }
  }
  if (!data) return { error: 'This item no longer exists. Refresh the page.' }
  revalidatePath('/menu')
  return { success: true }
}

export async function setMenuAvailability(id: string, available: boolean) {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: 'Only restaurant admins can manage menu items.' }
  if (typeof id !== 'string' || !id) return { error: 'Invalid menu item.' }
  if (typeof available !== 'boolean') return { error: 'Invalid availability.' }
  const { data, error } = await tenantData(actor).updateMenu(id, { available }).select('id').maybeSingle()
  if (error) {
    console.error('Menu availability update failed:', error)
    return { error: 'Could not update availability. Please try again.' }
  }
  if (!data) return { error: 'This item no longer exists. Refresh the page.' }
  revalidatePath('/menu')
  return { success: true }
}

