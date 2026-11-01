'use server'

import { getTenantActor, tenantData } from '@/lib/tenant'

export async function saveTableLocation(id: string, latitude: number, longitude: number, radius: number) {
  const actor = await getTenantActor(['admin', 'cashier'])
  if (!actor) return { error: 'Not authorized.' }
  if (typeof id !== 'string' || !id) return { error: 'Invalid table.' }
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180 || !Number.isInteger(radius) || radius < 10 || radius > 1000) {
    return { error: 'Enter valid coordinates and a radius between 10 and 1000 meters.' }
  }
  const { data, error } = await tenantData(actor).updateTable(id, { latitude, longitude, radius_meters: radius }).select('id').single()
  return { error: error || !data ? 'Unable to save location. Check that the location SQL migration has been applied.' : '' }
}
