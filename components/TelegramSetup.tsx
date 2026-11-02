'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, CheckCircle2, Send } from 'lucide-react'
import { configureTelegram, type TelegramResult } from '@/app/(admin)/notifications/actions'

type Connection = { botUsername: string; chatId: string; chatTitle: string; enabled: boolean }
const field = 'mt-2 min-h-11 w-full rounded-lg border border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-2 text-sm'
const button = 'min-h-11 rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--text-invert)] disabled:opacity-50'
const secondary = 'min-h-11 rounded-lg border border-[var(--bg-border)] px-4 py-2 text-sm font-medium disabled:opacity-50'

export function TelegramSetup({ restaurantName, connection }: { restaurantName: string; connection: Connection | null }) {
  const router = useRouter()
  const [token, setToken] = useState('')
  const [chatId, setChatId] = useState(connection?.chatId ?? '')
  const [chats, setChats] = useState<{ id: string; title: string }[]>([])
  const [result, setResult] = useState<TelegramResult>({})
  const [busy, setBusy] = useState<string | null>(null)

  async function run(mode: 'find' | 'save' | 'test' | 'pause' | 'resume') {
    if (busy) return
    setBusy(mode); setResult({})
    try {
      const form = new FormData()
      form.set('bot_token', token); form.set('chat_id', chatId)
      const response = await configureTelegram(mode, form)
      setResult(response)
      if (response.chats) { setChats(response.chats); if (response.chats.length === 1) setChatId(response.chats[0].id) }
      if (!response.error && mode !== 'find' && mode !== 'test') { setToken(''); router.refresh() }
    } catch { setResult({ error: 'Could not reach the server. Please try again.' }) }
    finally { setBusy(null) }
  }

  return <div className="mx-auto max-w-3xl space-y-6 text-[var(--text-primary)]">
    <header><p className="text-xs font-semibold uppercase tracking-widest text-[var(--primary)]">{restaurantName}</p><h1 className="mt-2 flex items-center gap-3 text-3xl font-semibold"><Bell size={26} /> Telegram alerts</h1><p className="mt-3 text-sm leading-6 text-[var(--text-secondary)]">Connect your restaurant’s bot to your personal chat or staff group. These settings also apply to your owner website for new orders and waiter requests, plus order-ready alerts from the kitchen.</p></header>
    {connection && <section className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-5"><h2 className="flex items-center gap-2 font-semibold"><CheckCircle2 size={18} />{connection.enabled ? 'Alerts enabled' : 'Alerts paused'}</h2><p className="mt-2 break-words text-sm text-[var(--text-secondary)]">@{connection.botUsername} → {connection.chatTitle}</p><div className="mt-4 flex flex-wrap gap-3"><button className={button} disabled={!!busy} onClick={() => void run('test')}>{busy === 'test' ? 'Sending…' : 'Send test alert'}</button><button className={secondary} disabled={!!busy} onClick={() => void run(connection.enabled ? 'pause' : 'resume')}>{busy === 'pause' || busy === 'resume' ? 'Saving…' : connection.enabled ? 'Pause alerts' : 'Resume alerts'}</button></div></section>}
    <form onSubmit={event => { event.preventDefault(); void run('save') }} className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-5 sm:p-7">
      <fieldset disabled={!!busy} className="space-y-7 disabled:opacity-70">
        <legend className="mb-5 text-lg font-semibold">{connection ? 'Update connection' : 'Connect in three steps'}</legend>
        <section><h2 className="font-semibold">1. Create your restaurant bot</h2><p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Open <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="text-[var(--primary)] underline">BotFather</a> in Telegram. Send <code>/newbot</code>, follow the prompts, then copy the bot token.</p><label className="mt-3 block text-sm font-medium">Bot token<input className={field} type="password" autoComplete="new-password" value={token} onChange={event => { setToken(event.target.value); setChats([]); setChatId('') }} placeholder={connection ? 'Leave blank to keep your saved bot' : 'Paste the token from BotFather'} /></label><p className="mt-2 text-xs text-[var(--text-secondary)]">Your token is encrypted and never displayed after saving.</p></section>
        <section><h2 className="font-semibold">2. Choose where alerts arrive</h2><p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">For yourself: open your bot and tap Start. For your team: add the bot to your staff group and send <code>/start@your_bot_username</code>. Then find your chat below.</p><button type="button" className={`${secondary} mt-3`} onClick={() => void run('find')}>{busy === 'find' ? 'Finding chats…' : 'Find my chat'}</button>{chats.length > 0 && <label className="mt-4 block text-sm font-medium">Available chats<select className={field} value={chatId} onChange={event => setChatId(event.target.value)}><option value="">Choose a chat</option>{chats.map(chat => <option key={chat.id} value={chat.id}>{chat.title} ({chat.id})</option>)}</select></label>}<details className="mt-4 text-sm" open={!chats.length && !!chatId}><summary className="cursor-pointer text-[var(--text-secondary)]">I already know my chat ID</summary><label className="mt-3 block">Chat ID<input className={field} inputMode="text" value={chatId} onChange={event => setChatId(event.target.value)} placeholder="For example: -1001234567890" /></label></details></section>
        <section><h2 className="font-semibold">3. Save and check delivery</h2><p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">Save your connection, then use Send test alert above. Check that the message arrives in the correct chat.</p><button type="submit" disabled={!chatId || (!token && !connection)} className={`${button} mt-4 inline-flex items-center gap-2`}><Send size={16} />{busy === 'save' ? 'Saving…' : 'Save connection'}</button></section>
      </fieldset>
    </form>
    {result.error && <p role="alert" className="rounded-xl border border-[var(--danger)] p-4 text-sm text-[var(--danger)]">{result.error}</p>}
    {result.success && <p role="status" className="rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-4 text-sm">{result.success}</p>}
    <p className="text-xs leading-6 text-[var(--text-secondary)]">Only restaurant admins can change this connection. Alerts go only to this restaurant’s selected chat. <a href="https://core.telegram.org/bots/features#botfather" target="_blank" rel="noopener noreferrer" className="underline">Telegram setup help</a></p>
  </div>
}
