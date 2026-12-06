import { NextResponse, type NextRequest } from 'next/server'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'

// Max image size we'll proxy (3 MB)
const MAX_BYTES = 3 * 1024 * 1024

// Which stored image to return: ?kind=qr (default) or ?kind=logo.
const COLUMNS = { qr: 'receipt_qr_url', logo: 'receipt_logo_url' } as const

/**
 * GET /api/receipt-qr-image[?kind=logo]
 *
 * Fetches the restaurant's receipt QR code (or receipt logo) and returns the image as a
 * base64 data URI so the print window can embed it without CORS or timing issues.
 */
export async function GET(request: NextRequest) {
  const actor = await getTenantActor(['admin', 'chef', 'cashier'], { read: true })
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const kind = request.nextUrl.searchParams.get('kind') === 'logo' ? 'logo' : 'qr'
  const column = COLUMNS[kind]

  // Fetch the stored URL from the DB
  const { data, error } = await createAdminClient()
    .from('platform_restaurants')
    .select(column)
    .eq('id', actor.restaurantId)
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'DB error' }, { status: 500 })

  const imageUrl = (data as Record<string, string | null> | null)?.[column] ?? null
  if (!imageUrl) return NextResponse.json({ dataUrl: null })

  // Validate it's still HTTPS
  try {
    if (new URL(imageUrl).protocol !== 'https:') throw new Error('Non-HTTPS URL')
  } catch {
    return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 })
  }

  // Proxy-fetch the image
  let imgRes: Response
  try {
    imgRes = await fetch(imageUrl, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    if (!imgRes.ok) throw new Error(`Upstream ${imgRes.status}`)
  } catch {
    return NextResponse.json({ error: 'Could not fetch image' }, { status: 502 })
  }

  const contentType = (imgRes.headers.get('content-type') ?? 'image/png').split(';')[0].trim().toLowerCase()
  if (!/^image\/(png|jpeg|webp|gif)$/.test(contentType)) {
    return NextResponse.json({ error: 'URL is not an image' }, { status: 400 })
  }

  const buffer = await imgRes.arrayBuffer()
  if (buffer.byteLength > MAX_BYTES) {
    return NextResponse.json({ error: 'Image too large' }, { status: 413 })
  }

  const base64 = Buffer.from(buffer).toString('base64')
  return NextResponse.json({ dataUrl: `data:${contentType};base64,${base64}` })
}
