'use server'

import { randomUUID } from 'node:crypto'
import { getTenantActor, tenantData } from '@/lib/tenant'
import { getRestaurantPlan, planBlockMessage } from '@/lib/subscription'
import type { Table } from '@/lib/types'

export async function listTables(): Promise<{ data?: Table[]; error?: string }> {
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: 'Not authorized. Check your restaurant access.' }
  const { data, error } = await tenantData(actor).tables().order('number').limit(1000)
  if (error) return { error: 'Unable to load tables. Check the tenant database migration.' }
  return { data: data ?? [] }
}

export async function addTable(number: string) {
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: 'Not authorized.' }
  if (typeof number !== 'string' || !number.trim() || number.trim().length > 100) return { error: 'Enter a table name up to 100 characters.' }
  const subscription = await getRestaurantPlan(actor.restaurantId)
  const blocked = planBlockMessage(subscription)
  if (blocked || !subscription.plan) return { error: blocked ?? 'Unable to check your subscription.' }
  const { count, error: countError } = await tenantData(actor).activeTableCount()
  if (countError) return { error: 'Unable to check your plan. Please try again.' }
  if ((count ?? 0) >= subscription.plan.tableLimit) {
    return { error: `Your ${subscription.plan.planName} plan allows ${subscription.plan.tableLimit} tables. Contact us to upgrade your plan.` }
  }
  const { data, error } = await tenantData(actor).insertTable({ number: number.trim(), token: randomUUID(), active: true })
    .select('id, number, token, active, latitude, longitude, radius_meters').single()
  if (error || !data) return { error: 'Unable to create table. Use a unique name within your restaurant.' }
  return { data: data as Table }
}

export async function removeTable(id: string) {
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: 'Not authorized.' }
  if (typeof id !== 'string' || !id) return { error: 'Invalid table.' }
  const { data, error } = await tenantData(actor).deleteTable(id).select('id').maybeSingle()
  if (error || !data) return { error: 'Table not found or cannot be deleted. Tables referenced by orders must be retained.' }
  return { success: true }
}

export async function rotateTableToken(id: string) {
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: 'Not authorized.' }
  if (typeof id !== 'string' || !id) return { error: 'Invalid table.' }
  const token = randomUUID()
  const { data, error } = await tenantData(actor).updateTable(id, { token }).select('id').maybeSingle()
  if (error || !data) return { error: 'Table not found or could not update its QR code.' }
  return { token }
}
