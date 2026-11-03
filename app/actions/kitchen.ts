'use server'

import { getTenantActor, tenantData } from '@/lib/tenant'
import { ACTIVE_ORDER_STATUSES, type Order } from '@/lib/kds/helpers'

export async function listKitchenOrders(): Promise<{ data?: Order[]; error?: string }> {
  const actor = await getTenantActor(['admin', 'chef', 'cashier'])
  if (!actor) return { error: 'Not authorized. Check your restaurant access.' }
  const { data, error } = await tenantData(actor).orders().in('status', ACTIVE_ORDER_STATUSES).order('created_at').limit(1000)
  if (error) return { error: 'Unable to load kitchen orders. Please try again.' }
  return { data: (data ?? []) as Order[] }
}
