'use client'

import { useState, type ReactNode } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  Bell,
  BellOff,
  Bot,
  Check,
  CheckCircle2,
  ChefHat,
  Hash,
  KeyRound,
  MessagesSquare,
  PauseCircle,
  PlayCircle,
  PlugZap,
  Send,
  ShieldCheck,
  Users,
  UserRound,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { configureTelegram } from '@/app/(admin)/notifications/actions'
import { useI18n } from '@/components/LanguageProvider'
import { Select } from '@/components/Select'

type Connection = { botUsername: string; chatId: string; chatTitle: string; enabled: boolean }
type Mode = 'find' | 'save' | 'test' | 'pause' | 'resume'

/* Same shapes the server accepts (see app/(admin)/notifications/actions.ts and lib/telegram-api.ts),
   so mistakes show while typing instead of after a round trip. The server still validates everything. */
const TOKEN_PATTERN = /^\d+:[A-Za-z0-9_-]{20,}$/
const CHAT_ID_PATTERN = /^-?\d{1,20}$/

const primaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-2.5 text-sm font-semibold text-(--text-invert) shadow-[0_8px_20px_var(--primary-glow)] transition-[filter] disabled:cursor-not-allowed disabled:opacity-50'

const secondaryBtn =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-5 py-2.5 text-sm font-medium text-(--text-primary) hover:border-[color-mix(in_srgb,var(--primary)_28%,var(--bg-border))] hover:bg-(--bg-hover) transition-colors disabled:cursor-not-allowed disabled:opacity-50'

const commandCls =
  'rounded-md border border-(--bg-border) bg-(--bg-surface) px-1.5 py-0.5 font-mono text-[12px] text-(--text-primary)'

const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card)'

function Field({ label, hint, error, badge, icon, children }: Readonly<{
  label: string
  hint?: string
  error?: string
  badge?: string
  icon: ReactNode
  children: ReactNode
}>) {
  return (
    <label className="block">
      <span className="flex items-center gap-2 text-sm font-semibold">
        {label}
        {badge ? <span className="rounded-full bg-(--bg-elevated) px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-(--text-secondary)">{badge}</span> : null}
      </span>
      <span className={`telegram-field${error ? ' is-invalid' : ''}`}>
        <span className="telegram-field-icon" aria-hidden="true">{icon}</span>
        {children}
      </span>
      {error
        ? <span role="alert" className="mt-2 block text-xs font-medium leading-5 text-(--danger)">{error}</span>
        : hint ? <span className="mt-2 block text-xs font-normal leading-5 text-(--text-secondary)">{hint}</span> : null}
    </label>
  )
}

