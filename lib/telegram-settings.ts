import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'

export type TelegramSettings = { token_encrypted: string; bot_username: string; chat_id: string; chat_title: string; enabled: boolean }

function key() {
  const secret = process.env.TELEGRAM_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('The server needs TELEGRAM_ENCRYPTION_KEY before connecting a bot.')
  return createHash('sha256').update(secret).digest()
}

export function encryptTelegramToken(token: string, restaurantId: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  cipher.setAAD(Buffer.from(restaurantId))
  const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), encrypted].map(value => value.toString('base64url')).join('.')
}

export function decryptTelegramToken(value: string, restaurantId: string): string {
  const [iv, tag, encrypted] = value.split('.').map(part => Buffer.from(part, 'base64url'))
  const cipher = createDecipheriv('aes-256-gcm', key(), iv)
  cipher.setAAD(Buffer.from(restaurantId))
  cipher.setAuthTag(tag)
  return Buffer.concat([cipher.update(encrypted), cipher.final()]).toString('utf8')
}

export async function readTelegramSettings(restaurantId: string, allowMissingTable = false): Promise<TelegramSettings | null> {
  const { data, error } = await createAdminClient().from('restaurant_telegram_settings')
    .select('token_encrypted, bot_username, chat_id, chat_title, enabled').eq('restaurant_id', restaurantId).maybeSingle()
  if (error && allowMissingTable && ['42P01', 'PGRST205'].includes(error.code)) return null
  if (error) throw new Error('Telegram settings are unavailable. Ask the platform owner to apply database/TELEGRAM-SETUP.sql.')
  return data
}
