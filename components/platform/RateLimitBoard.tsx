'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, ChevronDown, Circle, Globe, KeyRound, Loader2, LockOpen, RotateCcw, ShieldAlert, ShieldCheck, SlidersHorizontal, UserRoundX, Wifi } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { notify } from '@/components/Toast'
import { Select } from '@/components/Select'
import { Avatar, Badge, Metric, PageHeading, card, ghostButton, primaryButton, useConfirm } from '@/components/platform/PlatformUi'
import { clearSignInBlocks, resetRateLimit, saveRateLimit, unblockAccount, unblockEmail, unblockNetwork } from '@/app/platform/rate-limit-actions'
import { RATE_LIMIT_RULES, WINDOW_CHOICES, rateLimitProblem, windowLabel, type RateLimitGroup, type RateLimitRule } from '@/lib/rate-limit-rules'
import type { LoadStatus, RateLimitSetting } from '@/lib/rate-limit-settings'
import type { BlockedAccount, BlockedNetwork, SignInBlocks } from '@/lib/rate-limit-blocks'
import type { FormState } from '@/lib/platform-schema'

const ROLE_LABELS: Record<string, { en: string; km: string }> = {
  super_admin: { en: 'Super admin', km: 'អ្នកគ្រប់គ្រងកំពូល' }, admin: { en: 'Shop admin', km: 'អ្នកគ្រប់គ្រងហាង' },
}
const field = 'min-h-10 rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 text-sm text-(--text-primary) transition focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow) disabled:opacity-60'

