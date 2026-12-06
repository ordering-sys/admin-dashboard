import Link from 'next/link'
import { ArrowRight, CircleAlert, CircleCheck, CircleMinus, type LucideIcon } from 'lucide-react'
import { platformToday, requirePlatformStaff } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang, getT } from '@/lib/i18n-server'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { bakongTokenStatus, getBakongConfig } from '@/lib/bakong/server'
import { r2PublicBaseUrl } from '@/lib/r2'

export const dynamic = 'force-dynamic'

type Level = 'ok' | 'warn' | 'bad' | 'off'
type Failure = { restaurant_id: string | null; source: string; detail: string | null; created_at: string; restaurant: { name: string } | null }
type Cron = { scheduled?: boolean; last_run_at?: string | null; last_status?: string | null; last_message?: string | null } | null

const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card)'
const WINDOW_DAYS = 7
const missing = (code?: string) => code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883'

const LEVEL: Record<Level, { icon: LucideIcon; text: string; tone: string }> = {
  ok: { icon: CircleCheck, text: 'text-(--fresh)', tone: 'bg-(--fresh)/10 text-(--fresh)' },
  warn: { icon: CircleAlert, text: 'text-(--primary)', tone: 'bg-(--primary-glow) text-(--primary)' },
  bad: { icon: CircleAlert, text: 'text-(--danger)', tone: 'bg-(--danger)/10 text-(--danger)' },
  off: { icon: CircleMinus, text: 'text-(--text-secondary)', tone: 'bg-(--bg-elevated) text-(--text-secondary)' },
}

/**
 * One place to see what needs a person: KHQR payments, Telegram messages that weren't delivered,
 * the daily plan job and the server settings. Read-only; each section links to where it's fixed.
 */
