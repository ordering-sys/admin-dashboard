import { NextResponse } from 'next/server'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'

export async function PATCH(request: Request) {
  const actor = await getTenantActor(['admin'])
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: { id?: unknown; role?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  if (typeof body.id !== 'string' || !['cashier', 'chef'].includes(String(body.role))) {
    return NextResponse.json({ error: 'Invalid user or role' }, { status: 400 })
  }

  // A client can change only staff roles within their assigned restaurant.
  const { data, error } = await createAdminClient().from('admin_users')
    .update({ role: body.role }).eq('id', body.id).eq('restaurant_id', actor.restaurantId).in('role', ['cashier', 'chef']).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not update role' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'User not found or cannot be changed' }, { status: 404 })
  return NextResponse.json({ message: 'Role updated' })
}