export function RateLimitBoard({ settings, settingsStatus, blocks, now }: {
  settings: Record<string, RateLimitSetting>; settingsStatus: LoadStatus; blocks: SignInBlocks; now: string
}) {
  const { t } = useI18n()
  const router = useRouter()
  const settingsReady = settingsStatus === 'ready'
  const countersReady = blocks.status === 'ready'
  const [ask, confirmDialog] = useConfirm()
  const rulesOn = RATE_LIMIT_RULES.filter(rule => settings[rule.key]?.enabled).length
  const customised = RATE_LIMIT_RULES.filter(rule => settings[rule.key]?.custom).length
  const blockedCount = blocks.accounts.length + blocks.networks.length

  return <div className="grid gap-6">
    {confirmDialog}
    <PageHeading icon={ShieldCheck} title={t('Rate limits', 'ដែនកំណត់សំណើ')}
      description={t('How many tries people get before they must wait. The defaults are safe; most shops never need to change them.', 'ចំនួនដងដែលមនុស្សអាចសាក មុនពេលត្រូវរង់ចាំ។ តម្លៃលំនាំដើមមានសុវត្ថិភាព ហាងភាគច្រើនមិនចាំបាច់ប្តូរទេ។')} />

    {(settingsStatus === 'unavailable' || blocks.status === 'unavailable') && <section role="alert" className={`${card} flex flex-wrap items-center justify-between gap-3 border-(--danger)/40 p-4 sm:px-6`}>
      <div className="min-w-0">
        <p className="font-semibold">{t('Couldn’t load everything', 'មិនអាចផ្ទុកអ្វីៗទាំងអស់បានទេ')}</p>
        <p className="mt-1 text-sm leading-6 text-(--text-secondary)">{t('The database didn’t answer. Sign-in is still protected. Reload to try again.', 'មូលដ្ឋានទិន្នន័យមិនបានឆ្លើយតបទេ។ ការចូលនៅតែត្រូវបានការពារ។ សូមផ្ទុកឡើងវិញដើម្បីព្យាយាមម្តងទៀត។')}</p>
      </div>
      <button type="button" onClick={() => router.refresh()} className={ghostButton}><RotateCcw size={15} aria-hidden />{t('Reload', 'ផ្ទុកឡើងវិញ')}</button>
    </section>}

    {(settingsStatus === 'missing' || blocks.status === 'missing') && <SetupSteps countersReady={blocks.status !== 'missing'} settingsReady={settingsStatus !== 'missing'} />}

    <section aria-label={t('Summary', 'សេចក្តីសង្ខេប')} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <Metric icon={UserRoundX} tone={blocks.accounts.length ? 'danger' : 'ok'} label={t('Blocked accounts', 'គណនីដែលត្រូវបានរារាំង')} value={blocks.accounts.length} hint={t('Can’t sign in right now', 'មិនអាចចូលបានឥឡូវនេះ')} />
      <Metric icon={Wifi} tone={blocks.networks.length ? 'danger' : 'ok'} label={t('Blocked networks', 'បណ្តាញដែលត្រូវបានរារាំង')} value={blocks.networks.length} hint={t('Every account on them', 'គណនីទាំងអស់នៅលើបណ្តាញនោះ')} />
      <Metric icon={ShieldCheck} tone={rulesOn === RATE_LIMIT_RULES.length ? 'ok' : 'warn'} label={t('Limits on', 'ដែនកំណត់ដែលបើក')} value={`${rulesOn}/${RATE_LIMIT_RULES.length}`} hint={rulesOn === RATE_LIMIT_RULES.length ? t('All protection on', 'ការការពារទាំងអស់បានបើក') : t('Some protection is off', 'ការការពារខ្លះត្រូវបានបិទ')} />
      <Metric icon={SlidersHorizontal} tone="info" label={t('Changed from default', 'បានប្តូរពីលំនាំដើម')} value={customised} hint={t(`of ${RATE_LIMIT_RULES.length} limits`, `ក្នុងចំណោម ${RATE_LIMIT_RULES.length} ដែនកំណត់`)} />
    </section>

    <section className={`${card} overflow-hidden`} aria-labelledby="blocked-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--bg-border) px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-(--danger)/10 text-(--danger)"><ShieldAlert size={17} aria-hidden /></span>
          <div><h2 id="blocked-title" className="text-base font-semibold">{t('Blocked from signing in', 'ត្រូវបានរារាំងមិនឱ្យចូល')}</h2>
            <p className="text-xs text-(--text-secondary)">{t('Blocks end by themselves. Unblock someone to let them in now.', 'ការរារាំងបញ្ចប់ដោយខ្លួនឯង។ ដោះការរារាំងដើម្បីឱ្យពួកគេចូលបានភ្លាម។')}</p></div>
        </div>
        {blockedCount > 0 && <ClearAllButton ask={ask} />}
      </div>
      {!countersReady
        ? <p className="px-4 py-8 text-center text-sm text-(--text-secondary) sm:px-6">{blocks.status === 'missing'
            ? t('Blocks show here once the shared counters are set up (step 1 above).', 'ការរារាំងនឹងបង្ហាញនៅទីនេះ នៅពេលរៀបចំបញ្ជររួម (ជំហានទី 1 ខាងលើ)។')
            : t('Couldn’t load who is blocked. Reload to try again.', 'មិនអាចផ្ទុកអ្នកដែលត្រូវបានរារាំងបានទេ។ សូមផ្ទុកឡើងវិញដើម្បីព្យាយាមម្តងទៀត។')}</p>
        : blockedCount === 0
          ? <div className="flex flex-col items-center px-6 py-10 text-center">
              <span className="grid size-12 place-items-center rounded-2xl bg-(--fresh-glow) text-(--fresh)"><CheckCircle2 size={22} aria-hidden /></span>
              <p className="mt-3 font-semibold">{t('No one is blocked', 'គ្មាននរណាម្នាក់ត្រូវបានរារាំងទេ')}</p>
              <p className="mt-1 max-w-sm text-sm leading-6 text-(--text-secondary)">{t('Anyone who goes over a sign-in limit shows up here.', 'អ្នកណាដែលលើសដែនកំណត់ការចូល នឹងបង្ហាញនៅទីនេះ។')}</p>
            </div>
          : <ul>
              {blocks.accounts.map(account => <AccountRow key={account.emailHash} account={account} now={now} namesUnavailable={blocks.namesUnavailable} />)}
              {blocks.networks.map((network, index) => <NetworkRow key={network.ipHash} network={network} number={index + 1} now={now} namesUnavailable={blocks.namesUnavailable} />)}
            </ul>}
      <UnblockEmailForm disabled={!countersReady} />
    </section>

    <RuleGroup group="sign_in" icon={KeyRound} title={t('Admin sign-in', 'ការចូលផ្ទាំងគ្រប់គ្រង')} subtitle={t('For you, shop owners and staff. Only wrong passwords count.', 'សម្រាប់អ្នក ម្ចាស់ហាង និងបុគ្គលិក។ រាប់តែពាក្យសម្ងាត់ខុសប៉ុណ្ណោះ។')} settings={settings} disabled={!settingsReady} ask={ask} />
    <RuleGroup group="guest" icon={Globe} title={t('Guest website', 'គេហទំព័រភ្ញៀវ')} subtitle={t('Protects each shop’s QR website from bots. Rarely needs changing.', 'ការពារគេហទំព័រ QR របស់ហាងនីមួយៗពីបូត។ កម្រត្រូវការប្តូរ។')} settings={settings} disabled={!settingsReady} ask={ask} collapsible />
  </div>
}

