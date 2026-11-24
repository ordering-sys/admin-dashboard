import { NextResponse } from 'next/server'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'

export async function PATCH(request: Request) {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return NextResponse.json({ error: t('You do not have permission to do this.', 'អ្នកគ្មានសិទ្ធិធ្វើសកម្មភាពនេះទេ។') }, { status: 403 })

  let body: { id?: unknown; role?: unknown }
  try { body = await request.json() } catch { return NextResponse.json({ error: t('Invalid request', 'សំណើមិនត្រឹមត្រូវ') }, { status: 400 }) }
  if (typeof body.id !== 'string' || !['cashier', 'chef'].includes(String(body.role))) {
    return NextResponse.json({ error: t('Invalid user or role', 'អ្នកប្រើប្រាស់ ឬតួនាទីមិនត្រឹមត្រូវ') }, { status: 400 })
  }

  // A client can change only staff roles within their assigned restaurant.
  const { data, error } = await createAdminClient().from('admin_users')
    .update({ role: body.role }).eq('id', body.id).eq('restaurant_id', actor.restaurantId).in('role', ['cashier', 'chef']).select('id').maybeSingle()
  if (error) return NextResponse.json({ error: t('Could not update role', 'មិនអាចធ្វើបច្ចុប្បន្នភាពតួនាទីបានទេ') }, { status: 500 })
  if (!data) return NextResponse.json({ error: t('User not found or cannot be changed', 'រកមិនឃើញអ្នកប្រើប្រាស់ ឬមិនអាចផ្លាស់ប្តូរបានទេ') }, { status: 404 })
  return NextResponse.json({ message: t('Role updated', 'បានធ្វើបច្ចុប្បន្នភាពតួនាទី') })
}
