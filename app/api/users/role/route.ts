import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'

export async function PATCH(request: Request) {
  const actor = await getCurrentUser()
  if (actor?.role !== 'super_admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: { id?: unknown; role?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: 'Invalid request' }, { status: 400 }) }
  if (typeof body.id !== 'string' || !['admin', 'cashier', 'chef'].includes(String(body.role))) {
    return NextResponse.json({ error: 'Invalid user or role' }, { status: 400 })
  }

  // Super-admin accounts are provisioned and managed outside the application.
  const { data, error } = await createAdminClient().from('admin_users')
    .update({ role: body.role }).eq('id', body.id).neq('role', 'super_admin').select('id').maybeSingle()
  if (error) return NextResponse.json({ error: 'Could not update role' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'User not found or cannot be changed' }, { status: 404 })
  return NextResponse.json({ message: 'Role updated' })
}