type Ask = ReturnType<typeof useConfirm>[0]

function SetupSteps({ countersReady, settingsReady }: { countersReady: boolean; settingsReady: boolean }) {
  const { t } = useI18n()
  const steps = [
    { done: countersReady, file: 'owner-website/database/RATE-LIMIT-SETUP.sql', what: t('Shares the counters between all servers, and shows who is blocked.', 'ចែករំលែកបញ្ជររវាងម៉ាស៊ីនមេទាំងអស់ និងបង្ហាញអ្នកដែលត្រូវបានរារាំង។') },
    { done: settingsReady, file: 'admin-dashboard/database/RATE-LIMIT-SETTINGS-SETUP.sql', what: t('Lets you change the limits on this page.', 'អនុញ្ញាតឱ្យអ្នកប្តូរដែនកំណត់នៅលើទំព័រនេះ។') },
  ]
  return <section role="status" className={`${card} border-(--primary)/40 p-4 sm:p-6`}>
    <h2 className="font-semibold">{t('Finish setup in Supabase', 'បញ្ចប់ការរៀបចំនៅក្នុង Supabase')}</h2>
    <p className="mt-1 text-sm leading-6 text-(--text-secondary)">{t('Run these files in the SQL editor, in this order. Until then, the default limits below still protect every sign-in.', 'ដំណើរការឯកសារទាំងនេះនៅក្នុង SQL editor តាមលំដាប់នេះ។ រហូតដល់ពេលនោះ ដែនកំណត់លំនាំដើមខាងក្រោមនៅតែការពាររាល់ការចូល។')}</p>
    <ol className="mt-4 grid gap-2">
      {steps.map((step, index) => <li key={step.file} className="flex items-start gap-3 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3">
        {step.done ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-(--fresh)" aria-hidden /> : <Circle size={18} className="mt-0.5 shrink-0 text-(--text-secondary)" aria-hidden />}
        <div className="min-w-0">
          <p className="text-sm font-semibold"><span className="text-(--text-secondary)">{index + 1}.</span> <code className="break-all text-[13px]">{step.file}</code></p>
          <p className="mt-0.5 text-xs leading-5 text-(--text-secondary)">{step.what} · {step.done ? t('Done', 'រួចរាល់') : t('To do', 'ត្រូវធ្វើ')}</p>
        </div>
      </li>)}
    </ol>
  </section>
}

/** "16:42 · in 12 min" in Cambodia time, from the server's clock so it renders the same twice. */
function useUntil(until: string, now: string) {
  const { t, locale } = useI18n()
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Phnom_Penh' }).format(new Date(until))
  const minutes = Math.max(1, Math.ceil((Date.parse(until) - Date.parse(now)) / 60_000))
  const left = minutes >= 60 ? t(`in ${Math.round(minutes / 60)} h`, `ក្នុង ${Math.round(minutes / 60)} ម៉ោង`) : t(`in ${minutes} min`, `ក្នុង ${minutes} នាទី`)
  return t(`Ends ${time} (${left})`, `បញ្ចប់ម៉ោង ${time} (${left})`)
}

/** Runs one action, shows its result as a toast and refreshes the page data. */
function useRun() {
  const { t } = useI18n()
  const router = useRouter()
  const [pending, start] = useTransition()
  const run = (action: () => Promise<FormState>, onDone?: () => void) => start(async () => {
    const result = await action()
    if (result.error) notify('error', result.error)
    else { notify('success', result.success || t('Done.', 'រួចរាល់។')); onDone?.(); router.refresh() }
  })
  return [pending, run] as const
}

function AccountRow({ account, now, namesUnavailable }: { account: BlockedAccount; now: string; namesUnavailable: boolean }) {
  const { t } = useI18n()
  const [pending, run] = useRun()
  const until = useUntil(account.until, now)
  const who = [account.name, account.role ? t(ROLE_LABELS[account.role] ?? { en: 'Staff', km: 'បុគ្គលិក' }) : null, account.restaurant].filter(Boolean).join(' · ')
  return <li className="flex flex-wrap items-center gap-3 border-b border-(--bg-border) px-4 py-4 sm:flex-nowrap sm:px-6">
    <Avatar name={account.email ?? '?'} tone="danger" />
    <div className="min-w-0 flex-1">
      <p className="truncate font-semibold">{account.email ?? (namesUnavailable ? t('Account name unavailable', 'មិនអាចបង្ហាញឈ្មោះគណនីបានទេ') : t('Email with no account', 'អ៊ីមែលដែលគ្មានគណនី'))}</p>
      <p className="truncate text-xs text-(--text-secondary)">{who || (namesUnavailable
        ? t('The account list didn’t load. Reload to see who this is.', 'បញ្ជីគណនីមិនបានផ្ទុកទេ។ សូមផ្ទុកឡើងវិញដើម្បីមើលថាជានរណា។')
        : t('Someone tried an email that isn’t registered.', 'មាននរណាម្នាក់សាកល្បងអ៊ីមែលដែលមិនបានចុះឈ្មោះ។'))}</p>
      <p className="mt-1.5 flex flex-wrap gap-1.5">
        <Badge tone="danger">{t(`${account.tries} tries`, `${account.tries} ដង`)}</Badge>
        <Badge tone="muted">{until}</Badge>
        {account.oneNetworkOnly && <Badge tone="info">{t('On one device or network only', 'នៅលើឧបករណ៍ ឬបណ្តាញមួយប៉ុណ្ណោះ')}</Badge>}
      </p>
    </div>
    <button type="button" disabled={pending} onClick={() => run(() => unblockAccount(account.emailHash))} className={`${ghostButton} w-full sm:w-auto`}>
      {pending ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LockOpen size={15} aria-hidden />}{t('Unblock', 'ដោះការរារាំង')}
    </button>
  </li>
}

function NetworkRow({ network, number, now, namesUnavailable }: { network: BlockedNetwork; number: number; now: string; namesUnavailable: boolean }) {
  const { t } = useI18n()
  const [pending, run] = useRun()
  const until = useUntil(network.until, now)
  const tried = namesUnavailable && !network.accounts.length
    ? t('The account list didn’t load. Reload to see which accounts were tried.', 'បញ្ជីគណនីមិនបានផ្ទុកទេ។ សូមផ្ទុកឡើងវិញដើម្បីមើលគណនីដែលបានសាកល្បង។')
    : network.accounts.length
    ? t(`Accounts tried: ${network.accounts.slice(0, 3).join(', ')}${network.accounts.length > 3 ? ` +${network.accounts.length - 3}` : ''}`, `គណនីដែលបានសាកល្បង៖ ${network.accounts.slice(0, 3).join(', ')}${network.accounts.length > 3 ? ` +${network.accounts.length - 3}` : ''}`)
    : t('No registered account was tried from it.', 'គ្មានគណនីដែលបានចុះឈ្មោះត្រូវបានសាកល្បងពីវាទេ។')
  return <li className="flex flex-wrap items-center gap-3 border-b border-(--bg-border) px-4 py-4 sm:flex-nowrap sm:px-6">
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-(--danger)/10 text-(--danger)"><Wifi size={18} /></span>
    <div className="min-w-0 flex-1">
      {/* Numbered, with a short ID from the hash, so two rows can be told apart on a support call. */}
      <p className="font-semibold">{t(`Network ${number}`, `បណ្តាញទី ${number}`)} <span className="font-mono text-xs font-normal text-(--text-secondary)">ID {network.ipHash.slice(0, 6)}</span></p>
      <p className="truncate text-xs text-(--text-secondary)" title={network.accounts.join(', ')}>{tried}</p>
      <p className="mt-1.5 flex flex-wrap gap-1.5"><Badge tone="danger">{t(`${network.tries} tries`, `${network.tries} ដង`)}</Badge><Badge tone="muted">{until}</Badge></p>
    </div>
    <button type="button" disabled={pending} onClick={() => run(() => unblockNetwork(network.ipHash))} className={`${ghostButton} w-full sm:w-auto`}>
      {pending ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LockOpen size={15} aria-hidden />}{t('Unblock', 'ដោះការរារាំង')}
    </button>
  </li>
}

function ClearAllButton({ ask }: { ask: Ask }) {
  const { t } = useI18n()
  const [pending, run] = useRun()
  return <button type="button" disabled={pending} className={`${ghostButton} hover:border-(--danger)! hover:text-(--danger)!`}
    onClick={async () => {
      if (await ask({ tone: 'danger', icon: LockOpen, title: t('Unblock everyone?', 'ដោះការរារាំងទាំងអស់?'),
        message: t('Every sign-in count starts again from zero, including anyone who may be guessing passwords right now. Guest website limits are not touched.', 'រាល់ការរាប់ការចូលចាប់ផ្តើមពីសូន្យឡើងវិញ រួមទាំងអ្នកដែលប្រហែលជាកំពុងទាយពាក្យសម្ងាត់ឥឡូវនេះ។ ដែនកំណត់គេហទំព័រភ្ញៀវមិនត្រូវបានប៉ះពាល់ទេ។'),
        confirmLabel: t('Unblock everyone', 'ដោះការរារាំងទាំងអស់') })) run(clearSignInBlocks)
    }}>
    {pending ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LockOpen size={15} aria-hidden />}{t('Unblock everyone', 'ដោះការរារាំងទាំងអស់')}
  </button>
}

function UnblockEmailForm({ disabled }: { disabled: boolean }) {
  const { t } = useI18n()
  const [pending, run] = useRun()
  const [email, setEmail] = useState('')
  return <form onSubmit={event => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    run(() => unblockEmail({}, data), () => setEmail(''))
  }} className="flex flex-col gap-3 bg-(--bg-surface) px-4 py-4 sm:flex-row sm:items-end sm:px-6">
    <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-semibold">{t('Unblock an email', 'ដោះការរារាំងអ៊ីមែល')}
      <span className="text-xs font-normal text-(--text-secondary)">{t('For an owner who calls to say they can’t sign in.', 'សម្រាប់ម្ចាស់ហាងដែលទូរស័ព្ទមកថាពួកគេមិនអាចចូលបាន។')}</span>
      <input name="email" type="email" required maxLength={200} autoComplete="off" value={email} onChange={event => setEmail(event.target.value)} disabled={disabled || pending}
        placeholder="owner@example.com" className={`${field} w-full`} />
    </label>
    <button type="submit" disabled={disabled || pending || !email.trim()} className={`${primaryButton} min-h-10`}>
      {pending ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LockOpen size={15} aria-hidden />}{t('Unblock', 'ដោះការរារាំង')}
    </button>
  </form>
}

