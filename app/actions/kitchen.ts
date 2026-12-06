'use server'

import { getTenantActor, tenantData } from '@/lib/tenant'
import { ACTIVE_ORDER_STATUSES, type Order } from '@/lib/kds/helpers'
import { getT } from '@/lib/i18n-server'

export async function listKitchenOrders(): Promise<{ data?: Order[]; error?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'chef', 'cashier'], { read: true })
  if (!actor) return { error: t('Not authorized. Check your restaurant access.', 'គ្មានសិទ្ធិ។ សូមពិនិត្យសិទ្ធិចូលប្រើភោជនីយដ្ឋានរបស់អ្នក។') }
  const { data, error } = await tenantData(actor).orders().in('status', ACTIVE_ORDER_STATUSES).order('created_at').limit(1000)
  if (error) return { error: t('Unable to load kitchen orders. Please try again.', 'មិនអាចផ្ទុកការកុម្ម៉ង់ផ្ទះបាយបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  return { data: (data ?? []) as Order[] }
}
