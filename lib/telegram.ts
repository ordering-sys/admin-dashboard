import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { telegramApi } from '@/lib/telegram-api'
import { decryptTelegramToken, readTelegramSettings } from '@/lib/telegram-settings'

/** Escape text placed inside an HTML-mode Telegram message (table names, URLs, notes …). */
export function escapeTelegramHtml(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
}

/** All chats that should receive alerts (deduplicated). */
export function getTelegramAlertChatIds(): string[] {
  const ids = [
    process.env.TELEGRAM_CHAT_ID,
    process.env.TELEGRAM_ADMIN_CHAT_ID,
    process.env.TELEGRAM_KITCHEN_CHAT_ID,
  ].filter((id): id is string => Boolean(id?.trim()))

  return [...new Set(ids)]
}

async function sendTelegramToChat(
  botToken: string,
  chatId: string,
  message: string
) {
  await telegramApi(botToken, 'sendMessage', { chat_id: chatId, text: message, parse_mode: 'HTML' })
}

/** Send the same message to admin, kitchen, and/or default staff chats. */
export async function sendTelegram(message: string) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  const chatIds = getTelegramAlertChatIds()

  if (!botToken || chatIds.length === 0) {
    console.warn(
      'Telegram not configured (need TELEGRAM_BOT_TOKEN and at least one chat id)'
    )
    return
  }

  try {
    await Promise.all(
      chatIds.map((chatId) => sendTelegramToChat(botToken, chatId, message))
    )
  } catch {
    console.error('Telegram send failed.')
  }
}

/** Tenant operations never fall back to the shared environment chat IDs. */
export async function sendRestaurantTelegram(restaurantId: string, message: string) {
  try {
    const settings = await readTelegramSettings(restaurantId, true)
    if (settings) {
      if (!settings.enabled) return
      await sendTelegramToChat(decryptTelegramToken(settings.token_encrypted, restaurantId), settings.chat_id, message)
      return
    }
    // Preserve existing per-restaurant chats until an admin connects a dedicated bot.
    const botToken = process.env.TELEGRAM_BOT_TOKEN
    if (!botToken) return
    const { data, error } = await createAdminClient().from('platform_restaurants').select('telegram_chat_id').eq('id', restaurantId).maybeSingle()
    if (error || !data?.telegram_chat_id) return
    await sendTelegramToChat(botToken, String(data.telegram_chat_id), message)
  } catch {
    console.error('Restaurant order notification could not be delivered.')
  }
}
