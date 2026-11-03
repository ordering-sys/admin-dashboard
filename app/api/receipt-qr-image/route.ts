import { NextResponse } from 'next/server'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'

// Max image size we'll proxy (3 MB)
const MAX_BYTES = 3 * 1024 * 1024

/**
 * GET /api/receipt-qr-image
 *
 * Fetches the restaurant's receipt_qr_url and returns the image as a
 * base64 data URI so the print window can embed it without CORS or
 * timing issues.
 */
export async function GET() {
  const actor = await getTenantActor(['admin', 'chef', 'cashier'])
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  // Fetch the stored URL from the DB
  const { data, error } = await createAdminClient()
    .from('platform_restaurants')
    .select('receipt_qr_url')
    .eq('id', actor.restaurantId)
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'DB error' }, { status: 500 })

  const qrUrl = (data as { receipt_qr_url?: string | null } | null)?.receipt_qr_url ?? null
  if (!qrUrl) return NextResponse.json({ dataUrl: null })

  // Validate it's still HTTPS
  let parsed: URL
  try {
    parsed = new URL(qrUrl)
    if (parsed.protocol !== 'https:') throw new Error('Non-HTTPS URL')
  } catch {
    return NextResponse.json({ error: 'Invalid QR URL' }, { status: 400 })
  }

  // Proxy-fetch the image
  let imgRes: Response
  try {
    imgRes = await fetch(qrUrl, { cache: 'no-store' })
    if (!imgRes.ok) throw new Error(`Upstream ${imgRes.status}`)  } catch {
    return NextResponse.json({ error: 'Could not fetch QR image' }, { status: 502 })
  }

  const contentType = imgRes.headers.get('content-type') ?? 'image/png'
  if (!contentType.startsWith('image/')) {
    return NextResponse.json({ error: 'URL is not an image' }, { status: 400 })
  }

  const buffer = await imgRes.arrayBuffer()
  if (buffer.byteLength > MAX_BYTES) {
    return NextResponse.json({ error: 'QR image too large' }, { status: 413 })
  }

  const base64 = Buffer.from(buffer).toString('base64')
  const dataUrl = `data:${contentType};base64,${base64}`

  return NextResponse.json({ dataUrl })
}
