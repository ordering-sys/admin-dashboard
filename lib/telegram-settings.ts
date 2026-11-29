import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { LocalizedError } from '@/lib/i18n'

export type TelegramSettings = { token_encrypted: string; bot_username: string; chat_id: string; chat_title: string; enabled: boolean }

function key() {
  const secret = process.env.TELEGRAM_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET
  if (!secret) throw new LocalizedError({ en: 'The server needs TELEGRAM_ENCRYPTION_KEY before connecting a bot.', km: 'ម៉ាស៊ីនមេត្រូវការ TELEGRAM_ENCRYPTION_KEY មុនពេលភ្ជាប់ bot។' })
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
  const parts = value.split('.')
  if (parts.length !== 3) throw new LocalizedError({ en: 'The saved bot token is damaged. Paste the bot token again and save the connection.', km: 'bot token ដែលបានរក្សាទុកខូច។ សូមបិទភ្ជាប់ bot token ម្តងទៀត ហើយរក្សាទុកការភ្ជាប់។' })
  const [iv, tag, encrypted] = parts.map(part => Buffer.from(part, 'base64url'))
  // Require the full 16-byte GCM tag: Node otherwise accepts truncated tags, weakening tamper detection.
  if (iv.length !== 12 || tag.length !== 16) throw new LocalizedError({ en: 'The saved bot token is damaged. Paste the bot token again and save the connection.', km: 'bot token ដែលបានរក្សាទុកខូច។ សូមបិទភ្ជាប់ bot token ម្តងទៀត ហើយរក្សាទុកការភ្ជាប់។' })
  const cipher = createDecipheriv('aes-256-gcm', key(), iv, { authTagLength: 16 })
  cipher.setAAD(Buffer.from(restaurantId))
  cipher.setAuthTag(tag)
  return Buffer.concat([cipher.update(encrypted), cipher.final()]).toString('utf8')
}

export async function readTelegramSettings(restaurantId: string, allowMissingTable = false): Promise<TelegramSettings | null> {
  const { data, error } = await createAdminClient().from('restaurant_telegram_settings')
    .select('token_encrypted, bot_username, chat_id, chat_title, enabled').eq('restaurant_id', restaurantId).maybeSingle()
  if (error && allowMissingTable && ['42P01', 'PGRST205'].includes(error.code)) return null
  if (error) throw new LocalizedError({ en: 'Telegram settings are unavailable. Ask the platform owner to apply database/TELEGRAM-SETUP.sql.', km: 'ការកំណត់ Telegram មិនអាចប្រើបានទេ។ សូមស្នើម្ចាស់ប្រព័ន្ធឱ្យអនុវត្ត database/TELEGRAM-SETUP.sql។' })
  return data
}
