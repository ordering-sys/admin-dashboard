'use server'

import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'

export async function saveTableLocation(id: string, latitude: number, longitude: number, radius: number) {
  const actor = await getCurrentUser()
  if (!actor || actor.role === 'chef') return { error: 'Not authorized.' }
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) ||
      Math.abs(longitude) > 180 || !Number.isInteger(radius) || radius < 10 || radius > 1000) {
    return { error: 'Enter valid coordinates and a radius between 10 and 1000 meters.' }
  }
  const { data, error } = await createAdminClient().from('tables')
    .update({ latitude, longitude, radius_meters: radius }).eq('id', id).select('id').single()
  return { error: error || !data ? 'Unable to save location. Check that the location SQL migration has been applied.' : '' }
}
