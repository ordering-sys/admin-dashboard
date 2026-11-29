import type { Bilingual } from '@/lib/i18n'

/**
 * Owner-replaceable photos on the guest website. Shared by the server action and the
 * upload form, so it must stay free of Node-only imports.
 */
export const SHOP_IMAGE_SLOTS = {
  hero: { column: 'public_hero_image_url', transparent: true },
  hero_second: { column: 'public_hero_second_image_url', transparent: true },
  story: { column: 'public_story_image_url', transparent: false },
} as const

export type ShopImageSlot = keyof typeof SHOP_IMAGE_SLOTS
export type ShopImageColumn = (typeof SHOP_IMAGE_SLOTS)[ShopImageSlot]['column']
export const SHOP_IMAGE_COLUMNS = Object.values(SHOP_IMAGE_SLOTS).map(slot => slot.column)

export const MAX_SHOP_IMAGE_BYTES = 3 * 1024 * 1024
/** Hero images float over the page, so they must be able to carry transparency. JPEG cannot. */
export const TRANSPARENT_IMAGE_TYPES = ['image/png', 'image/webp']
export const PHOTO_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export function isShopImageSlot(value: unknown): value is ShopImageSlot {
  return typeof value === 'string' && Object.hasOwn(SHOP_IMAGE_SLOTS, value)
}

export function shopImageTypes(slot: ShopImageSlot): string[] {
  return SHOP_IMAGE_SLOTS[slot].transparent ? TRANSPARENT_IMAGE_TYPES : PHOTO_IMAGE_TYPES
}

/** The R2 folder that holds one restaurant's website images. */
export function shopImagePrefix(restaurantId: string): string {
  return `shop-images/${restaurantId}/`
}

/**
 * The R2 object key behind a stored link, but only when the link is one of this restaurant's
 * own uploads. Anything else (another tenant's folder, a menu photo, a foreign host) returns
 * null so it is never deleted.
 */
export function ownedShopImageKey(url: string | null | undefined, publicBaseUrl: string | null, restaurantId: string): string | null {
  if (!url || !publicBaseUrl || !restaurantId) return null
  const base = publicBaseUrl.replace(/\/+$/, '')
  if (!url.startsWith(`${base}/`)) return null
  const key = url.slice(base.length + 1)
  const prefix = shopImagePrefix(restaurantId)
  if (!key.startsWith(prefix)) return null
  const name = key.slice(prefix.length)
  return /^[0-9a-f-]{36}\.(png|webp|jpg)$/.test(name) ? key : null
}

/**
 * Whether the file format can hold transparent pixels. It reads the file header only:
 * PNG colour types 4/6 (or a palette with a tRNS chunk), WebP VP8X with the alpha flag, or
 * lossless VP8L with alpha_is_used. It cannot tell whether those pixels are actually clear;
 * the upload form checks the image corners for that.
 */
export function imageHasAlphaChannel(bytes: Uint8Array): boolean {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end))
  if (bytes.length >= 26 && ascii(1, 4) === 'PNG' && ascii(12, 16) === 'IHDR') {
    const colorType = bytes[25]
    if (colorType === 4 || colorType === 6) return true
    if (colorType !== 3 && colorType !== 0 && colorType !== 2) return false
    // Palette and plain colour images are transparent only with a tRNS chunk before IDAT.
    let offset = 8
    while (offset + 8 <= bytes.length) {
      const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
      const type = ascii(offset + 4, offset + 8)
      if (type === 'tRNS') return true
      if (type === 'IDAT' || type === 'IEND') return false
      offset += 12 + length
    }
    return false
  }
  if (bytes.length >= 30 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    const chunk = ascii(12, 16)
    if (chunk === 'VP8X') return (bytes[20] & 0x10) !== 0
    if (chunk === 'VP8L') return bytes[20] === 0x2f && ((bytes[24] >> 4) & 1) === 1
    return false
  }
  return false
}

/** Share (0–1) of the image's border pixels that are almost fully transparent. RGBA data. */
export function edgeTransparency(data: ArrayLike<number>, width: number, height: number): number {
  if (width < 1 || height < 1 || data.length < width * height * 4) return 0
  let clear = 0
  let total = 0
  const sample = (x: number, y: number) => {
    total++
    if (data[(y * width + x) * 4 + 3] < 16) clear++
  }
  for (let x = 0; x < width; x++) { sample(x, 0); if (height > 1) sample(x, height - 1) }
  for (let y = 1; y < height - 1; y++) { sample(0, y); if (width > 1) sample(width - 1, y) }
  return total ? clear / total : 0
}

