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

/**
 * Alert for the platform owner (super admin) only, e.g. a KHQR payment that needs a person.
 * Uses its own chat (PLATFORM_ALERT_CHAT_ID) so billing never reaches a shop's kitchen or
 * staff chats. Does nothing when it isn't set up, and never throws.
 */
export async function sendPlatformAlert(message: string) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = process.env.PLATFORM_ALERT_CHAT_ID?.trim()
  if (!botToken || !chatId) return
  try {
    await sendTelegramToChat(botToken, chatId, message)
  } catch {
    console.error('Platform alert not sent.')
  }
}

/**
 * Tenant operations never fall back to the shared environment chat IDs.
 * Returns 'sent', 'no_chat' (the shop has no Telegram connected or turned it off) or 'failed'. Never throws.
 */
export async function sendRestaurantTelegram(restaurantId: string, message: string, source = 'message'): Promise<'sent' | 'no_chat' | 'failed'> {
  try {
    const settings = await readTelegramSettings(restaurantId, true)
    if (settings) {
      if (!settings.enabled) return 'no_chat'
      await sendTelegramToChat(decryptTelegramToken(settings.token_encrypted, restaurantId), settings.chat_id, message)
      return 'sent'
    }
    // Preserve existing per-restaurant chats until an admin connects a dedicated bot.
    const botToken = process.env.TELEGRAM_BOT_TOKEN
    if (!botToken) return 'no_chat'
    const { data, error } = await createAdminClient().from('platform_restaurants').select('telegram_chat_id').eq('id', restaurantId).maybeSingle()
    if (error) { await recordDeliveryFailure(restaurantId, source, 'Could not read the shop’s chat'); return 'failed' }
    if (!data?.telegram_chat_id) return 'no_chat'
    await sendTelegramToChat(botToken, String(data.telegram_chat_id), message)
    return 'sent'
  } catch (error) {
    console.error('Restaurant Telegram message could not be delivered.')
    await recordDeliveryFailure(restaurantId, source, error instanceof Error ? error.message : null)
    return 'failed'
  }
}

/**
 * Keeps a failed shop message for Platform -> Health (PLATFORM-OPS-SETUP.sql; kept 30 days).
 * The detail is our own error text, never the bot token. Never throws.
 */
export async function recordDeliveryFailure(restaurantId: string | null, source: string, detail: string | null) {
  try {
    const { error } = await createAdminClient().from('platform_delivery_failures')
      .insert({ restaurant_id: restaurantId, channel: 'telegram', source: source.slice(0, 40), detail: detail ? detail.slice(0, 300) : null })
    if (error && error.code !== '42P01' && error.code !== 'PGRST205') console.error('Delivery failure not recorded:', error.message)
  } catch {
    // Health logging must never break the message flow.
  }
}
