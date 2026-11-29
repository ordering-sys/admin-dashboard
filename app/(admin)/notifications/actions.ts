'use server'

import { revalidatePath } from 'next/cache'
import { getTenantActor } from '@/lib/tenant'
import { createAdminClient } from '@/lib/supabase/admin'
import { telegramApi, telegramChatTitle, type TelegramChat } from '@/lib/telegram-api'
import { decryptTelegramToken, encryptTelegramToken, readTelegramSettings } from '@/lib/telegram-settings'
import { getT } from '@/lib/i18n-server'
import { localizedText } from '@/lib/i18n'

export type TelegramResult = { error?: string; success?: string; chats?: { id: string; title: string }[]; botUsername?: string }

/*
 * Per-restaurant cooldown for actions that call Telegram on every click (test messages, chat lookup),
 * so repeated clicks can't spam the chat or get the bot rate-limited. In-memory and per server
 * instance — a guard against accidental or scripted repeats, not a global quota.
 */
const COOLDOWN_MS: Partial<Record<string, number>> = { test: 10_000, find: 3_000 }
const lastCall = new Map<string, number>()
function onCooldown(restaurantId: string, mode: string): boolean {
  const wait = COOLDOWN_MS[mode]
  if (!wait) return false
  const key = `${restaurantId}:${mode}`
  const now = Date.now()
  if (now - (lastCall.get(key) ?? 0) < wait) return true
  if (lastCall.size > 1000) lastCall.clear()
  lastCall.set(key, now)
  return false
}

