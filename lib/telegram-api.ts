import 'server-only'
import { LocalizedError } from '@/lib/i18n'

export type TelegramChat = { id: number; type: string; title?: string; first_name?: string; username?: string }

export async function telegramApi<T>(token: string, method: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) throw new LocalizedError({ en: 'Enter a valid bot token from BotFather.', km: 'សូមបញ្ចូល bot token ត្រឹមត្រូវពី BotFather។' })
  let response: Response
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new LocalizedError({ en: 'Telegram could not be reached. Please try again.', km: 'មិនអាចភ្ជាប់ទៅ Telegram បានទេ។ សូមព្យាយាមម្តងទៀត។' })
  }
  let body: { ok?: boolean; result?: T; error_code?: number }
  try { body = await response.json() } catch { throw new LocalizedError({ en: 'Telegram returned an unexpected response. Please try again.', km: 'Telegram បានឆ្លើយតបមិនដូចការរំពឹងទុក។ សូមព្យាយាមម្តងទៀត។' }) }
  if (!response.ok || !body.ok) {
    const code = body.error_code ?? response.status
    if (code === 401 || code === 404) throw new LocalizedError({ en: 'The bot token is invalid or has been revoked. Copy a fresh token from BotFather.', km: 'bot token មិនត្រឹមត្រូវ ឬត្រូវបានដកហូត។ សូមចម្លង token ថ្មីពី BotFather។' })
    if (code === 403) throw new LocalizedError({ en: 'The bot cannot access this chat. Start the bot or add it to the group and allow it to send messages.', km: 'bot មិនអាចចូលប្រើការជជែកនេះបានទេ។ សូមចាប់ផ្តើម bot ឬបន្ថែមវាទៅក្រុម ហើយអនុញ្ញាតឱ្យវាផ្ញើសារ។' })
    if (code === 409) throw new LocalizedError({ en: 'This bot is connected to another integration. Use a dedicated bot, or enter your chat ID manually.', km: 'bot នេះត្រូវបានភ្ជាប់ទៅប្រព័ន្ធផ្សេង។ សូមប្រើ bot ដាច់ដោយឡែក ឬបញ្ចូល chat ID ដោយខ្លួនឯង។' })
    if (code === 429) throw new LocalizedError({ en: 'Telegram is limiting requests. Wait a moment before trying again.', km: 'Telegram កំពុងកំណត់ចំនួនសំណើ។ សូមរង់ចាំបន្តិច មុនព្យាយាមម្តងទៀត។' })
    throw new LocalizedError({ en: 'Telegram could not complete this request. Check the chat ID and the bot’s permissions.', km: 'Telegram មិនអាចបញ្ចប់សំណើនេះបានទេ។ សូមពិនិត្យ chat ID និងសិទ្ធិរបស់ bot។' })
  }
  return body.result as T
}

export function telegramChatTitle(chat: TelegramChat): string {
  return chat.title ?? chat.first_name ?? chat.username ?? String(chat.id)
}
