'use client'

import { useState, type ReactNode } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import {
  Bell,
  BellOff,
  Bot,
  CheckCircle2,
  ChefHat,
  Hash,
  KeyRound,
  MessagesSquare,
  PauseCircle,
  PlayCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  UserRound,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { configureTelegram, type TelegramResult } from '@/app/(admin)/notifications/actions'

type Connection = { botUsername: string; chatId: string; chatTitle: string; enabled: boolean }

const primaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--text-invert)] shadow-[0_8px_20px_var(--primary-glow)] hover:opacity-90 transition-opacity disabled:opacity-50'

const secondaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-5 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:border-[color-mix(in_srgb,var(--primary)_28%,var(--bg-border))] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50'

const commandCls =
  'rounded-md border border-[var(--bg-border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--text-primary)]'

function Field({
  label,
  hint,
  badge,
  icon,
  children,
}: Readonly<{
  label: string
  hint?: string
  badge?: string
  icon: ReactNode
  children: ReactNode
}>) {
  return (
    <label className="block">
      <span className="flex items-center gap-2">
        {label}
        {badge ? (
          <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            {badge}
          </span>
        ) : null}
      </span>
      <span className="telegram-field">
        <span className="telegram-field-icon" aria-hidden="true">{icon}</span>
        {children}
      </span>
      {hint ? <span className="mt-2 block text-xs font-normal leading-5 text-[var(--text-secondary)]">{hint}</span> : null}
    </label>
  )
}

