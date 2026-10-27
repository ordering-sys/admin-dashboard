import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import type { MenuItem } from '@/lib/types'
import MenuClient from '@/components/Menu/MenuClient';
import { isSugarSchemaUnavailable } from '@/lib/sugar'

export default async function MenuPage() {
  const actor = await getCurrentUser()
  if (!actor) redirect('/auth/login')
  if (actor.role !== 'admin' && actor.role !== 'super_admin') redirect('/dashboard')
  const db = createAdminClient()
  let sugarSetupNeeded = false
  let { data, error } = await db
    .from('menu_items')
    .select('id, name_en, name_km, description, price, category, image_url, available, sugar_levels, default_sugar_level')
    .order('name_en')
  if (isSugarSchemaUnavailable(error)) {
    console.warn('Sugar-level columns are missing; loading menu without sugar options. Run SUGAR-LEVEL-SETUP.sql to enable them.')
    sugarSetupNeeded = true
    const legacyResult = await db
      .from('menu_items')
      .select('id, name_en, name_km, description, price, category, image_url, available')
      .order('name_en')
    data = legacyResult.data?.map(item => ({ ...item, sugar_levels: [], default_sugar_level: null })) ?? null
    error = legacyResult.error
  }
  if (error) {
    console.error('Menu load failed:', error)
    return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">Could not load menu items. Please refresh to try again.</div>
  }
  return <MenuClient items={(data ?? []) as MenuItem[]} sugarSetupNeeded={sugarSetupNeeded} />
}

