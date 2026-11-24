'use server'

import { getTenantActor, tenantData } from '@/lib/tenant'
import { getT } from '@/lib/i18n-server'

export async function saveTableLocation(id: string, latitude: number, longitude: number, radius: number) {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: t('Not authorized.', 'គ្មានសិទ្ធិ។') }
  if (typeof id !== 'string' || !id) return { error: t('Invalid table.', 'តុមិនត្រឹមត្រូវ។') }
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180 || !Number.isInteger(radius) || radius < 10 || radius > 1000) {
    return { error: t('Enter valid coordinates and a radius between 10 and 1000 meters.', 'សូមបញ្ចូលកូអរដោនេត្រឹមត្រូវ និងកាំចន្លោះ 10 ដល់ 1000 ម៉ែត្រ។') }
  }
  const { data, error } = await tenantData(actor).updateTable(id, { latitude, longitude, radius_meters: radius }).select('id').single()
  return { error: error || !data ? t('Unable to save location. Check that the location SQL migration has been applied.', 'មិនអាចរក្សាទុកទីតាំងបានទេ។ សូមពិនិត្យថាបានអនុវត្ត SQL ទីតាំងរួចហើយ។') : '' }
}
