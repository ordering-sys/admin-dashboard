'use server'

import { revalidatePath } from 'next/cache'
import { requirePlatformOwner } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'
import { discardMenuImage, r2PublicBaseUrl } from '@/lib/r2'
import { ownedShopImageKey, SHOP_IMAGE_COLUMNS } from '@/lib/shop-images'
import type { FormState } from '@/lib/platform-schema'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const menuImageKey = /^menu-items\/[0-9a-f-]{36}\.(png|webp|jpg|jpeg)$/

/**
 * Permanently deletes a suspended shop's data (database/PLATFORM-OPS-SETUP.sql does the database
 * part in one transaction), then removes its uploaded photos. Payments and subscriptions stay as
 * billing records under a "Deleted shop" name. Owners only; the name must be typed to confirm.
 */
export async function deleteRestaurantData(id: string, _state: FormState, form: FormData): Promise<FormState> {
  const actor = await requirePlatformOwner()
  const t = await getT()
  const reason = String(form.get('reason') ?? '').trim()
  const confirmName = String(form.get('confirm_name') ?? '').trim()
  if (!uuid.test(id)) return { error: t('Invalid restaurant.', 'ភោជនីយដ្ឋានមិនត្រឹមត្រូវ។') }
  if (!reason || reason.length > 200) return { error: t('Enter a reason (up to 200 characters).', 'សូមបញ្ចូលមូលហេតុ (មិនលើសពី 200 តួអក្សរ)។') }
  const db = createAdminClient()

  // Photos to remove after the database part succeeds (it holds the only links to them).
  const base = r2PublicBaseUrl()
  const [{ data: shop }, { data: menu }] = await Promise.all([
    db.from('platform_restaurants').select(SHOP_IMAGE_COLUMNS.join(', ')).eq('id', id).maybeSingle(),
    db.from('menu_items').select('image_url').eq('restaurant_id', id).not('image_url', 'is', null).limit(5000),
  ])
  const shopKeys = SHOP_IMAGE_COLUMNS.map(column => ownedShopImageKey((shop as Record<string, string | null> | null)?.[column], base, id)).filter((key): key is string => !!key)
  const menuUrls = [...new Set(((menu ?? []) as { image_url: string }[]).map(row => row.image_url))]

  const { data, error } = await db.rpc('platform_delete_restaurant', { p_restaurant_id: id, p_actor: actor.id, p_confirm_name: confirmName, p_reason: reason })
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') return { error: t('Run database/PLATFORM-OPS-SETUP.sql in Supabase first.', 'សូមដំណើរការ database/PLATFORM-OPS-SETUP.sql ក្នុង Supabase ជាមុនសិន។') }
    const message = error.message ?? ''
    if (message.includes('Suspend the shop')) return { error: t('Suspend the shop first, then delete its data.', 'សូមផ្អាកហាងជាមុនសិន រួចលុបទិន្នន័យរបស់វា។') }
    if (message.includes('does not match')) return { error: t('The name you typed doesn’t match the shop’s name.', 'ឈ្មោះដែលអ្នកវាយមិនត្រូវនឹងឈ្មោះហាងទេ។') }
    if (message.includes('already deleted')) return { success: t('This shop’s data was already deleted.', 'ទិន្នន័យហាងនេះត្រូវបានលុបរួចហើយ។') }
    console.error('Shop delete failed:', message)
    return { error: t('Nothing was deleted: the database refused. Please try again or check the server log.', 'គ្មានអ្វីត្រូវបានលុបទេ៖ មូលដ្ឋានទិន្នន័យបានបដិសេធ។ សូមព្យាយាមម្តងទៀត ឬពិនិត្យកំណត់ហេតុម៉ាស៊ីនមេ។') }
  }

  // Photos: shop images live in the shop's own folder; a menu photo is removed only when no
  // other shop's menu still uses the same file. Failures here leave a file, never break the delete.
  let photos = 0
  if (base) {
    const prefix = `${base.replace(/\/+$/, '')}/`
    const stillUsed = menuUrls.length
      ? new Set(((await db.from('menu_items').select('image_url').in('image_url', menuUrls)).data ?? []).map(row => (row as { image_url: string }).image_url))
      : new Set<string>()
    const menuKeys = menuUrls.filter(url => url.startsWith(prefix) && !stillUsed.has(url)).map(url => url.slice(prefix.length)).filter(key => menuImageKey.test(key))
    const results = await Promise.allSettled([...shopKeys, ...menuKeys].map(key => discardMenuImage(key)))
    photos = results.filter(result => result.status === 'fulfilled').length
  }

  const result = data as { rows_deleted?: number; accounts_deleted?: number } | null
  revalidatePath('/platform', 'layout')
  return { success: t(
    `Deleted: ${result?.rows_deleted ?? 0} records, ${result?.accounts_deleted ?? 0} accounts and ${photos} photo(s). Payments are kept as billing records.`,
    `បានលុប៖ កំណត់ត្រា ${result?.rows_deleted ?? 0} គណនី ${result?.accounts_deleted ?? 0} និងរូបភាព ${photos}។ ការបង់ប្រាក់ត្រូវបានរក្សាទុកជាកំណត់ត្រាវិក្កយបត្រ។`) }
}