function StepCard({
  step,
  title,
  last,
  children,
}: Readonly<{
  step: number
  title: string
  last?: boolean
  children: React.ReactNode
}>) {
  return (
    <div className="flex gap-4 sm:gap-5">
      <div className="flex flex-col items-center">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-bold text-[var(--text-invert)]">
          {step}
        </span>
        {!last && <span className="mt-2 w-px flex-1 bg-[var(--bg-border)]" aria-hidden="true" />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? 'pb-0' : 'pb-8'}`}>
        <h3 className="pt-0.5 text-base font-semibold tracking-tight text-[var(--text-primary)]">{title}</h3>
        <div className="mt-3 space-y-4">{children}</div>
      </div>
    </div>
  )
}

export function TelegramSetup({
  restaurantName,
  connection,
}: Readonly<{
  restaurantName: string
  connection: Connection | null
}>) {
  const router = useRouter()
  const [token, setToken] = useState('')
  const [chatId, setChatId] = useState(connection?.chatId ?? '')
  const [chats, setChats] = useState<{ id: string; title: string }[]>([])
  const [, setResult] = useState<TelegramResult>({})
  const [busy, setBusy] = useState<string | null>(null)

  async function run(mode: 'find' | 'save' | 'test' | 'pause' | 'resume') {
    if (busy) return
    setBusy(mode)
    setResult({})
    try {
      const form = new FormData()
      form.set('bot_token', token)
      form.set('chat_id', chatId)
      const response = await configureTelegram(mode, form)
      setResult(response)
      if (response.error) notify('error', response.error)
      if (response.success) notify('success', response.success)
      if (response.chats) {
        setChats(response.chats)
        if (response.chats.length === 1) setChatId(response.chats[0].id)
      }
      if (!response.error && mode !== 'find' && mode !== 'test') {
        setToken('')
        router.refresh()
      }
    } catch {
      notify('error', 'Could not reach the server. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  let pauseLabel = 'Resume alerts'
  if (busy === 'pause' || busy === 'resume') pauseLabel = 'Saving…'
  else if (connection?.enabled) pauseLabel = 'Pause alerts'

  return (
    <div className="telegram-setup mx-auto max-w-3xl space-y-6 text-[var(--text-primary)]">
      <header className="relative overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[radial-gradient(ellipse_at_100%_0,var(--primary-glow),transparent_55%)] bg-[color:var(--bg-card)] px-6 py-7 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--primary)_22%,transparent)] bg-[var(--primary-glow)] px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-[var(--primary)]">
              <Bell size={12} aria-hidden="true" />
              NOTIFICATIONS · {restaurantName}
            </span>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">Telegram alerts</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--text-secondary)]">
              Connect a bot to receive instant order alerts in your personal chat or staff group.
            </p>
          </div>
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--primary-light),var(--primary-dark))] text-[var(--text-invert)] shadow-[0_10px_28px_var(--primary-glow)]">
            <Send size={22} aria-hidden="true" />
          </div>
        </div>

        <ul className="mt-6 grid gap-2 sm:grid-cols-3">
          {[
            { icon: UtensilsCrossed, label: 'New orders' },
            { icon: Bell, label: 'Waiter requests' },
            { icon: ChefHat, label: 'Kitchen ready' },
          ].map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm font-medium"
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-[var(--primary-glow)] text-[var(--primary)]">
                <Icon size={15} aria-hidden="true" />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </header>

      {connection && (
        <section
          aria-labelledby="connection-heading"
          className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]"
        >
          <div className="border-b border-[var(--bg-border)] px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-center gap-2.5">
              {connection.enabled
                ? <CheckCircle2 size={18} className="text-[var(--fresh)]" aria-hidden="true" />
                : <PauseCircle size={18} className="text-[var(--text-secondary)]" aria-hidden="true" />}
              <h2 id="connection-heading" className="text-lg font-semibold">
                {connection.enabled ? 'Alerts active' : 'Alerts paused'}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  connection.enabled
                    ? 'bg-[var(--fresh-glow)] text-[var(--fresh)]'
                    : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${connection.enabled ? 'animate-pulse bg-[var(--fresh)]' : 'bg-[var(--text-secondary)]'}`}
                  aria-hidden="true"
                />
                {connection.enabled ? 'Live' : 'Paused'}
              </span>
            </div>
            <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
              Your restaurant is connected and ready to send notifications.
            </p>
          </div>

          <div className="px-6 py-5 sm:px-8">
            <dl className="mb-5 grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-4 py-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-glow)] text-[var(--primary)]">
                  <Bot size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[var(--text-secondary)]">Bot</dt>
                  <dd className="mt-0.5 truncate text-sm font-medium">@{connection.botUsername}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-4 py-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--fresh-glow)] text-[var(--fresh)]">
                  <MessagesSquare size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dt className="text-xs font-medium text-[var(--text-secondary)]">Destination chat</dt>
                  <dd className="mt-0.5 truncate text-sm font-medium">{connection.chatTitle}</dd>
                </div>
              </div>
            </dl>

            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={!!busy} onClick={() => void run('test')} className={primaryBtn}>
                <Zap size={15} aria-hidden="true" />
                {busy === 'test' ? 'Sending…' : 'Send test alert'}
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => void run(connection.enabled ? 'pause' : 'resume')}
                className={secondaryBtn}
              >
                {connection.enabled
                  ? <BellOff size={15} aria-hidden="true" />
                  : <PlayCircle size={15} aria-hidden="true" />}
                {pauseLabel}
              </button>
            </div>
          </div>
        </section>
      )}

      <section
        aria-labelledby="setup-heading"
        className="overflow-hidden rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)]"
      >
        <div className="border-b border-[var(--bg-border)] px-6 py-5 sm:px-8">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-glow)] text-[var(--primary)]">
              <Sparkles size={16} aria-hidden="true" />
            </span>
            <div>
              <h2 id="setup-heading" className="text-lg font-semibold">
                {connection ? 'Update connection' : 'Connect in three steps'}
              </h2>
              <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
                {connection
                  ? 'Change your bot token or destination chat at any time.'
                  : 'Follow the steps below to start receiving Telegram notifications.'}
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); void run('save') }}
          className="telegram-setup-form px-6 py-6 sm:px-8 sm:py-7"
        >
          <fieldset disabled={!!busy} className="disabled:opacity-70">
            <legend className="sr-only">{connection ? 'Update Telegram connection' : 'Set up Telegram connection'}</legend>

            <StepCard step={1} title="Create your restaurant bot">
              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                Open{' '}
                <a
                  href="https://t.me/BotFather"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-[var(--primary)] underline underline-offset-2"
                >
                  BotFather
                </a>
                , send <code className={commandCls}>/newbot</code>, then paste the token below.
              </p>
              <Field
                label="Bot token"
                badge={connection ? 'Optional' : undefined}
                hint="Your token is encrypted and never displayed after saving."
                icon={<KeyRound size={16} />}
              >
                <input
                  type="password"
                  autoComplete="new-password"
                  value={token}
                  onChange={(e) => { setToken(e.target.value); setChats([]) }}
                  placeholder={connection ? 'Leave blank to keep your saved bot' : 'Paste the token from BotFather'}
                />
              </Field>
            </StepCard>

            <StepCard step={2} title="Choose where alerts arrive">
              <ul className="grid gap-2 sm:grid-cols-2">
                <li className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-elevated)] px-3.5 py-3 text-sm leading-6 text-[var(--text-secondary)]">
                  <UserRound size={16} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[var(--text-primary)]">Just you</strong>
                    {' — '}open your bot and tap Start.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-[var(--bg-elevated)] px-3.5 py-3 text-sm leading-6 text-[var(--text-secondary)]">
                  <Users size={16} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold text-[var(--text-primary)]">Your team</strong>
                    {' — '}add the bot to a group, then send <code className={commandCls}>/start@your_bot</code>.
                  </span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void run('find')} className={secondaryBtn}>
                  <MessagesSquare size={15} aria-hidden="true" />
                  {busy === 'find' ? 'Finding chats…' : 'Find my chat'}
                </button>
                <p className="text-xs text-[var(--text-secondary)]">Looks up chats that have already started your bot.</p>
              </div>

              {chats.length > 0 && (
                <Field label="Available chats" icon={<MessagesSquare size={16} />}>
                  <select value={chatId} onChange={(e) => setChatId(e.target.value)}>
                    <option value="">Choose a chat</option>
                    {chats.map((chat) => (
                      <option key={chat.id} value={chat.id}>
                        {chat.title} ({chat.id})
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <Field
                label="Chat ID"
                badge={chats.length ? 'Or enter manually' : undefined}
                hint={connection ? 'Keep this ID to stay on the current chat, or replace it.' : 'Paste a chat ID if you already know it.'}
                icon={<Hash size={16} />}
              >
                <input
                  inputMode="text"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  placeholder="e.g. -1001234567890"
                />
              </Field>
            </StepCard>

            <StepCard step={3} last title="Save and verify">
              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                Save your connection, then send a test alert to confirm the message arrives in the right chat.
              </p>
              <button
                type="submit"
                disabled={!chatId || (!token && !connection)}
                className={primaryBtn}
              >
                <Send size={15} aria-hidden="true" />
                {busy === 'save' ? 'Saving…' : 'Save connection'}
              </button>
            </StepCard>
          </fieldset>
        </form>
      </section>

      <p className="flex items-start gap-2.5 text-xs leading-6 text-[var(--text-secondary)]">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[var(--primary)]" aria-hidden="true" />
        <span>
          Only restaurant admins can change this connection. Alerts go only to this restaurant&apos;s selected chat.{' '}
          <a
            href="https://core.telegram.org/bots/features#botfather"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--primary)] underline underline-offset-2 hover:opacity-80"
          >
            Telegram setup help ↗
          </a>
        </span>
      </p>
    </div>
  )
}