export default async function PlatformHealthPage() {
  await requirePlatformStaff()
  const t = await getT()
  const lang = await getLang()
  const db = createAdminClient()
  const since = windowStart()
  const today = platformToday()

  const [payments, failures, jobs, health] = await Promise.all([
    db.from('platform_payments').select('id, status, note, resolved_at, created_at').gte('created_at', since).limit(2000),
    db.from('platform_delivery_failures').select('restaurant_id, source, detail, created_at, restaurant:platform_restaurants(name)').gte('created_at', since).order('created_at', { ascending: false }).limit(500),
    db.from('platform_daily_jobs').select('run_on, ran_at').eq('job', 'subscriptions').order('run_on', { ascending: false }).limit(1),
    db.rpc('platform_health'),
  ])
  // A payment needs a person when Bakong's answer didn't match, or it was paid but not applied.
  const needsPerson = await db.from('platform_payments').select('id', { count: 'exact', head: true })
    .is('resolved_at', null).or('status.eq.failed,and(status.eq.paid,note.not.is.null)')

  // Payments
  const recent = (payments.data ?? []) as { status: string }[]
  const paidCount = recent.filter(row => row.status === 'paid').length
  const expiredCount = recent.filter(row => row.status === 'expired').length
  const openCount = needsPerson.count ?? 0
  const paymentsLevel: Level = payments.error && missing(payments.error.code) ? 'off' : payments.error || needsPerson.error ? 'warn' : openCount > 0 ? 'bad' : 'ok'

  // Telegram
  const failRows = (failures.data ?? []) as unknown as Failure[]
  const failSetup = !(failures.error && missing(failures.error.code))
  const byShop = new Map<string, { name: string; count: number; last: Failure }>()
  for (const row of failRows) {
    const key = row.restaurant_id ?? 'none'
    const entry = byShop.get(key)
    if (entry) entry.count++
    else byShop.set(key, { name: row.restaurant?.name ?? t('Unknown shop', 'ហាងមិនស្គាល់'), count: 1, last: row })
  }
  const telegramLevel: Level = !failSetup ? 'off' : failures.error ? 'warn' : failRows.length > 0 ? 'bad' : 'ok'

  // Daily job
  const lastJob = (jobs.data?.[0] ?? null) as { run_on: string; ran_at: string } | null
  const jobsSetup = !(jobs.error && missing(jobs.error.code))
  const cron = (health.data as { cron?: Cron } | null)?.cron ?? null
  const cronOk = cron?.scheduled && (!cron.last_status || cron.last_status === 'succeeded')
  const jobLevel: Level = !jobsSetup ? 'off' : !lastJob ? 'warn' : lastJob.run_on === today ? (cron && cron.scheduled && !cronOk ? 'warn' : 'ok') : 'warn'

  // Server settings (only whether they are set; values are never shown)
  const token = bakongTokenStatus()
  const settings: { label: string; level: Level; note: string }[] = [
    { label: 'NEXTAUTH_SECRET', level: (process.env.NEXTAUTH_SECRET?.length ?? 0) >= 16 ? 'ok' : 'bad', note: t('Sign-in, two-step sign-in and View as shop depend on it. Never change it once live.', 'ការចូល ការចូលពីរជំហាន និងការមើលជាហាង ពឹងផ្អែកលើវា។ កុំប្តូរវាពេលដំណើរការជាផ្លូវការ។') },
    { label: 'TELEGRAM_BOT_TOKEN', level: process.env.TELEGRAM_BOT_TOKEN ? 'ok' : 'warn', note: t('Shared bot for shops without their own bot, and for your alerts.', 'bot រួមសម្រាប់ហាងដែលគ្មាន bot ផ្ទាល់ខ្លួន និងសម្រាប់ការជូនដំណឹងរបស់អ្នក។') },
    { label: 'PLATFORM_ALERT_CHAT_ID', level: process.env.PLATFORM_ALERT_CHAT_ID ? 'ok' : 'warn', note: t('Your own chat for payment alerts and the daily reminder summary.', 'ការជជែកផ្ទាល់ខ្លួនរបស់អ្នកសម្រាប់ការជូនដំណឹងការបង់ប្រាក់ និងសង្ខេបការរំលឹកប្រចាំថ្ងៃ។') },
    { label: 'Bakong KHQR', level: !getBakongConfig() ? 'off' : token?.level === 'expired' ? 'bad' : token?.level === 'soon' ? 'warn' : 'ok',
      note: !getBakongConfig() ? t('Not set up: owners can’t pay online.', 'មិនទាន់រៀបចំ៖ ម្ចាស់ហាងមិនអាចបង់អនឡាញបានទេ។')
        : token?.level === 'expired' ? t('The Bakong token has expired. Get a new one from the Bakong Open API now.', 'Bakong token បានផុតកំណត់។ សូមយក token ថ្មីពី Bakong Open API ឥឡូវនេះ។')
        : token?.days != null ? t(`Token valid for ${token.days} more day(s). It lasts about 90 days.`, `Token នៅមានសុពលភាព ${token.days} ថ្ងៃទៀត។ វាមានរយៈពេលប្រហែល 90 ថ្ងៃ។`)
        : t('Set up.', 'បានរៀបចំ។') },
    { label: 'R2 image storage', level: r2PublicBaseUrl() ? 'ok' : 'warn', note: t('Menu and website photos are uploaded here.', 'រូបភាពម៉ឺនុយ និងគេហទំព័រត្រូវបានផ្ទុកនៅទីនេះ។') },
  ]
  const settingsLevel: Level = settings.some(row => row.level === 'bad') ? 'bad' : settings.some(row => row.level === 'warn') ? 'warn' : 'ok'

  const summary: { id: string; label: string; level: Level; value: string }[] = [
    { id: 'payments', label: t('KHQR payments', 'ការបង់ប្រាក់ KHQR'), level: paymentsLevel, value: paymentsLevel === 'off' ? t('Not set up', 'មិនទាន់រៀបចំ') : openCount ? t(`${openCount} need a person`, `${openCount} ត្រូវការមនុស្ស`) : t('Nothing to check', 'គ្មានអ្វីត្រូវពិនិត្យ') },
    { id: 'telegram', label: t('Telegram messages', 'សារ Telegram'), level: telegramLevel, value: telegramLevel === 'off' ? t('Not set up', 'មិនទាន់រៀបចំ') : failRows.length ? t(`${failRows.length} not delivered`, `${failRows.length} មិនបានផ្ញើ`) : t('All delivered', 'បានផ្ញើទាំងអស់') },
    { id: 'daily', label: t('Daily plan job', 'ការងារគម្រោងប្រចាំថ្ងៃ'), level: jobLevel, value: jobLevel === 'off' ? t('Not set up', 'មិនទាន់រៀបចំ') : lastJob?.run_on === today ? t('Ran today', 'បានដំណើរការថ្ងៃនេះ') : t('Not run today', 'មិនទាន់ដំណើរការថ្ងៃនេះ') },
    { id: 'settings', label: t('Server settings', 'ការកំណត់ម៉ាស៊ីនមេ'), level: settingsLevel, value: settingsLevel === 'ok' ? t('All set', 'រៀបចំរួច') : t('Check below', 'ពិនិត្យខាងក្រោម') },
  ]

  const when = (iso: string) => formatCambodiaDateTime(iso, lang)
  const notSetUp = <p className="px-6 pb-6 text-sm text-(--text-secondary)">{t('Run database/PLATFORM-OPS-SETUP.sql in Supabase to turn this on.', 'សូមដំណើរការ database/PLATFORM-OPS-SETUP.sql ក្នុង Supabase ដើម្បីបើកវា។')}</p>

  return <div className="grid gap-6">
    <header>
      <span className="admin-eyebrow">{t('System owner', 'ម្ចាស់ប្រព័ន្ធ')}</span>
      <h1 className="mt-3 text-3xl font-semibold">{t('Health', 'សុខភាពប្រព័ន្ធ')}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-(--text-secondary)">{t(`What needs a person, from the last ${WINDOW_DAYS} days: payments, Telegram messages that weren’t delivered, the daily plan job and the server settings.`, `អ្វីដែលត្រូវការមនុស្ស ក្នុងរយៈពេល ${WINDOW_DAYS} ថ្ងៃចុងក្រោយ៖ ការបង់ប្រាក់ សារ Telegram ដែលមិនបានផ្ញើ ការងារគម្រោងប្រចាំថ្ងៃ និងការកំណត់ម៉ាស៊ីនមេ។`)}</p>
    </header>

    <section aria-label={t('Summary', 'សង្ខេប')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {summary.map(item => {
        const { icon: Icon, text } = LEVEL[item.level]
        return <a key={item.id} href={`#${item.id}`} className={`${card} flex items-start gap-3 p-5 transition-colors hover:border-(--primary)`}>
          <Icon size={22} className={`mt-0.5 shrink-0 ${text}`} aria-hidden />
          <span className="min-w-0"><span className="block text-sm text-(--text-secondary)">{item.label}</span><span className="mt-1 block text-lg font-semibold">{item.value}</span></span>
        </a>
      })}
    </section>

    <section id="payments" aria-labelledby="payments-title" className={card}>
      <div className="flex flex-wrap items-center gap-3 p-6"><h2 id="payments-title" className="flex-1 text-lg font-semibold">{t('KHQR payments', 'ការបង់ប្រាក់ KHQR')}</h2><Pill level={paymentsLevel}>{summary[0].value}</Pill></div>
      {paymentsLevel === 'off' ? <p className="px-6 pb-6 text-sm text-(--text-secondary)">{t('Run database/BAKONG-PAYMENT-SETUP.sql to take payments online.', 'សូមដំណើរការ database/BAKONG-PAYMENT-SETUP.sql ដើម្បីទទួលការបង់ប្រាក់អនឡាញ។')}</p> :
        <div className="grid gap-3 px-6 pb-6 text-sm">
          <p>{t(`Last ${WINDOW_DAYS} days: ${paidCount} paid, ${expiredCount} QR code(s) expired unpaid.`, `${WINDOW_DAYS} ថ្ងៃចុងក្រោយ៖ បានបង់ ${paidCount}, កូដ QR ${expiredCount} ផុតកំណត់ដោយមិនបានបង់។`)}</p>
          {openCount > 0 && <p className="text-(--danger)">{t(`${openCount} payment(s) need a person: the amount didn’t match, or money arrived but the plan wasn’t applied.`, `ការបង់ប្រាក់ ${openCount} ត្រូវការមនុស្ស៖ ចំនួនមិនត្រូវគ្នា ឬប្រាក់បានមកដល់ ប៉ុន្តែគម្រោងមិនត្រូវបានអនុវត្ត។`)}</p>}
          <Link href="/platform/payments" className="inline-flex w-fit items-center gap-1.5 font-semibold text-(--primary) hover:underline">{t('Open KHQR payments', 'បើកការបង់ប្រាក់ KHQR')}<ArrowRight size={15} aria-hidden /></Link>
        </div>}
    </section>

    <section id="telegram" aria-labelledby="telegram-title" className={card}>
      <div className="flex flex-wrap items-center gap-3 p-6"><h2 id="telegram-title" className="flex-1 text-lg font-semibold">{t('Telegram messages not delivered', 'សារ Telegram ដែលមិនបានផ្ញើ')}</h2><Pill level={telegramLevel}>{summary[1].value}</Pill></div>
      {!failSetup ? notSetUp : byShop.size === 0 ? <p className="px-6 pb-6 text-sm text-(--text-secondary)">{t('Every shop message (order ready, waiter calls, plan reminders) was delivered.', 'សារហាងទាំងអស់ (ការកុម្ម៉ង់រួចរាល់ ការហៅបុគ្គលិក ការរំលឹកគម្រោង) ត្រូវបានផ្ញើ។')}</p> :
        <>
          <p className="px-6 pb-3 text-sm text-(--text-secondary)">{t('Usually the shop removed the bot from its group or blocked it. Ask the owner to open Notifications in their admin and send a test message.', 'ជាធម្មតាហាងបានដក bot ចេញពីក្រុម ឬបានរារាំងវា។ សូមស្នើម្ចាស់ហាងបើក ការជូនដំណឹង ក្នុងផ្ទាំងគ្រប់គ្រង ហើយផ្ញើសារសាកល្បង។')}</p>
          <ul className="divide-y divide-(--bg-border) border-t border-(--bg-border)">
            {[...byShop.values()].sort((a, b) => b.count - a.count).map(entry => <li key={entry.name + entry.last.created_at} className="flex flex-wrap items-center gap-3 px-6 py-3.5 text-sm">
              <span className="min-w-0 flex-1"><span className="block font-semibold">{entry.name}</span><span className="block text-(--text-secondary)">{sourceLabel(entry.last.source, t)}{entry.last.detail ? ` · ${entry.last.detail}` : ''}</span></span>
              <span className="text-(--text-secondary)">{t(`${entry.count}× · last ${when(entry.last.created_at)}`, `${entry.count}ដង · ចុងក្រោយ ${when(entry.last.created_at)}`)}</span>
            </li>)}
          </ul>
        </>}
    </section>

    <section id="daily" aria-labelledby="daily-title" className={card}>
      <div className="flex flex-wrap items-center gap-3 p-6"><h2 id="daily-title" className="flex-1 text-lg font-semibold">{t('Daily plan job', 'ការងារគម្រោងប្រចាំថ្ងៃ')}</h2><Pill level={jobLevel}>{summary[2].value}</Pill></div>
      {!jobsSetup ? <p className="px-6 pb-6 text-sm text-(--text-secondary)">{t('Run database/SUBSCRIPTION-UPKEEP-SETUP.sql in Supabase to turn this on.', 'សូមដំណើរការ database/SUBSCRIPTION-UPKEEP-SETUP.sql ក្នុង Supabase ដើម្បីបើកវា។')}</p> :
        <dl className="grid gap-4 px-6 pb-6 text-sm sm:grid-cols-2">
          <div><dt className="text-(--text-secondary)">{t('App run (plans + Telegram reminders)', 'ដំណើរការដោយកម្មវិធី (គម្រោង + ការរំលឹក Telegram)')}</dt>
            <dd className="mt-1 font-medium">{lastJob ? when(lastJob.ran_at) : t('Never yet', 'មិនទាន់ដែល')}</dd>
            <dd className="mt-1 text-(--text-secondary)">{t('Runs once a day, the first time anyone opens the admin.', 'ដំណើរការម្តងក្នុងមួយថ្ងៃ នៅពេលដែលនរណាម្នាក់បើកផ្ទាំងគ្រប់គ្រងលើកដំបូង។')}</dd></div>
          <div><dt className="text-(--text-secondary)">{t('Backup run in Supabase (pg_cron, 08:05)', 'ដំណើរការបម្រុងក្នុង Supabase (pg_cron ម៉ោង 08:05)')}</dt>
            <dd className="mt-1 font-medium">{health.error ? (missing(health.error.code) ? t('Run PLATFORM-OPS-SETUP.sql to see it', 'ដំណើរការ PLATFORM-OPS-SETUP.sql ដើម្បីមើលវា') : t('Could not check', 'មិនអាចពិនិត្យបានទេ'))
              : !cron ? t('pg_cron isn’t turned on in this project', 'pg_cron មិនទាន់បើកក្នុងគម្រោងនេះទេ')
              : !cron.scheduled ? t('Not scheduled: run SUBSCRIPTION-UPKEEP-SETUP.sql again', 'មិនទាន់កំណត់ពេល៖ ដំណើរការ SUBSCRIPTION-UPKEEP-SETUP.sql ម្តងទៀត')
              : cron.last_run_at ? `${when(cron.last_run_at)} · ${cron.last_status === 'succeeded' ? t('succeeded', 'ជោគជ័យ') : cron.last_status ?? ''}` : t('Scheduled, not run yet', 'បានកំណត់ពេល មិនទាន់ដំណើរការ')}</dd>
            {cron?.last_status && cron.last_status !== 'succeeded' && cron.last_message && <dd className="mt-1 text-(--danger)">{cron.last_message}</dd>}</div>
        </dl>}
    </section>

    <section id="settings" aria-labelledby="settings-title" className={card}>
      <div className="flex flex-wrap items-center gap-3 p-6"><h2 id="settings-title" className="flex-1 text-lg font-semibold">{t('Server settings', 'ការកំណត់ម៉ាស៊ីនមេ')}</h2><Pill level={settingsLevel}>{summary[3].value}</Pill></div>
      <p className="px-6 pb-3 text-sm text-(--text-secondary)">{t('Only whether each one is set; values are never shown.', 'បង្ហាញតែថាតើនីមួយៗត្រូវបានកំណត់ឬទេ តម្លៃមិនដែលបង្ហាញទេ។')}</p>
      <ul className="divide-y divide-(--bg-border) border-t border-(--bg-border)">
        {settings.map(row => <li key={row.label} className="flex flex-wrap items-center gap-3 px-6 py-3.5 text-sm">
          <span className="min-w-0 flex-1"><code className="font-semibold">{row.label}</code><span className="block text-(--text-secondary)">{row.note}</span></span>
          <Pill level={row.level}>{row.level === 'ok' ? t('OK', 'ល្អ') : row.level === 'off' ? t('Off', 'បិទ') : row.level === 'bad' ? t('Fix now', 'ជួសជុលឥឡូវ') : t('Missing', 'ខ្វះ')}</Pill>
        </li>)}
      </ul>
    </section>
  </div>
}

/** Start of the window this page looks at (a request-time value, read once per request). */
function windowStart() {
  return new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString()
}

function Pill({ level, children }: { level: Level; children: React.ReactNode }) {
  const { icon: Icon, tone } = LEVEL[level]
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${tone}`}><Icon size={13} aria-hidden />{children}</span>
}

function sourceLabel(source: string, t: (en: string, km: string) => string) {
  if (source === 'order_ready') return t('Order ready', 'ការកុម្ម៉ង់រួចរាល់')
  if (source === 'waiter_call') return t('Waiter call', 'ការហៅបុគ្គលិក')
  if (source === 'plan_reminder') return t('Plan reminder', 'ការរំលឹកគម្រោង')
  return t('Message', 'សារ')
}
