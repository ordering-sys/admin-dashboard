import 'server-only'

export type TelegramChat = { id: number; type: string; title?: string; first_name?: string; username?: string }

export async function telegramApi<T>(token: string, method: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (!/^\d+:[A-Za-z0-9_-]{20,}$/.test(token)) throw new Error('Enter a valid bot token from BotFather.')
  let response: Response
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new Error('Telegram could not be reached. Please try again.')
  }
  let body: { ok?: boolean; result?: T; error_code?: number }
  try { body = await response.json() } catch { throw new Error('Telegram returned an unexpected response. Please try again.') }
  if (!response.ok || !body.ok) {
    const code = body.error_code ?? response.status
    if (code === 401 || code === 404) throw new Error('The bot token is invalid or has been revoked. Copy a fresh token from BotFather.')
    if (code === 403) throw new Error('The bot cannot access this chat. Start the bot or add it to the group and allow it to send messages.')
    if (code === 409) throw new Error('This bot is connected to another integration. Use a dedicated bot, or enter your chat ID manually.')
    if (code === 429) throw new Error('Telegram is limiting requests. Wait a moment before trying again.')
    throw new Error('Telegram could not complete this request. Check the chat ID and the bot’s permissions.')
  }
  return body.result as T
}

export function telegramChatTitle(chat: TelegramChat): string {
  return chat.title ?? chat.first_name ?? chat.username ?? String(chat.id)
}