export async function configureTelegram(mode: 'find' | 'save' | 'test' | 'pause' | 'resume', form: FormData): Promise<TelegramResult> {
  const t = await getT()
  const actor = await getTenantActor(['admin'])
  if (!actor) return { error: t('Only an active restaurant admin can manage Telegram alerts.', 'មានតែអ្នកគ្រប់គ្រងភោជនីយដ្ឋានសកម្មទេ ដែលអាចគ្រប់គ្រងការជូនដំណឹង Telegram បាន។') }
  try {
    const saved = await readTelegramSettings(actor.restaurantId)
    if (mode === 'pause' || mode === 'resume') {
      if (!saved) return { error: t('Connect a bot first.', 'សូមភ្ជាប់ bot ជាមុនសិន។') }
      const { error } = await createAdminClient().from('restaurant_telegram_settings').update({ enabled: mode === 'resume', updated_at: new Date().toISOString() }).eq('restaurant_id', actor.restaurantId)
      if (error) return { error: t('Could not update alerts. Please try again.', 'មិនអាចធ្វើបច្ចុប្បន្នភាពការជូនដំណឹងបានទេ។ សូមព្យាយាមម្តងទៀត។') }
      revalidatePath('/notifications')
      return { success: mode === 'resume' ? t('Alerts resumed.', 'បានបន្តការជូនដំណឹង។') : t('Alerts paused.', 'បានផ្អាកការជូនដំណឹង។') }
    }
    if (!['find', 'save', 'test'].includes(mode)) return { error: t('Invalid action.', 'សកម្មភាពមិនត្រឹមត្រូវ។') }
    if (onCooldown(actor.restaurantId, mode)) return { error: t('Please wait a few seconds before trying again.', 'សូមរង់ចាំពីរបីវិនាទី មុនព្យាយាមម្តងទៀត។') }
    const entered = String(form.get('bot_token') ?? '').trim()
    const token = mode === 'test' ? (saved ? decryptTelegramToken(saved.token_encrypted, actor.restaurantId) : '')
      : entered || (saved ? decryptTelegramToken(saved.token_encrypted, actor.restaurantId) : '')
    if (!token) return { error: t('Paste your bot token first.', 'សូមបិទភ្ជាប់ bot token ជាមុនសិន។') }
    if (mode === 'test') {
      if (!saved) return { error: t('Save your connection first.', 'សូមរក្សាទុកការភ្ជាប់ជាមុនសិន។') }
      if (!saved.enabled) return { error: t('Alerts are paused. Resume them to send a test.', 'ការជូនដំណឹងត្រូវបានផ្អាក។ សូមបន្តវា ដើម្បីផ្ញើការសាកល្បង។') }
      await telegramApi(token, 'sendMessage', { chat_id: saved.chat_id, text: '✅ ការជូនដំណឹង Telegram ត្រូវបានភ្ជាប់ជាមួយភោជនីយដ្ឋានរបស់អ្នក។ នេះជាការជូនដំណឹងសាកល្បង។\nTelegram alerts are connected to your restaurant. This is a test alert.' })
      return { success: t('Test alert sent. Check your Telegram chat.', 'បានផ្ញើការជូនដំណឹងសាកល្បង។ សូមពិនិត្យការជជែក Telegram របស់អ្នក។') }
    }
    const bot = await telegramApi<{ username: string }>(token, 'getMe')
    if (mode === 'find') {
      const updates = await telegramApi<{ message?: { chat: TelegramChat }; my_chat_member?: { chat: TelegramChat } }[]>(token, 'getUpdates', { limit: 100, timeout: 0 })
      const chats = new Map<string, string>()
      for (const update of updates) {
        const chat = update.message?.chat ?? update.my_chat_member?.chat
        if (chat && ['private', 'group', 'supergroup'].includes(chat.type)) chats.set(String(chat.id), telegramChatTitle(chat))
      }
      return { botUsername: bot.username, chats: [...chats].map(([id, title]) => ({ id, title })), success: chats.size ? t('Choose the chat that should receive alerts.', 'សូមជ្រើសរើសការជជែកដែលត្រូវទទួលការជូនដំណឹង។') : t(`No chat found yet. Send /start to @${bot.username}, or /start@${bot.username} in your group, then try again.`, `មិនទាន់រកឃើញការជជែកទេ។ សូមផ្ញើ /start ទៅ @${bot.username} ឬ /start@${bot.username} ក្នុងក្រុមរបស់អ្នក រួចព្យាយាមម្តងទៀត។`) }
    }
    const chatId = String(form.get('chat_id') ?? '').trim()
    if (!/^-?\d{1,20}$/.test(chatId)) return { error: t('Choose a chat or enter a numeric chat ID.', 'សូមជ្រើសរើសការជជែក ឬបញ្ចូល chat ID ជាលេខ។') }
    const chat = await telegramApi<TelegramChat>(token, 'getChat', { chat_id: chatId })
    if (!['private', 'group', 'supergroup'].includes(chat.type)) return { error: t('Choose a private chat or restaurant group.', 'សូមជ្រើសរើសការជជែកឯកជន ឬក្រុមភោជនីយដ្ឋាន។') }
    const { error } = await createAdminClient().from('restaurant_telegram_settings').upsert({
      restaurant_id: actor.restaurantId, token_encrypted: encryptTelegramToken(token, actor.restaurantId),
      bot_username: bot.username, chat_id: String(chat.id), chat_title: telegramChatTitle(chat), enabled: true, updated_at: new Date().toISOString(),
    }, { onConflict: 'restaurant_id' })
    if (error) return { error: t('Could not save the connection. Please try again.', 'មិនអាចរក្សាទុកការភ្ជាប់បានទេ។ សូមព្យាយាមម្តងទៀត។') }
    revalidatePath('/notifications')
    return { success: t('Connection saved. Send a test alert to check delivery.', 'បានរក្សាទុកការភ្ជាប់។ សូមផ្ញើការជូនដំណឹងសាកល្បង ដើម្បីពិនិត្យការបញ្ជូន។'), botUsername: bot.username }
  } catch (error) {
    // Only our own LocalizedError messages are shown; never echo tokens or Telegram payloads.
    const text = localizedText(error)
    return { error: text ? t(text) : t('Could not read the saved token. Paste the bot token again and save the connection.', 'មិនអាចអាន token ដែលបានរក្សាទុកបានទេ។ សូមបិទភ្ជាប់ bot token ម្តងទៀត ហើយរក្សាទុកការភ្ជាប់។') }
  }
}
