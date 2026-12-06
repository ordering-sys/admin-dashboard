import { redirect } from 'next/navigation'
import { requireRestaurantUser } from '@/lib/current-user'
import { tenantData } from '@/lib/tenant'
import type { MenuItem } from '@/lib/types'
import MenuClient from '@/components/Menu/MenuClient';
import { isSugarSchemaUnavailable } from '@/lib/sugar'
import { getT } from '@/lib/i18n-server'
import { unifyCategories } from '@/lib/category'

export default async function MenuPage() {
  const actor = await requireRestaurantUser()
  if (!actor) redirect('/auth/login')
  if (actor.role === 'super_admin') redirect('/platform')
  if (actor.role !== 'admin') redirect('/dashboard')
  const db = tenantData(actor)
  let sugarSetupNeeded = false
  let { data, error } = await db
    .menu()
    .order('name_en')
  if (isSugarSchemaUnavailable(error)) {
    console.warn('Sugar-level columns are missing; loading menu without sugar options. Run SUGAR-LEVEL-SETUP.sql to enable them.')
    sugarSetupNeeded = true
    const legacyResult = await db
      .legacyMenu()
      .order('name_en')
    data = legacyResult.data?.map(item => ({ ...item, sugar_levels: [], default_sugar_level: null })) ?? null
    error = legacyResult.error
  }
  if (error) {
    console.error('Menu load failed:', error)
    const t = await getT()
    return <div role="alert" className="rounded-xl border border-[color-mix(in_srgb,var(--danger)_30%,var(--bg-border))] bg-[color-mix(in_srgb,var(--danger)_8%,var(--bg-card))] p-6 text-(--danger)">{t('Could not load menu items. Please refresh to try again.', 'មិនអាចផ្ទុកមុខម្ហូបបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ដើម្បីព្យាយាមម្តងទៀត។')}</div>
  }
  // Khmer category names are optional: before MENU-CATEGORY-KHMER-SETUP.sql the column is missing
  // and the menu simply shows English categories.
  const khmerNames = await db.categoryNames().limit(1000)
  const categoryKm = new Map((khmerNames.error ? [] : khmerNames.data ?? []).map(row => [row.id, row.category_km as string | null]))
  const items = ((data ?? []) as MenuItem[]).map(item => ({ ...item, category_km: categoryKm.get(item.id) ?? null }))
  return <MenuClient key={actor.restaurantId} restaurantName={actor.restaurantName ?? ''} items={unifyCategories(items)} sugarSetupNeeded={sugarSetupNeeded} categoryKhmerReady={!khmerNames.error} />
}
