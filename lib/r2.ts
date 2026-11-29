import { randomUUID } from 'node:crypto'
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { MAX_MENU_IMAGE_BYTES, menuImageExtension } from '@/lib/menu-image'
import { LocalizedError } from '@/lib/i18n'
import { MAX_SHOP_IMAGE_BYTES, SHOP_IMAGE_SLOTS, imageHasAlphaChannel, shopImagePrefix, shopImageTypes, type ShopImageSlot } from '@/lib/shop-images'

function r2Config() {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_PUBLIC_URL } = process.env
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME || !R2_PUBLIC_URL) {
    throw new LocalizedError({ en: 'Image uploads are not configured. Set the R2 environment variables on the admin server.', km: 'ការផ្ទុករូបភាពមិនទាន់បានកំណត់ទេ។ សូមកំណត់អថេរបរិស្ថាន R2 នៅលើម៉ាស៊ីនមេអ្នកគ្រប់គ្រង។' })
  }
  const publicUrl = new URL(R2_PUBLIC_URL)
  if (publicUrl.protocol !== 'https:' || publicUrl.search || publicUrl.hash || publicUrl.username || publicUrl.password) {
    throw new LocalizedError({ en: 'R2_PUBLIC_URL must be a public HTTPS bucket URL without credentials, a query, or a fragment.', km: 'R2_PUBLIC_URL ត្រូវតែជា URL HTTPS សាធារណៈ ដោយគ្មានព័ត៌មានសម្ងាត់ query ឬ fragment។' })
  }
  return {
    bucket: R2_BUCKET_NAME,
    publicUrl: publicUrl.toString().replace(/\/$/, ''),
    client: new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    }),
  }
}

export async function uploadMenuImage(file: File) {
  if (file.size === 0 || file.size > MAX_MENU_IMAGE_BYTES) throw new LocalizedError({ en: 'Choose an image up to 3 MB.', km: 'សូមជ្រើសរើសរូបភាពមិនលើសពី 3 MB។' })
  const bytes = Buffer.from(await file.arrayBuffer())
  const extension = menuImageExtension(bytes, file.type)
  if (!extension) throw new LocalizedError({ en: 'Choose a valid JPEG, PNG, or WebP image.', km: 'សូមជ្រើសរើសរូបភាព JPEG, PNG ឬ WebP ដែលត្រឹមត្រូវ។' })
  const { client, bucket, publicUrl } = r2Config()
  const key = `menu-items/${randomUUID()}.${extension}`
  await client.send(new PutObjectCommand({
    Bucket: bucket, Key: key, Body: bytes, ContentType: file.type,
    CacheControl: 'public, max-age=31536000, immutable',
  }))
  return { key, url: `${publicUrl}/${key}` }
}

/** The configured public bucket URL, or null when R2 is not set up. Never throws. */
export function r2PublicBaseUrl(): string | null {
  try { return r2Config().publicUrl } catch { return null }
}

/**
 * Upload one guest-website image into the restaurant's own folder. Hero images must be a PNG
 * or WebP whose header carries an alpha channel, because they float over the seasonal scene.
 */
export async function uploadShopImage(file: File, restaurantId: string, slot: ShopImageSlot) {
  if (file.size === 0 || file.size > MAX_SHOP_IMAGE_BYTES) throw new LocalizedError({ en: 'Choose an image up to 3 MB.', km: 'សូមជ្រើសរើសរូបភាពមិនលើសពី 3 MB។' })
  const bytes = Buffer.from(await file.arrayBuffer())
  const extension = menuImageExtension(bytes, file.type)
  if (!extension || !shopImageTypes(slot).includes(file.type)) {
    throw SHOP_IMAGE_SLOTS[slot].transparent
      ? new LocalizedError({ en: 'Choose a PNG or WebP image (JPEG can’t be transparent).', km: 'សូមជ្រើសរើសរូបភាព PNG ឬ WebP (JPEG មិនអាចមានផ្ទៃថ្លាបានទេ)។' })
      : new LocalizedError({ en: 'Choose a valid JPEG, PNG, or WebP image.', km: 'សូមជ្រើសរើសរូបភាព JPEG, PNG ឬ WebP ដែលត្រឹមត្រូវ។' })
  }
  if (SHOP_IMAGE_SLOTS[slot].transparent && !imageHasAlphaChannel(bytes)) {
    throw new LocalizedError({ en: 'Choose an image without a background. Remove it first, then try again.', km: 'សូមជ្រើសរើសរូបភាពដែលគ្មានផ្ទៃខាងក្រោយ។ សូមលុបផ្ទៃខាងក្រោយជាមុនសិន រួចព្យាយាមម្តងទៀត។' })
  }
  const { client, bucket, publicUrl } = r2Config()
  const key = `${shopImagePrefix(restaurantId)}${randomUUID()}.${extension}`
  await client.send(new PutObjectCommand({
    Bucket: bucket, Key: key, Body: bytes, ContentType: file.type,
    CacheControl: 'public, max-age=31536000, immutable',
  }))
  return { key, url: `${publicUrl}/${key}` }
}

// Only remove a newly uploaded object if saving its database record failed.
// Existing images may still be referenced by historical orders or other items.
export async function discardMenuImage(key: string) {
  const { client, bucket } = r2Config()
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}