function RuleGroup({ group, icon: Icon, title, subtitle, settings, disabled, ask, collapsible = false }: {
  group: RateLimitGroup; icon: typeof Globe; title: string; subtitle: string; settings: Record<string, RateLimitSetting>; disabled: boolean; ask: Ask
  /** Folded until opened; the header still says whether everything is on. */
  collapsible?: boolean
}) {
  const { t } = useI18n()
  const rules = RATE_LIMIT_RULES.filter(rule => rule.group === group)
  const off = rules.filter(rule => !settings[rule.key]?.enabled).length
  const changed = rules.filter(rule => settings[rule.key]?.custom).length
  const status = off ? t(`${off} off`, `បិទ ${off}`) : changed ? t(`All on · ${changed} changed`, `បើកទាំងអស់ · បានប្តូរ ${changed}`) : t('All on · defaults', 'បើកទាំងអស់ · លំនាំដើម')
  const header = <div className="flex items-center gap-3 px-4 py-4 sm:px-6">
    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Icon size={17} aria-hidden /></span>
    <div className="min-w-0 flex-1"><h2 id={`rules-${group}`} className="text-base font-semibold">{title}</h2><p className="text-xs text-(--text-secondary)">{subtitle}</p></div>
    <Badge tone={off ? 'warn' : 'ok'}>{status}</Badge>
    {collapsible && <ChevronDown size={18} aria-hidden className="shrink-0 text-(--text-secondary) transition-transform group-open:rotate-180 motion-reduce:transition-none" />}
  </div>
  const list = <ul className="border-t border-(--bg-border)">{rules.map(rule => <RuleRow key={rule.key} rule={rule} saved={settings[rule.key]} disabled={disabled} ask={ask} />)}</ul>
  return collapsible
    ? <details className={`${card} group overflow-hidden`} aria-labelledby={`rules-${group}`}><summary className="cursor-pointer list-none hover:bg-(--bg-hover) [&::-webkit-details-marker]:hidden">{header}</summary>{list}</details>
    : <section className={`${card} overflow-hidden`} aria-labelledby={`rules-${group}`}>{header}{list}</section>
}

