import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { DEFAULT_RECEIPT_SETTINGS, parseReceiptSettings, type ReceiptSettings } from '@/lib/receipt'

export type ReceiptConfig = {
  settings: ReceiptSettings
  /** The built-in design with the guest website's phone and address: what "Reset to default" restores. */
  defaults: ReceiptSettings
  logoUrl: string | null
  /** False when RECEIPT-DESIGN-SETUP.sql has not been applied yet (the built-in design is used). */
  ready: boolean
}

/**
 * The restaurant's receipt design. Until the owner saves one, the phone and address come from
 * the guest website's shop details, so a new receipt already looks finished.
 */
export async function loadReceiptConfig(restaurantId: string): Promise<ReceiptConfig> {
  const db = createAdminClient()
  // Normally one read. Before RECEIPT-DESIGN-SETUP.sql the receipt columns are missing, the read
  // fails, and the two separate reads below fall back to the built-in design.
  const all = await db.from('platform_restaurants')
    .select('public_phone, public_address, receipt_settings, receipt_logo_url').eq('id', restaurantId).maybeSingle()
  if (!all.error) {
    const row = (all.data ?? {}) as { public_phone?: string | null; public_address?: string | null; receipt_settings?: unknown; receipt_logo_url?: string | null }
    const base = parseReceiptSettings({ phone: row.public_phone ?? '', address: row.public_address ?? '' }, DEFAULT_RECEIPT_SETTINGS)
    return { settings: row.receipt_settings == null ? base : parseReceiptSettings(row.receipt_settings), defaults: base, logoUrl: row.receipt_logo_url ?? null, ready: true }
  }
  const { data: contact } = await db.from('platform_restaurants')
    .select('public_phone, public_address').eq('id', restaurantId).maybeSingle()
  const contactRow = (contact ?? {}) as { public_phone?: string | null; public_address?: string | null }
  const base = parseReceiptSettings({ phone: contactRow.public_phone ?? '', address: contactRow.public_address ?? '' }, DEFAULT_RECEIPT_SETTINGS)

  const { data, error } = await db.from('platform_restaurants')
    .select('receipt_settings, receipt_logo_url').eq('id', restaurantId).maybeSingle()
  if (error) return { settings: base, defaults: base, logoUrl: null, ready: false }
  const row = (data ?? {}) as { receipt_settings?: unknown; receipt_logo_url?: string | null }
  return {
    settings: row.receipt_settings == null ? base : parseReceiptSettings(row.receipt_settings),
    defaults: base,
    logoUrl: row.receipt_logo_url ?? null,
    ready: true,
  }
}