export type ImageCheck = { id: string; level: 'pass' | 'warn' | 'fail'; text: Bilingual }
export type ImageFacts = { type: string; size: number; width: number; height: number; hasAlpha: boolean; edgeClear: number }

/**
 * Plain-language checks shown before an owner saves. 'fail' blocks the upload (the server
 * would reject it too); 'warn' explains why the result may look poor but still allows it.
 */
export function reviewShopImage(slot: ShopImageSlot, facts: ImageFacts): ImageCheck[] {
  // Values such as "PNG" or "1200 × 900 px" read the same in both languages.
  const same = (text: string): Bilingual => ({ en: text, km: text })
  const transparent = SHOP_IMAGE_SLOTS[slot].transparent
  const checks: ImageCheck[] = []
  const megabytes = (facts.size / 1024 / 1024).toFixed(1)
  checks.push(shopImageTypes(slot).includes(facts.type)
    ? { id: 'format', level: 'pass', text: same(facts.type.replace('image/', '').toUpperCase()) }
    : { id: 'format', level: 'fail', text: transparent ? { en: 'Use PNG or WebP (JPEG can’t be transparent)', km: 'ប្រើ PNG ឬ WebP (JPEG មិនអាចមានផ្ទៃថ្លាបានទេ)' } : { en: 'Use JPEG, PNG or WebP', km: 'ប្រើ JPEG, PNG ឬ WebP' } })
  checks.push(facts.size > 0 && facts.size <= MAX_SHOP_IMAGE_BYTES
    ? { id: 'size', level: 'pass', text: same(`${megabytes} MB`) }
    : { id: 'size', level: 'fail', text: { en: `Too big (${megabytes} MB) · max 3 MB`, km: `ធំពេក (${megabytes} MB) · អតិបរមា 3 MB` } })

  if (transparent) {
    if (!facts.hasAlpha) checks.push({ id: 'background', level: 'fail', text: { en: 'Has a background · remove it first', km: 'មានផ្ទៃខាងក្រោយ · សូមលុបវាជាមុន' } })
    else if (facts.edgeClear >= 0.85) checks.push({ id: 'background', level: 'pass', text: { en: 'Transparent background', km: 'ផ្ទៃខាងក្រោយថ្លា' } })
    else checks.push({ id: 'background', level: 'warn', text: { en: 'Edges not clear · check for a box', km: 'គែមមិនថ្លា · សូមពិនិត្យរកប្រអប់' } })
    const short = Math.min(facts.width, facts.height)
    checks.push(short >= 1000
      ? { id: 'resolution', level: 'pass', text: same(`${facts.width} × ${facts.height} px`) }
      : { id: 'resolution', level: 'warn', text: { en: `Small (${facts.width} × ${facts.height}) · use 1000 px+`, km: `តូច (${facts.width} × ${facts.height}) · ប្រើ 1000 px+` } })
    const ratio = facts.width / facts.height
    checks.push(ratio >= 0.8 && ratio <= 1.25
      ? { id: 'shape', level: 'pass', text: { en: 'Square', km: 'ការ៉េ' } }
      : { id: 'shape', level: 'warn', text: { en: 'Not square · drink will look small', km: 'មិនមែនការ៉េ · ភេសជ្ជៈនឹងមើលទៅតូច' } })
  } else {
    checks.push(facts.width >= 1200 && facts.height >= 900
      ? { id: 'resolution', level: 'pass', text: same(`${facts.width} × ${facts.height} px`) }
      : { id: 'resolution', level: 'warn', text: { en: `Small (${facts.width} × ${facts.height}) · use 1200 × 900+`, km: `តូច (${facts.width} × ${facts.height}) · ប្រើ 1200 × 900+` } })
    const ratio = facts.width / facts.height
    checks.push(ratio >= 1.2 && ratio <= 1.6
      ? { id: 'shape', level: 'pass', text: { en: 'Landscape', km: 'ផ្តេក' } }
      : { id: 'shape', level: 'warn', text: { en: 'Will be cropped to 4:3', km: 'នឹងត្រូវកាត់ជា 4:3' } })
  }
  return checks
}
