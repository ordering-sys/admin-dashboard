import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/current-user'
import { createAdminClient } from '@/lib/supabase/admin'
import { writeAudit } from '@/lib/platform-audit'

export const dynamic = 'force-dynamic'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PAGE = 1000
const MAX_ROWS = 200_000

/** Every row of one query, a page at a time (orders can pass Supabase's 1,000-row limit). */
async function all(query: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { code?: string; message: string } | null }>) {
  const rows: unknown[] = []
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1)
    if (error) {
      // A table this project doesn't have yet is simply left out of the export.
      if (error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703') return null
      throw new Error(error.message)
    }
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) break
  }
  return rows
}

/**
 * GET /platform/export/<restaurant id>: everything the platform holds about one shop, as a JSON
 * download, for the owner's data request or before deleting the shop. Owners only (not support).
 * Secrets are left out: password hashes, two-step secrets, the Telegram bot token, table QR tokens
 * and the KHQR code text.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getAuthenticatedUser()
  if (!actor || actor.role !== 'super_admin' || actor.platformRole === 'support') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const { id } = await params
  if (!uuid.test(id)) return NextResponse.json({ error: 'Invalid restaurant' }, { status: 400 })
  const db = createAdminClient()
  const { data: restaurant, error } = await db.from('platform_restaurants').select('*').eq('id', id).maybeSingle()
  if (error || !restaurant) return NextResponse.json({ error: 'Restaurant not found' }, { status: 404 })

  try {
    const byShop = (table: string, columns = '*', order = 'id') => all((from, to) => db.from(table).select(columns).eq('restaurant_id', id).order(order).range(from, to))
    const [menu, tables, orders, accounts, subscriptions, payments, extras, telegram, tickets] = await Promise.all([
      byShop('menu_items'),
      byShop('tables', 'id, number, active, latitude, longitude, radius_meters'),
      byShop('orders', '*', 'created_at'),
      byShop('admin_users', 'id, name, email, role, active, created_at'),
      byShop('platform_subscriptions', '*', 'period_end'),
      byShop('platform_payments', 'id, bill_number, kind, amount, credit, currency, status, starts_on, ends_on, paid_at, paid_amount, paid_currency, from_account_id, bakong_hash, created_at', 'created_at'),
      byShop('platform_restaurant_extras', '*', 'restaurant_id'),
      byShop('restaurant_telegram_settings', 'chat_id, enabled', 'restaurant_id'),
      byShop('platform_support_tickets', '*', 'created_at'),
    ])
    const audit = await all((from, to) => db.from('platform_audit_logs').select('created_at, actor_email, entity, action, reason, before_data, after_data').eq('record_id', id).order('created_at').range(from, to))
    const exportedAt = new Date().toISOString()
    const body = {
      format: 'restaurant-export/1',
      exported_at: exportedAt,
      note: 'Passwords, two-step secrets, the Telegram bot token, table QR tokens and KHQR code text are not included.',
      restaurant,
      menu_items: menu, tables, orders, accounts, subscriptions, payments, extras, telegram, support_tickets: tickets, audit_log: audit,
    }
    await writeAudit(db, actor.id, 'clients', id, 'Exported shop data', { name: restaurant.name }, { name: restaurant.name, exported: true, orders: orders?.length ?? 0 })
    const safeName = String(restaurant.name ?? 'shop').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'shop'
    return new NextResponse(JSON.stringify(body, null, 2), { headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeName}-${exportedAt.slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    } })
  } catch (failure) {
    console.error('Shop export failed:', failure instanceof Error ? failure.message : failure)
    return NextResponse.json({ error: 'Export failed. Please try again.' }, { status: 500 })
  }
}
