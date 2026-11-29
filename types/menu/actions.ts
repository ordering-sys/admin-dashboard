'use server'

import { isSugarSchemaUnavailable, parseSugarSettings } from '@/lib/sugar'
import { revalidatePath } from 'next/cache'
import { getTenantActor, tenantData } from '@/lib/tenant'
import { uploadMenuImage, discardMenuImage } from '@/lib/r2'
import { getT } from '@/lib/i18n-server'
import { localizedText } from '@/lib/i18n'
import { canonicalCategory } from '@/lib/category'

export async function saveMenuItem(id: string | null, form: FormData) {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only restaurant admins can manage menu items.', 'មានតែអ្នកគ្រប់គ្រងភោជនីយដ្ឋានទេ ដែលអាចគ្រប់គ្រងមុខម្ហូបបាន។') }
  const db = tenantData(actor)
  if (id !== null) {
    if (typeof id !== 'string' || !id) return { error: t('Invalid menu item.', 'មុខម្ហូបមិនត្រឹមត្រូវ។') }
    const { data, error } = await db.legacyMenu().eq('id', id).maybeSingle()
    if (error || !data) return { error: t('Menu item not found.', 'រកមិនឃើញមុខម្ហូប។') }
  }

  const name_en = String(form.get('name_en') ?? '').trim()
  const name_km = String(form.get('name_km') ?? '').trim()
  let category = String(form.get('category') ?? '').trim()
  const description = String(form.get('description') ?? '').trim()
  let image_url = String(form.get('image_url') ?? '').trim()
  const rawPrice = String(form.get('price') ?? '').trim()
  const price = Number(rawPrice)
  if (!name_en || !name_km || !category) return { error: t('English name, Khmer name, and category are required.', 'ត្រូវការឈ្មោះអង់គ្លេស ឈ្មោះខ្មែរ និងប្រភេទ។') }
  if (name_en.length > 200 || name_km.length > 200 || category.length > 100 || description.length > 2000 || image_url.length > 2048) {
    return { error: t('One or more fields exceed the allowed length.', 'វាលមួយ ឬច្រើនវែងលើសកំណត់។') }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(rawPrice) || !Number.isFinite(price) || price < 0 || price > 999999.99) {
    return { error: t('Enter a price between 0 and 999999.99 with at most two decimal places.', 'សូមបញ្ចូលតម្លៃចន្លោះ 0 ដល់ 999999.99 ដែលមានខ្ទង់ទសភាគមិនលើសពីពីរ។') }
  }
  if (image_url) {
    try {
      if (!['https:', 'http:'].includes(new URL(image_url).protocol)) throw new Error()
    } catch {
      return { error: t('Image URL must be a valid HTTP or HTTPS URL.', 'URL រូបភាពត្រូវតែជា URL HTTP ឬ HTTPS ត្រឹមត្រូវ។') }
    }
  }
  // One spelling per category: reuse an existing one that matches ignoring case ("drink" → "Drink").
  // The item being edited is left out, so it can fix its own category's spelling.
  const requestedKm = String(form.get('category_km') ?? '').trim()
  if (requestedKm.length > 100) return { error: t('The Khmer category name is too long (100 characters at most).', 'ឈ្មោះប្រភេទជាភាសាខ្មែរវែងពេក (យ៉ាងច្រើន 100 តួអក្សរ)។') }
  const [{ data: others, error: categoriesError }, khmerNames] = await Promise.all([db.legacyMenu().limit(1000), db.categoryNames().limit(1000)])
  if (categoriesError) return { error: t('Could not check menu categories. Please try again.', 'មិនអាចពិនិត្យប្រភេទម៉ឺនុយបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  // Without the category_km column (MENU-CATEGORY-KHMER-SETUP.sql not applied) only English is saved.
  const khmerReady = !khmerNames.error
  if (!khmerReady && requestedKm) return { error: t('Khmer category names need a database update. Run database/MENU-CATEGORY-KHMER-SETUP.sql in Supabase, or leave the Khmer category empty.', 'ឈ្មោះប្រភេទជាភាសាខ្មែរត្រូវការការធ្វើបច្ចុប្បន្នភាពមូលដ្ឋានទិន្នន័យ។ សូមដំណើរការ database/MENU-CATEGORY-KHMER-SETUP.sql នៅក្នុង Supabase ឬទុកប្រភេទជាភាសាខ្មែរឱ្យទទេ។') }
  const khmerById = new Map((khmerNames.data ?? []).map(row => [row.id, row.category_km as string | null]))
  const names = canonicalCategory(category, requestedKm, (others ?? []).filter(item => item.id !== id)
    .map(item => ({ category: String(item.category), category_km: khmerById.get(item.id) ?? null })))
  category = names.category
  let sugar: ReturnType<typeof parseSugarSettings>
  try { sugar = parseSugarSettings(form) }
  catch (error) { const text = localizedText(error); return { error: text ? t(text) : t('Invalid sugar options.', 'ជម្រើសស្ករមិនត្រឹមត្រូវ។') } }
  const file = form.get('image')
  let uploadedKey: string | undefined
  if (file instanceof File && file.size > 0) {
    try {
      const uploaded = await uploadMenuImage(file)
      uploadedKey = uploaded.key
      image_url = uploaded.url
    } catch (cause) {
      console.error('Menu image upload failed:', cause)
      const text = localizedText(cause)
      return { error: text ? t(text) : t('Could not upload the image. Check the R2 configuration and try again.', 'មិនអាចផ្ទុករូបភាពឡើងបានទេ។ សូមពិនិត្យការកំណត់ R2 ហើយព្យាយាមម្តងទៀត។') }
    }
  }
  const values = { ...sugar, name_en, name_km, category, ...(khmerReady ? { category_km: names.category_km } : {}), description, image_url, price, available: form.get('available') === 'on' }
  try {
    const query = id ? db.updateMenu(id, values) : db.insertMenu(values)
    let { data, error } = await query.select('id').maybeSingle()
    if (isSugarSchemaUnavailable(error)) {
      if (sugar.sugar_levels.length) {
        if (uploadedKey) {
          try { await discardMenuImage(uploadedKey) } catch (cleanupError) { console.error('Menu image cleanup failed:', cleanupError) }
        }
        return { error: t('The database is missing sugar-level columns. Run SUGAR-LEVEL-SETUP.sql in the shared Supabase SQL Editor, then try again.', 'មូលដ្ឋានទិន្នន័យខ្វះជួរឈរកម្រិតស្ករ។ សូមដំណើរការ SUGAR-LEVEL-SETUP.sql នៅក្នុង Supabase SQL Editor រួចព្យាយាមម្តងទៀត។') }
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
      return { error: t('Sugar settings are invalid. Choose allowed sugar levels and a default level from that list, then try again.', 'ការកំណត់ស្ករមិនត្រឹមត្រូវ។ សូមជ្រើសរើសកម្រិតស្ករដែលអនុញ្ញាត និងកម្រិតលំនាំដើមពីបញ្ជីនោះ រួចព្យាយាមម្តងទៀត។') }
    }
    if (message.includes('Menu item no longer exists')) {
      return { error: t('This menu item could not be updated because it no longer exists. Refresh the menu and try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពមុខម្ហូបនេះបានទេ ព្រោះវាលែងមានហើយ។ សូមផ្ទុកម៉ឺនុយឡើងវិញ រួចព្យាយាមម្តងទៀត។') }
    }
    return {
      error: message
        ? t(`Could not save the menu item: ${message}`, `មិនអាចរក្សាទុកមុខម្ហូបបានទេ៖ ${message}`)
        : t('Could not save the menu item. Refresh and try again.', 'មិនអាចរក្សាទុកមុខម្ហូបបានទេ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។'),
    }
  }
  // Keep one Khmer name per category: give the whole category the name just saved.
  if (khmerReady) {
    const { error: renameError } = await db.setCategoryKm(category, names.category_km)
    if (renameError) console.error('Category Khmer name sync failed:', renameError)
  }
  revalidatePath('/menu')
  return { success: true }
}

export async function deleteMenuItem(id: string) {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only restaurant admins can manage menu items.', 'មានតែអ្នកគ្រប់គ្រងភោជនីយដ្ឋានទេ ដែលអាចគ្រប់គ្រងមុខម្ហូបបាន។') }
  if (typeof id !== 'string' || !id) return { error: t('Invalid menu item.', 'មុខម្ហូបមិនត្រឹមត្រូវ។') }
  const { data, error } = await tenantData(actor).deleteMenu(id).select('id').maybeSingle()
  if (error) {
    console.error('Menu delete failed:', error)
    return { error: t('Could not delete this item. If it is used by orders, mark it unavailable instead.', 'មិនអាចលុបមុខម្ហូបនេះបានទេ។ ប្រសិនបើវាត្រូវបានប្រើក្នុងការកុម្ម៉ង់ សូមកំណត់វាជាអស់ពីលក់ជំនួសវិញ។') }
  }
  if (!data) return { error: t('This item no longer exists. Refresh the page.', 'មុខម្ហូបនេះលែងមានហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។') }
  revalidatePath('/menu')
  return { success: true }
}

export async function setMenuAvailability(id: string, available: boolean) {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only restaurant admins can manage menu items.', 'មានតែអ្នកគ្រប់គ្រងភោជនីយដ្ឋានទេ ដែលអាចគ្រប់គ្រងមុខម្ហូបបាន។') }
  if (typeof id !== 'string' || !id) return { error: t('Invalid menu item.', 'មុខម្ហូបមិនត្រឹមត្រូវ។') }
  if (typeof available !== 'boolean') return { error: t('Invalid availability.', 'ស្ថានភាពលក់មិនត្រឹមត្រូវ។') }
  const { data, error } = await tenantData(actor).updateMenu(id, { available }).select('id').maybeSingle()
  if (error) {
    console.error('Menu availability update failed:', error)
    return { error: t('Could not update availability. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពស្ថានភាពលក់បានទេ។ សូមព្យាយាមម្តងទៀត។') }
  }
  if (!data) return { error: t('This item no longer exists. Refresh the page.', 'មុខម្ហូបនេះលែងមានហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។') }
  revalidatePath('/menu')
  return { success: true }
}
