'use server'

import { randomUUID } from 'node:crypto'
import { getTenantActor, tenantData } from '@/lib/tenant'
import { getRestaurantPlan, planBlockMessage } from '@/lib/subscription'
import type { Table } from '@/lib/types'
import { getT } from '@/lib/i18n-server'

export async function listTables(): Promise<{ data?: Table[]; error?: string }> {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: t('Not authorized. Check your restaurant access.', 'គ្មានសិទ្ធិ។ សូមពិនិត្យសិទ្ធិចូលប្រើភោជនីយដ្ឋានរបស់អ្នក។') }
  const { data, error } = await tenantData(actor).tables().order('number').limit(1000)
  if (error) return { error: t('Unable to load tables. Check the tenant database migration.', 'មិនអាចផ្ទុកតុបានទេ។ សូមពិនិត្យការផ្លាស់ប្តូរមូលដ្ឋានទិន្នន័យ។') }
  return { data: data ?? [] }
}

export async function addTable(number: string) {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: t('Not authorized.', 'គ្មានសិទ្ធិ។') }
  if (typeof number !== 'string' || !number.trim() || number.trim().length > 100) return { error: t('Enter a table name up to 100 characters.', 'សូមបញ្ចូលឈ្មោះតុមិនលើសពី 100 តួអក្សរ។') }
  const subscription = await getRestaurantPlan(actor.restaurantId)
  const blocked = planBlockMessage(subscription)
  if (blocked || !subscription.plan) return { error: blocked ? t(blocked) : t('Unable to check your subscription.', 'មិនអាចពិនិត្យការជាវរបស់អ្នកបានទេ។') }
  const { count, error: countError } = await tenantData(actor).activeTableCount()
  if (countError) return { error: t('Unable to check your plan. Please try again.', 'មិនអាចពិនិត្យគម្រោងរបស់អ្នកបានទេ។ សូមព្យាយាមម្តងទៀត។') }
  if ((count ?? 0) >= subscription.plan.tableLimit) {
    return { error: t(`Your ${subscription.plan.planName} plan allows ${subscription.plan.tableLimit} tables. Contact us to upgrade your plan.`, `គម្រោង ${subscription.plan.planName} របស់អ្នកអនុញ្ញាតតុ ${subscription.plan.tableLimit}។ សូមទាក់ទងយើងដើម្បីដំឡើងគម្រោង។`) }
  }
  const { data, error } = await tenantData(actor).insertTable({ number: number.trim(), token: randomUUID(), active: true })
    .select('id, number, token, active, latitude, longitude, radius_meters').single()
  if (error || !data) return { error: t('Unable to create table. Use a unique name within your restaurant.', 'មិនអាចបង្កើតតុបានទេ។ សូមប្រើឈ្មោះដែលមិនស្ទួនក្នុងភោជនីយដ្ឋានរបស់អ្នក។') }
  return { data: data as Table }
}

export async function removeTable(id: string) {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: t('Not authorized.', 'គ្មានសិទ្ធិ។') }
  if (typeof id !== 'string' || !id) return { error: t('Invalid table.', 'តុមិនត្រឹមត្រូវ។') }
  const { data, error } = await tenantData(actor).deleteTable(id).select('id').maybeSingle()
  if (error || !data) return { error: t('Table not found or cannot be deleted. Tables referenced by orders must be retained.', 'រកមិនឃើញតុ ឬមិនអាចលុបបានទេ។ តុដែលមានការកុម្ម៉ង់ត្រូវតែរក្សាទុក។') }
  return { success: true }
}

export async function rotateTableToken(id: string) {
  const t = await getT()
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: t('Not authorized.', 'គ្មានសិទ្ធិ។') }
  if (typeof id !== 'string' || !id) return { error: t('Invalid table.', 'តុមិនត្រឹមត្រូវ។') }
  const token = randomUUID()
  const { data, error } = await tenantData(actor).updateTable(id, { token }).select('id').maybeSingle()
  if (error || !data) return { error: t('Table not found or could not update its QR code.', 'រកមិនឃើញតុ ឬមិនអាចធ្វើបច្ចុប្បន្នភាពកូដ QR របស់វាបានទេ។') }
  return { token }
}
