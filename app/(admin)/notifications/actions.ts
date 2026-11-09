'use server'

import { revalidatePath } from 'next/cache'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { telegramApi, telegramChatTitle, type TelegramChat } from '@/lib/telegram-api'
import { decryptTelegramToken, encryptTelegramToken, readTelegramSettings } from '@/lib/telegram-settings'

export type TelegramResult = { error?: string; success?: string; chats?: { id: string; title: string }[]; botUsername?: string }

export async function configureTelegram(mode: 'find' | 'save' | 'test' | 'pause' | 'resume', form: FormData): Promise<TelegramResult> {
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: 'Only an active restaurant admin can manage Telegram alerts.' }
  try {
    const saved = await readTelegramSettings(actor.restaurantId)
    if (mode === 'pause' || mode === 'resume') {
      if (!saved) return { error: 'Connect a bot first.' }
      const { error } = await createAdminClient().from('restaurant_telegram_settings').update({ enabled: mode === 'resume', updated_at: new Date().toISOString() }).eq('restaurant_id', actor.restaurantId)
      if (error) return { error: 'Could not update alerts. Please try again.' }
      revalidatePath('/notifications')
      return { success: mode === 'resume' ? 'Alerts resumed.' : 'Alerts paused.' }
    }
    if (!['find', 'save', 'test'].includes(mode)) return { error: 'Invalid action.' }
    const entered = String(form.get('bot_token') ?? '').trim()
    const token = mode === 'test' ? (saved ? decryptTelegramToken(saved.token_encrypted, actor.restaurantId) : '')
      : entered || (saved ? decryptTelegramToken(saved.token_encrypted, actor.restaurantId) : '')
    if (!token) return { error: 'Paste your bot token first.' }
    if (mode === 'test') {
      if (!saved) return { error: 'Save your connection first.' }
      await telegramApi(token, 'sendMessage', { chat_id: saved.chat_id, text: '✅ Telegram alerts are connected to your restaurant. This is a test alert.' })
      return { success: 'Test alert sent. Check your Telegram chat.' }
    }
    const bot = await telegramApi<{ username: string }>(token, 'getMe')
    if (mode === 'find') {
      const updates = await telegramApi<{ message?: { chat: TelegramChat }; my_chat_member?: { chat: TelegramChat } }[]>(token, 'getUpdates', { limit: 100, timeout: 0 })
      const chats = new Map<string, string>()
      for (const update of updates) {
        const chat = update.message?.chat ?? update.my_chat_member?.chat
        if (chat && ['private', 'group', 'supergroup'].includes(chat.type)) chats.set(String(chat.id), telegramChatTitle(chat))
      }
      return { botUsername: bot.username, chats: [...chats].map(([id, title]) => ({ id, title })), success: chats.size ? 'Choose the chat that should receive alerts.' : `No chat found yet. Send /start to @${bot.username}, or /start@${bot.username} in your group, then try again.` }
    }
    const chatId = String(form.get('chat_id') ?? '').trim()
    if (!/^-?\d{1,20}$/.test(chatId)) return { error: 'Choose a chat or enter a numeric chat ID.' }
    const chat = await telegramApi<TelegramChat>(token, 'getChat', { chat_id: chatId })
    if (!['private', 'group', 'supergroup'].includes(chat.type)) return { error: 'Choose a private chat or restaurant group.' }
    const { error } = await createAdminClient().from('restaurant_telegram_settings').upsert({
      restaurant_id: actor.restaurantId, token_encrypted: encryptTelegramToken(token, actor.restaurantId),
      bot_username: bot.username, chat_id: String(chat.id), chat_title: telegramChatTitle(chat), enabled: true, updated_at: new Date().toISOString(),
    }, { onConflict: 'restaurant_id' })
    if (error) return { error: 'Could not save the connection. Please try again.' }
    revalidatePath('/notifications')
    return { success: 'Connection saved. Send a test alert to check delivery.', botUsername: bot.username }
  } catch (error) {
    // Only application-generated errors are exposed; never echo tokens or Telegram payloads.
    return { error: error instanceof Error && !/decrypt|authenticate|Invalid|Unsupported/i.test(error.message) ? error.message : 'Could not read the saved token. Paste the bot token again and save the connection.' }
  }
}