/** One setup step; the number turns into a check once the step is complete. */
function StepCard({ step, title, done, doneLabel, last, children }: Readonly<{
  step: number
  title: string
  done: boolean
  doneLabel: string
  last?: boolean
  children: ReactNode
}>) {
  return (
    <li className="flex gap-4 sm:gap-5">
      <div className="flex flex-col items-center">
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${done ? 'bg-(--fresh) text-(--text-invert)' : 'bg-(--primary) text-(--text-invert)'}`} aria-hidden="true">
          {done ? <Check size={15} strokeWidth={3} /> : step}
        </span>
        {!last && <span className={`mt-2 w-px flex-1 transition-colors ${done ? 'bg-(--fresh)' : 'bg-(--bg-border)'}`} aria-hidden="true" />}
      </div>
      <div className={`min-w-0 flex-1 ${last ? 'pb-0' : 'pb-8'}`}>
        <h3 className="pt-0.5 text-base font-semibold tracking-tight text-(--text-primary)">
          {title}
          {done && <span className="sr-only"> ({doneLabel})</span>}
        </h3>
        <div className="mt-3 space-y-4">{children}</div>
      </div>
    </li>
  )
}

export function TelegramSetup({ restaurantName, connection }: Readonly<{
  restaurantName: string
  connection: Connection | null
}>) {
  const router = useRouter()
  const { t } = useI18n()
  const [token, setToken] = useState('')
  const [chatId, setChatId] = useState(connection?.chatId ?? '')
  const [chats, setChats] = useState<{ id: string; title: string }[]>([])
  const [busy, setBusy] = useState<Mode | null>(null)

  const tokenTrimmed = token.trim()
  const chatIdTrimmed = chatId.trim()
  const tokenError = tokenTrimmed && !TOKEN_PATTERN.test(tokenTrimmed)
    ? t('This doesn’t look like a bot token. It should look like 123456789:AA… — copy it again from BotFather.', 'នេះមិនមែនជា bot token ទេ។ វាគួរមានទម្រង់ 123456789:AA… — សូមចម្លងម្តងទៀតពី BotFather។')
    : ''
  const chatIdError = chatIdTrimmed && !CHAT_ID_PATTERN.test(chatIdTrimmed)
    ? t('A chat ID is a number, for example -1001234567890.', 'chat ID ជាលេខ ឧទាហរណ៍ -1001234567890។')
    : ''
  const hasBot = Boolean(connection) || (Boolean(tokenTrimmed) && !tokenError)
  const hasChat = Boolean(chatIdTrimmed) && !chatIdError
  const unsavedChange = Boolean(tokenTrimmed) || chatIdTrimmed !== (connection?.chatId ?? '')
  const saved = Boolean(connection) && !unsavedChange
  const canSave = hasBot && hasChat && !tokenError && (!connection || unsavedChange)

  async function run(mode: Mode) {
    if (busy) return
    setBusy(mode)
    try {
      const form = new FormData()
      form.set('bot_token', tokenTrimmed)
      form.set('chat_id', chatIdTrimmed)
      const response = await configureTelegram(mode, form)
      if (response.error) notify('error', response.error)
      if (response.success) notify('success', response.success)
      if (response.chats) {
        setChats(response.chats)
        if (response.chats.length === 1) setChatId(response.chats[0].id)
      }
      if (!response.error && (mode === 'save' || mode === 'pause' || mode === 'resume')) {
        // The token is never kept in the page after it is saved (the server stores it encrypted).
        setToken('')
        setChats([])
        router.refresh()
      }
    } catch {
      notify('error', t('Could not reach the server. Please try again.', 'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនមេបានទេ។ សូមព្យាយាមម្តងទៀត។'))
    } finally {
      setBusy(null)
    }
  }

  const pauseLabel = busy === 'pause' || busy === 'resume'
    ? t('Saving…', 'កំពុងរក្សាទុក…')
    : connection?.enabled ? t('Pause alerts', 'ផ្អាកការជូនដំណឹង') : t('Resume alerts', 'បន្តការជូនដំណឹង')

  const alertTypes = [
    { icon: UtensilsCrossed, label: t('New orders', 'ការកុម្ម៉ង់ថ្មី'), detail: t('Table, items and total', 'តុ មុខម្ហូប និងសរុប') },
    { icon: Bell, label: t('Waiter requests', 'ការហៅអ្នកបម្រើ'), detail: t('When a guest taps Call waiter', 'ពេលភ្ញៀវចុចហៅអ្នកបម្រើ') },
    { icon: ChefHat, label: t('Kitchen ready', 'ផ្ទះបាយរួចរាល់'), detail: t('When an order is ready to serve', 'ពេលការកុម្ម៉ង់រួចរាល់សម្រាប់បម្រើ') },
  ]

  return (
    <div className="telegram-setup mx-auto grid max-w-7xl gap-6 text-(--text-primary) lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
      {/* ── Header (full width) ── */}
      <header className={`${card} order-first relative overflow-hidden bg-[radial-gradient(ellipse_at_100%_0,var(--primary-glow),transparent_55%)] px-6 py-6 sm:px-8 lg:col-span-2`}>
        <div className="flex flex-wrap items-center gap-4 sm:flex-nowrap sm:gap-5">
          <div className="order-1 flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--primary-light),var(--primary-dark))] text-(--text-invert) shadow-[0_10px_28px_var(--primary-glow)]">
            <Send size={22} aria-hidden="true" />
          </div>
          <div className="order-3 min-w-0 basis-full sm:order-2 sm:basis-auto sm:flex-1">
            <span className="inline-flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--primary)_22%,transparent)] bg-(--primary-glow) px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-(--primary)">
              <Bell size={12} aria-hidden="true" />
              {t('NOTIFICATIONS', 'ការជូនដំណឹង')} · {restaurantName}
            </span>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{t('Telegram alerts', 'ការជូនដំណឹង Telegram')}</h1>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-(--text-secondary)">
              {t('Connect a bot to receive instant order alerts in your personal chat or staff group.', 'ភ្ជាប់ bot ដើម្បីទទួលការជូនដំណឹងការកុម្ម៉ង់ភ្លាមៗ ក្នុងការជជែកផ្ទាល់ខ្លួន ឬក្រុមបុគ្គលិក។')}
            </p>
          </div>
          <span className={`order-2 ml-auto inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold sm:order-3 ${connection?.enabled ? 'bg-(--fresh-glow) text-(--fresh)' : 'bg-(--bg-elevated) text-(--text-secondary)'}`}>
            <span className={`size-2 rounded-full ${connection?.enabled ? 'animate-pulse bg-(--fresh) motion-reduce:animate-none' : 'bg-(--text-secondary)'}`} aria-hidden="true" />
            {connection ? (connection.enabled ? t('Live', 'ផ្ទាល់') : t('Paused', 'បានផ្អាក')) : t('Not connected', 'មិនទាន់ភ្ជាប់')}
          </span>
        </div>
      </header>

      {/* ── Setup steps (main column) ── */}
      <section aria-labelledby="setup-heading" className={`${card} overflow-hidden`}>
        <div className="border-b border-(--bg-border) px-6 py-5 sm:px-8">
          <h2 id="setup-heading" className="text-lg font-semibold">
            {connection ? t('Update connection', 'ធ្វើបច្ចុប្បន្នភាពការភ្ជាប់') : t('Connect in three steps', 'ភ្ជាប់ក្នុងបីជំហាន')}
          </h2>
          <p className="mt-1 text-sm leading-6 text-(--text-secondary)">
            {connection
              ? t('Change your bot token or destination chat at any time.', 'អ្នកអាចប្តូរ bot token ឬការជជែកទទួលបានគ្រប់ពេល។')
              : t('Follow the steps below to start receiving Telegram notifications.', 'អនុវត្តតាមជំហានខាងក្រោម ដើម្បីចាប់ផ្តើមទទួលការជូនដំណឹង Telegram។')}
          </p>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (canSave) void run('save') }} className="telegram-setup-form px-6 py-6 sm:px-8 sm:py-7" noValidate>
          <fieldset disabled={!!busy} className="disabled:opacity-70">
            <legend className="sr-only">{connection ? t('Update Telegram connection', 'ធ្វើបច្ចុប្បន្នភាពការភ្ជាប់ Telegram') : t('Set up Telegram connection', 'រៀបចំការភ្ជាប់ Telegram')}</legend>
            <ol>
              <StepCard doneLabel={t('completed', 'បានបញ្ចប់')} step={1} done={hasBot} title={t('Create your restaurant bot', 'បង្កើត bot សម្រាប់ភោជនីយដ្ឋានរបស់អ្នក')}>
                <p className="text-sm leading-6 text-(--text-secondary)">
                  {t('Open', 'បើក')}{' '}
                  <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer" className="font-medium text-(--primary) underline underline-offset-2">BotFather</a>
                  {t(', send ', ' ផ្ញើ ')}<code className={commandCls}>/newbot</code>{t(', then paste the token below.', ' រួចបិទភ្ជាប់ token ខាងក្រោម។')}
                </p>
                <Field
                  label={t('Bot token', 'Bot token')}
                  badge={connection ? t('Optional', 'ស្រេចចិត្ត') : undefined}
                  hint={connection
                    ? t(`Saved bot: @${connection.botUsername}. Leave blank to keep it. Tokens are encrypted and never shown again.`, `bot ដែលបានរក្សាទុក៖ @${connection.botUsername}។ ទុកទទេ ដើម្បីរក្សាវា។ token ត្រូវបានអ៊ិនគ្រីប ហើយមិនបង្ហាញម្តងទៀតទេ។`)
                    : t('Your token is encrypted and never displayed after saving.', 'token របស់អ្នកត្រូវបានអ៊ិនគ្រីប ហើយមិនបង្ហាញម្តងទៀតក្រោយរក្សាទុកទេ។')}
                  error={tokenError}
                  icon={<KeyRound size={16} />}
                >
                  <input
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={token}
                    aria-invalid={Boolean(tokenError)}
                    onChange={(e) => { setToken(e.target.value); setChats([]) }}
                    placeholder={connection ? t('Leave blank to keep your saved bot', 'ទុកទទេ ដើម្បីរក្សា bot ដែលបានរក្សាទុក') : t('Paste the token from BotFather', 'បិទភ្ជាប់ token ពី BotFather')}
                  />
                </Field>
              </StepCard>

              <StepCard doneLabel={t('completed', 'បានបញ្ចប់')} step={2} done={hasChat} title={t('Choose where alerts arrive', 'ជ្រើសរើសកន្លែងទទួលការជូនដំណឹង')}>
                <ul className="grid gap-2 sm:grid-cols-2">
                  <li className="flex items-start gap-2.5 rounded-xl bg-(--bg-elevated) px-3.5 py-3 text-sm leading-6 text-(--text-secondary)">
                    <UserRound size={16} className="mt-1 shrink-0 text-(--primary)" aria-hidden="true" />
                    <span><strong className="font-semibold text-(--text-primary)">{t('Just you', 'តែអ្នកម្នាក់')}</strong>{' — '}{t('open your bot and tap Start.', 'បើក bot របស់អ្នក ហើយចុច Start។')}</span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-(--bg-elevated) px-3.5 py-3 text-sm leading-6 text-(--text-secondary)">
                    <Users size={16} className="mt-1 shrink-0 text-(--primary)" aria-hidden="true" />
                    <span><strong className="font-semibold text-(--text-primary)">{t('Your team', 'ក្រុមរបស់អ្នក')}</strong>{' — '}{t('add the bot to a group, then send ', 'បន្ថែម bot ទៅក្រុម រួចផ្ញើ ')}<code className={commandCls}>/start@your_bot</code>{t('.', '។')}</span>
                  </li>
                </ul>

                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" disabled={!hasBot || Boolean(tokenError)} onClick={() => void run('find')} className={secondaryBtn}>
                    <MessagesSquare size={15} aria-hidden="true" />
                    {busy === 'find' ? t('Finding chats…', 'កំពុងស្វែងរកការជជែក…') : t('Find my chat', 'ស្វែងរកការជជែករបស់ខ្ញុំ')}
                  </button>
                  <p className="text-xs leading-5 text-(--text-secondary)">
                    {hasBot ? t('Looks up chats that have already started your bot.', 'ស្វែងរកការជជែកដែលបានចាប់ផ្តើម bot របស់អ្នករួចហើយ។') : t('Paste a bot token first.', 'សូមបិទភ្ជាប់ bot token ជាមុនសិន។')}
                  </p>
                </div>

                {chats.length > 0 && (
                  <div>
                    <span className="mb-2 block text-sm font-semibold">{t('Available chats', 'ការជជែកដែលមាន')}</span>
                    <Select
                      label={t('Available chats', 'ការជជែកដែលមាន')}
                      placeholder={t('Choose a chat', 'ជ្រើសរើសការជជែក')}
                      value={chats.some(chat => chat.id === chatIdTrimmed) ? chatIdTrimmed : null}
                      options={chats.map(chat => ({ value: chat.id, label: chat.title, detail: chat.id }))}
                      onChange={setChatId}
                    />
                  </div>
                )}

                <Field
                  label={t('Chat ID', 'Chat ID')}
                  badge={chats.length ? t('Or enter manually', 'ឬបញ្ចូលដោយខ្លួនឯង') : undefined}
                  hint={connection ? t('Keep this ID to stay on the current chat, or replace it.', 'រក្សា ID នេះ ដើម្បីនៅលើការជជែកបច្ចុប្បន្ន ឬជំនួសវា។') : t('Paste a chat ID if you already know it.', 'បិទភ្ជាប់ chat ID ប្រសិនបើអ្នកដឹងរួចហើយ។')}
                  error={chatIdError}
                  icon={<Hash size={16} />}
                >
                  <input
                    inputMode="numeric"
                    autoComplete="off"
                    value={chatId}
                    aria-invalid={Boolean(chatIdError)}
                    onChange={(e) => setChatId(e.target.value)}
                    placeholder={t('e.g. -1001234567890', 'ឧ. -1001234567890')}
                  />
                </Field>
              </StepCard>

              <StepCard doneLabel={t('completed', 'បានបញ្ចប់')} step={3} last done={saved} title={t('Save and verify', 'រក្សាទុក និងផ្ទៀងផ្ទាត់')}>
                <p className="text-sm leading-6 text-(--text-secondary)">
                  {t('Save your connection, then send a test alert to confirm the message arrives in the right chat.', 'រក្សាទុកការភ្ជាប់ រួចផ្ញើការជូនដំណឹងសាកល្បង ដើម្បីបញ្ជាក់ថាសារមកដល់ការជជែកត្រឹមត្រូវ។')}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={!canSave} className={primaryBtn}>
                    <Send size={15} aria-hidden="true" />
                    {busy === 'save' ? t('Saving…', 'កំពុងរក្សាទុក…') : connection ? t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ') : t('Save connection', 'រក្សាទុកការភ្ជាប់')}
                  </button>
                  {connection && !unsavedChange && <span className="text-xs text-(--text-secondary)">{t('No changes to save.', 'គ្មានការផ្លាស់ប្តូរដែលត្រូវរក្សាទុកទេ។')}</span>}
                </div>
              </StepCard>
            </ol>
          </fieldset>
        </form>
      </section>

      {/* ── Side panel: status, actions, what you'll get, security ── */}
      <aside className={`grid gap-6 lg:sticky lg:top-28 ${connection ? 'order-first lg:order-none' : ''}`}>
        <section aria-labelledby="connection-heading" className={`${card} overflow-hidden`}>
          <div className="border-b border-(--bg-border) px-5 py-4">
            <div className="flex items-center gap-2.5">
              {connection
                ? connection.enabled
                  ? <CheckCircle2 size={18} className="text-(--fresh)" aria-hidden="true" />
                  : <PauseCircle size={18} className="text-(--text-secondary)" aria-hidden="true" />
                : <PlugZap size={18} className="text-(--primary)" aria-hidden="true" />}
              <h2 id="connection-heading" className="text-base font-semibold">
                {connection
                  ? connection.enabled ? t('Alerts active', 'ការជូនដំណឹងកំពុងដំណើរការ') : t('Alerts paused', 'ការជូនដំណឹងត្រូវបានផ្អាក')
                  : t('Not connected yet', 'មិនទាន់ភ្ជាប់')}
              </h2>
            </div>
            <p className="mt-1 text-sm leading-6 text-(--text-secondary)">
              {connection
                ? connection.enabled
                  ? t('Your restaurant is connected and ready to send notifications.', 'ភោជនីយដ្ឋានរបស់អ្នកបានភ្ជាប់ ហើយត្រៀមផ្ញើការជូនដំណឹង។')
                  : t('No alerts are sent while paused. Resume to start again.', 'មិនមានការជូនដំណឹងត្រូវបានផ្ញើពេលផ្អាកទេ។ សូមបន្ត ដើម្បីចាប់ផ្តើមម្តងទៀត។')
                : t('Finish the steps to start receiving alerts here.', 'បញ្ចប់ជំហាន ដើម្បីចាប់ផ្តើមទទួលការជូនដំណឹងនៅទីនេះ។')}
            </p>
          </div>

          {connection ? (
            <div className="space-y-4 px-5 py-4">
              <dl className="grid gap-2.5">
                <div className="flex items-center gap-3 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3.5 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--primary-glow) text-(--primary)"><Bot size={16} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-(--text-secondary)">{t('Bot', 'Bot')}</dt>
                    <dd className="mt-0.5 truncate text-sm font-medium">@{connection.botUsername}</dd>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3.5 py-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--fresh-glow) text-(--fresh)"><MessagesSquare size={16} aria-hidden="true" /></span>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-(--text-secondary)">{t('Destination chat', 'ការជជែកទទួល')}</dt>
                    <dd className="mt-0.5 truncate text-sm font-medium">{connection.chatTitle}</dd>
                  </div>
                </div>
              </dl>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                <button type="button" disabled={!!busy || !connection.enabled} onClick={() => void run('test')} className={primaryBtn} title={connection.enabled ? undefined : t('Resume alerts to send a test.', 'សូមបន្តការជូនដំណឹង ដើម្បីផ្ញើការសាកល្បង។')}>
                  <Zap size={15} aria-hidden="true" />
                  {busy === 'test' ? t('Sending…', 'កំពុងផ្ញើ…') : t('Send test', 'ផ្ញើសាកល្បង')}
                </button>
                <button type="button" disabled={!!busy} onClick={() => void run(connection.enabled ? 'pause' : 'resume')} className={secondaryBtn}>
                  {connection.enabled ? <BellOff size={15} aria-hidden="true" /> : <PlayCircle size={15} aria-hidden="true" />}
                  {pauseLabel}
                </button>
              </div>
            </div>
          ) : (
            <ol className="space-y-2 px-5 py-4 text-sm">
              {[
                { done: hasBot, label: t('Bot token added', 'បានបន្ថែម bot token') },
                { done: hasChat, label: t('Chat chosen', 'បានជ្រើសរើសការជជែក') },
                { done: false, label: t('Connection saved', 'បានរក្សាទុកការភ្ជាប់') },
              ].map(item => (
                <li key={item.label} className="flex items-center gap-2.5">
                  <span className={`flex size-5 items-center justify-center rounded-full ${item.done ? 'bg-(--fresh) text-(--text-invert)' : 'border border-(--bg-border) text-transparent'}`} aria-hidden="true"><Check size={12} strokeWidth={3} /></span>
                  <span className={item.done ? 'text-(--text-primary)' : 'text-(--text-secondary)'}>{item.label}</span>
                  <span className="sr-only">{item.done ? t('done', 'រួចរាល់') : t('to do', 'មិនទាន់')}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="alert-types-heading" className={`${card} px-5 py-4`}>
          <h2 id="alert-types-heading" className="text-sm font-semibold">{t('What you’ll receive', 'អ្វីដែលអ្នកនឹងទទួល')}</h2>
          <ul className="mt-3 grid gap-2.5">
            {alertTypes.map(({ icon: Icon, label, detail }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-(--primary-glow) text-(--primary)"><Icon size={16} aria-hidden="true" /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-(--text-secondary)">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <p className={`${card} flex items-start gap-2.5 px-5 py-4 text-xs leading-6 text-(--text-secondary)`}>
          <ShieldCheck size={16} className="mt-1 shrink-0 text-(--primary)" aria-hidden="true" />
          <span>
            {t('Only restaurant admins can change this connection. Alerts go only to this restaurant’s selected chat.', 'មានតែអ្នកគ្រប់គ្រងភោជនីយដ្ឋានទេ ដែលអាចប្តូរការភ្ជាប់នេះបាន។ ការជូនដំណឹងផ្ញើទៅតែការជជែកដែលភោជនីយដ្ឋាននេះបានជ្រើសរើសប៉ុណ្ណោះ។')}{' '}
            <a
              href="https://core.telegram.org/bots/features#botfather"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-(--primary) underline underline-offset-2 hover:opacity-80"
              aria-label={t('Telegram setup help (opens in a new tab)', 'ជំនួយការរៀបចំ Telegram (បើកក្នុងផ្ទាំងថ្មី)')}
            >
              {t('Telegram setup help', 'ជំនួយការរៀបចំ Telegram')}<ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </span>
        </p>
      </aside>
    </div>
  )
}