function RuleRow({ rule, saved, disabled, ask }: { rule: RateLimitRule; saved: RateLimitSetting; disabled: boolean; ask: Ask }) {
  const { t } = useI18n()
  const [pending, run] = useRun()
  const [limit, setLimit] = useState(String(saved.limit))
  const [windowSeconds, setWindowSeconds] = useState(saved.windowSeconds)
  const [enabled, setEnabled] = useState(saved.enabled)
  // A refresh after saving brings new saved values: show them.
  const [lastSaved, setLastSaved] = useState(saved)
  if (saved !== lastSaved) { setLastSaved(saved); setLimit(String(saved.limit)); setWindowSeconds(saved.windowSeconds); setEnabled(saved.enabled) }

  const value = { limit: Number(limit), windowSeconds, enabled }
  const dirty = value.limit !== saved.limit || windowSeconds !== saved.windowSeconds || enabled !== saved.enabled
  const problem = limit.trim() === '' ? { en: 'Enter a number.', km: 'សូមបញ្ចូលលេខ។' } : rateLimitProblem(rule, value)
  const errorId = `${rule.key}-error`
  const fallback = t(`Default: ${rule.defaultLimit} per ${windowLabel(rule.defaultWindow).en}`, `លំនាំដើម៖ ${rule.defaultLimit} ក្នុង ${windowLabel(rule.defaultWindow).km}`)

  async function save() {
    if (problem) return
    if (rule.group === 'sign_in' && !enabled && saved.enabled && !await ask({ tone: 'danger', icon: ShieldAlert,
      title: t(`Turn off “${rule.label.en}”?`, `បិទ “${rule.label.km}”?`),
      message: t('Without this limit, someone can keep guessing passwords much faster. Only turn it off for a short test.', 'បើគ្មានដែនកំណត់នេះទេ នរណាម្នាក់អាចបន្តទាយពាក្យសម្ងាត់បានលឿនជាងមុនច្រើន។ សូមបិទវាសម្រាប់ការសាកល្បងខ្លីប៉ុណ្ណោះ។'),
      confirmLabel: t('Turn off', 'បិទ') })) return
    run(() => saveRateLimit(rule.key, value.limit, windowSeconds, enabled))
  }
  function cancel() { setLimit(String(saved.limit)); setWindowSeconds(saved.windowSeconds); setEnabled(saved.enabled) }

  return <li className={`grid gap-4 border-b border-l-4 border-b-(--bg-border) p-4 last:border-b-0 sm:px-6 sm:py-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center ${enabled ? 'border-l-(--fresh)' : 'border-l-(--bg-border)'}`}>
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-2 font-semibold">{t(rule.label)}
        {!saved.enabled && <Badge tone="muted">{t('Off', 'បិទ')}</Badge>}
        {saved.custom && saved.enabled && <Badge tone="info">{t('Changed', 'បានប្តូរ')}</Badge>}
      </p>
      <p className="mt-1 text-sm leading-6 text-(--text-secondary)">{t(rule.detail)}</p>
      {saved.custom && <p className="mt-1 text-xs text-(--text-secondary)">{fallback}</p>}
    </div>

    <div className="grid gap-2 xl:justify-items-end">
      <div className={`flex flex-wrap items-center gap-2 text-sm ${enabled ? '' : 'opacity-50'}`}>
        <span className="text-(--text-secondary)">{t('Allow', 'អនុញ្ញាត')}</span>
        <input type="number" inputMode="numeric" min={rule.min} max={rule.max} step={1} value={limit} onChange={event => setLimit(event.target.value)}
          disabled={disabled || pending || !enabled} aria-label={t(`Tries allowed: ${rule.label.en}`, `ចំនួនដងដែលអនុញ្ញាត៖ ${rule.label.km}`)}
          aria-invalid={Boolean(problem)} aria-describedby={problem ? errorId : undefined}
          className={`${field} w-24 text-right tabular-nums ${problem ? 'border-(--danger)' : ''}`} />
        <span className="text-(--text-secondary)">{t('every', 'ក្នុងរយៈ')}</span>
        <div className="w-36"><Select value={windowSeconds} onChange={setWindowSeconds} disabled={disabled || pending || !enabled} align="right"
          label={t(`Time window: ${rule.label.en}`, `រយៈពេល៖ ${rule.label.km}`)}
          options={WINDOW_CHOICES.map(seconds => ({ value: seconds, label: t(windowLabel(seconds)) }))} /></div>
        <Switch on={enabled} onChange={setEnabled} disabled={disabled || pending} label={t(`${rule.label.en} limit`, `ដែនកំណត់ ${rule.label.km}`)} />
      </div>
      {problem && <p id={errorId} role="alert" className="text-xs text-(--danger)">{t(problem)}</p>}
      {(dirty || saved.custom) && <div className="flex flex-wrap gap-2">
        {dirty && <>
          <button type="button" onClick={cancel} disabled={pending} className={ghostButton}>{t('Cancel', 'បោះបង់')}</button>
          <button type="button" onClick={() => void save()} disabled={disabled || pending || Boolean(problem)} className={primaryButton}>
            {pending && <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />}{t('Save', 'រក្សាទុក')}
          </button>
        </>}
        {!dirty && saved.custom && <button type="button" disabled={disabled || pending} onClick={() => run(() => resetRateLimit(rule.key))} className={ghostButton}>
          {pending ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden /> : <RotateCcw size={15} aria-hidden />}{t('Reset to default', 'កំណត់ទៅលំនាំដើមវិញ')}
        </button>}
      </div>}
    </div>
  </li>
}

function Switch({ on, onChange, disabled, label }: { on: boolean; onChange: (on: boolean) => void; disabled: boolean; label: string }) {
  const { t } = useI18n()
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
    className="ml-1 inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-xs font-semibold text-(--text-secondary) disabled:opacity-60">
    <span className={`relative h-6 w-11 rounded-full transition-colors ${on ? 'bg-(--fresh)' : 'bg-(--bg-border)'}`}>
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-[left] motion-reduce:transition-none ${on ? 'left-5.5' : 'left-0.5'}`} />
    </span>
    {on ? t('On', 'បើក') : t('Off', 'បិទ')}
  </button>
}
