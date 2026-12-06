import 'server-only'
import { getCurrentUser, getViewAsUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import type { Role } from '@/lib/roles'

export type TenantActor = { id: string; role: Role; restaurantId: string }

/**
 * The signed-in shop account allowed to act. Pass { read: true } only from actions that load data
 * and change nothing: those also serve a super admin viewing a shop (lib/view-as.ts). Every other
 * call refuses that view, which is what keeps it read-only.
 */
export async function getTenantActor(roles: readonly Role[], options: { read?: boolean } = {}): Promise<TenantActor | null> {
  const signedIn = await getCurrentUser()
  const user = signedIn?.role === 'super_admin' && options.read ? await getViewAsUser(signedIn.id) : signedIn
  if (!user || !user.restaurantId || user.role === 'super_admin' || !roles.includes(user.role)) return null
  return { id: user.id, role: user.role, restaurantId: user.restaurantId }
}

// The tenant ID comes exclusively from the current database-backed account.
// Keep all service-role operational access in this module and tenant actions.
export function tenantData(actor: TenantActor) {
  const db = createAdminClient()
  return {
    menu: () => db.from('menu_items').select('id, name_en, name_km, description, price, category, image_url, available, sugar_levels, default_sugar_level').eq('restaurant_id', actor.restaurantId),
    // Read separately so menus still load before MENU-CATEGORY-KHMER-SETUP.sql adds the column.
    categoryNames: () => db.from('menu_items').select('id, category_km').eq('restaurant_id', actor.restaurantId),
    legacyMenu: () => db.from('menu_items').select('id, name_en, name_km, description, price, category, image_url, available').eq('restaurant_id', actor.restaurantId),
    tables: () => db.from('tables').select('id, number, token, active, latitude, longitude, radius_meters').eq('restaurant_id', actor.restaurantId),
    orders: () => db.from('orders').select('id, table_id, items, total, status, created_at, updated_at').eq('restaurant_id', actor.restaurantId),
    staff: () => db.from('admin_users').select('id, name, email, role, active').eq('restaurant_id', actor.restaurantId).neq('role', 'super_admin'),
    // Plan limits count active tables and enabled accounts (owner included).
    activeTableCount: () => db.from('tables').select('id', { count: 'exact', head: true }).eq('restaurant_id', actor.restaurantId).eq('active', true),
    activeStaffCount: () => db.from('admin_users').select('id', { count: 'exact', head: true }).eq('restaurant_id', actor.restaurantId).neq('role', 'super_admin').not('active', 'is', false),
    insertMenu: (values: Record<string, unknown>) => db.from('menu_items').insert({ ...values, restaurant_id: actor.restaurantId }),
    updateMenu: (id: string, values: Record<string, unknown>) => db.from('menu_items').update(values).eq('restaurant_id', actor.restaurantId).eq('id', id),
    // Sets the Khmer name on every item of a category (matched ignoring case, LIKE wildcards escaped).
    setCategoryKm: (category: string, km: string | null) => db.from('menu_items').update({ category_km: km }).eq('restaurant_id', actor.restaurantId).ilike('category', category.replace(/[\\%_]/g, char => `\\${char}`)),
    deleteMenu: (id: string) => db.from('menu_items').delete().eq('restaurant_id', actor.restaurantId).eq('id', id),
    insertTable: (values: Record<string, unknown>) => db.from('tables').insert({ ...values, restaurant_id: actor.restaurantId }),
    updateTable: (id: string, values: Record<string, unknown>) => db.from('tables').update(values).eq('restaurant_id', actor.restaurantId).eq('id', id),
    deleteTable: (id: string) => db.from('tables').delete().eq('restaurant_id', actor.restaurantId).eq('id', id),
    updateOrder: (id: string, values: Record<string, unknown>) => db.from('orders').update(values).eq('restaurant_id', actor.restaurantId).eq('id', id),
  }
}
