'use client'

import { useState } from 'react'
import { Check, Copy, Download, KeyRound, LifeBuoy, ShieldCheck, ShieldOff, Smartphone, UserRound, Users } from 'lucide-react'
import { signOut } from 'next-auth/react'
import type { FormState } from '@/lib/platform-schema'
import { PlatformForm } from '@/components/PlatformForm'
import { changeOwnPassword } from '@/app/platform/actions'
import {
  confirmTwoStep, disableTwoStep, renewBackupCodes, startTwoStep, turnOffSuperAdmin, updateOwnProfile, makeSuperAdminSupport,
} from '@/app/platform/account-actions'
import { useI18n } from '@/components/LanguageProvider'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { Avatar, Badge, PageHeading, card, ghostButton, primaryButton } from '@/components/platform/PlatformUi'

export type SuperAdminRow = { id: string; name: string; email: string; active: boolean; twoStep: boolean; me: boolean; role: 'owner' | 'support' }
type TwoStepInfo = { available: boolean; enabled: boolean; enabledAt: string | null; backupLeft: number }

const CONFIRM_PASSWORD = { name: 'current_password', label: { en: 'Your current password (to confirm)', km: 'ពាក្យសម្ងាត់បច្ចុប្បន្នរបស់អ្នក (ដើម្បីបញ្ជាក់)' }, type: 'password' as const, required: true }

/** After a successful change the old session no longer counts, so sign out once the message has been read. */
async function changeAndSignOut(state: FormState, form: FormData): Promise<FormState> {
  const result = await changeOwnPassword(state, form)
  if (result.success) window.setTimeout(() => { void signOut({ callbackUrl: '/auth/login' }) }, 2500)
  return result
}

function Section({ id, icon: Icon, title, hint, children, aside }: { id: string; icon: typeof KeyRound; title: string; hint: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return <section className={card} aria-labelledby={id}>
    <div className="flex flex-wrap items-center gap-3 border-b border-(--bg-border) px-5 py-4 sm:px-6">
      <span className="grid size-9 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Icon size={17} aria-hidden /></span>
      <div className="min-w-0 flex-1"><h2 id={id} className="text-base font-semibold">{title}</h2>
        <p className="text-xs text-(--text-secondary)">{hint}</p></div>
      {aside}
    </div>
    <div className="p-5 sm:p-6">{children}</div>
  </section>
}

export function PlatformAccount({ name, email, admins, twoStep }: { name: string; email: string; admins: SuperAdminRow[]; twoStep: TwoStepInfo }) {
  const { t } = useI18n()
  return <div className="grid gap-6">
    <PageHeading icon={UserRound} title={t('My account', 'គណនីរបស់ខ្ញុំ')}
      description={t('Your super admin sign-in, and who else can run the platform. Every change here asks for your password.', 'ការចូលជាអ្នកគ្រប់គ្រងប្រព័ន្ធរបស់អ្នក និងអ្នកផ្សេងទៀតដែលអាចគ្រប់គ្រងប្រព័ន្ធ។ រាល់ការផ្លាស់ប្តូរនៅទីនេះត្រូវការពាក្យសម្ងាត់របស់អ្នក។')} />

    <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      <section className={`${card} p-5 sm:p-6 lg:sticky lg:top-6`} aria-label={t('Account', 'គណនី')}>
        <div className="flex items-center gap-3">
          <Avatar name={name || email} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{name || t('Super admin', 'អ្នកគ្រប់គ្រងប្រព័ន្ធ')}</p>
            <p className="truncate text-sm text-(--text-secondary)" title={email}>{email}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge tone="primary" icon={ShieldCheck}>{t('Super admin', 'អ្នកគ្រប់គ្រងប្រព័ន្ធ')}</Badge>
          {twoStep.available && (twoStep.enabled
            ? <Badge tone="ok" icon={Smartphone}>{t('Two-step on', 'ពីរជំហានបើក')}</Badge>
            : <Badge tone="muted" icon={ShieldOff}>{t('Two-step off', 'ពីរជំហានបិទ')}</Badge>)}
        </div>
        <nav className="mt-5 grid gap-1 text-sm" aria-label={t('On this page', 'នៅលើទំព័រនេះ')}>
          {[['profile-title', t('Profile', 'ប្រវត្តិរូប')], ['change-password-title', t('Password', 'ពាក្យសម្ងាត់')], ['two-step-title', t('Two-step sign-in', 'ការចូលពីរជំហាន')], ['admins-title', t('Super admins', 'អ្នកគ្រប់គ្រងប្រព័ន្ធ')]].map(([id, label]) =>
            <a key={id} href={`#${id}`} className="rounded-lg px-2 py-1.5 text-(--text-secondary) hover:bg-(--bg-surface) hover:text-(--text-primary)">{label}</a>)}
        </nav>
      </section>

      <div className="grid gap-6">
        <Section id="profile-title" icon={UserRound} title={t('Profile', 'ប្រវត្តិរូប')} hint={t('Your name, and the email you sign in with.', 'ឈ្មោះរបស់អ្នក និងអ៊ីមែលដែលអ្នកប្រើចូល។')}>
          <div className="max-w-lg">
            <PlatformForm action={updateOwnProfile} values={{ name, email }} fields={[
              { name: 'name', label: { en: 'Name', km: 'ឈ្មោះ' }, required: true },
              { name: 'email', label: { en: 'Sign-in email', km: 'អ៊ីមែលសម្រាប់ចូល' }, type: 'email', required: true },
              CONFIRM_PASSWORD,
            ]} label={t('Save profile', 'រក្សាទុកប្រវត្តិរូប')} />
          </div>
        </Section>

        <Section id="change-password-title" icon={KeyRound} title={t('Change password', 'ប្តូរពាក្យសម្ងាត់')} hint={t('8–72 characters. Use a long phrase you don’t use anywhere else.', '8–72 តួអក្សរ។ សូមប្រើឃ្លាវែងដែលអ្នកមិនប្រើកន្លែងផ្សេង។')}>
          <div className="max-w-lg">
            <PlatformForm action={changeAndSignOut} fields={[
              { name: 'current_password', label: { en: 'Current password', km: 'ពាក្យសម្ងាត់បច្ចុប្បន្ន' }, type: 'password', required: true },
              { name: 'password', label: { en: 'New password', km: 'ពាក្យសម្ងាត់ថ្មី' }, type: 'password', required: true },
              { name: 'confirm_password', label: { en: 'Confirm new password', km: 'បញ្ជាក់ពាក្យសម្ងាត់ថ្មី' }, type: 'password', required: true },
            ]} label={t('Change password', 'ប្តូរពាក្យសម្ងាត់')} />
          </div>
        </Section>

        <TwoStepSection info={twoStep} />
      </div>
    </div>

    <SuperAdmins admins={admins} />
  </div>
}

// --- Two-step sign-in --------------------------------------------------------------------------

function TwoStepSection({ info }: { info: TwoStepInfo }) {
  const { t, lang } = useI18n()
  const status = !info.available ? null : info.enabled
    ? <Badge tone="ok" icon={Check}>{t('On', 'បើក')}</Badge>
    : <Badge tone="muted">{t('Off', 'បិទ')}</Badge>
  return <Section id="two-step-title" icon={Smartphone} title={t('Two-step sign-in', 'ការចូលពីរជំហាន')} aside={status}
    hint={t('Optional. When on, signing in also needs a 6-digit code from your phone, so a stolen password isn’t enough.', 'ស្រេចចិត្ត។ ពេលបើក ការចូលត្រូវការលេខកូដ 6 ខ្ទង់ពីទូរស័ព្ទរបស់អ្នក ដូច្នេះពាក្យសម្ងាត់ដែលត្រូវបានលួចមិនគ្រប់គ្រាន់ទេ។')}>
    {!info.available
      ? <p className="text-sm text-(--text-secondary)">{t('Not available yet: run database/SUPER-ADMIN-2FA-SETUP.sql in Supabase first.', 'មិនទាន់អាចប្រើបានទេ៖ សូមដំណើរការ database/SUPER-ADMIN-2FA-SETUP.sql នៅក្នុង Supabase ជាមុនសិន។')}</p>
      : info.enabled ? <TwoStepOn info={info} since={info.enabledAt ? formatCambodiaDateTime(info.enabledAt, lang) : ''} /> : <TwoStepSetup />}
  </Section>
}

function TwoStepSetup() {
  const { t } = useI18n()
  const [setup, setSetup] = useState<{ qr: string; key: string } | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const begin = async () => {
    setBusy(true); setError('')
    try {
      const result = await startTwoStep()
      if (result.qr && result.key) setSetup({ qr: result.qr, key: result.key })
      else setError(result.error ?? t('An error occurred. Please try again.', 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។'))
    } catch { setError(t('An error occurred. Please try again.', 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។')) } finally { setBusy(false) }
  }
  const confirm = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const result = await confirmTwoStep(code)
      if (result.backupCodes) setCodes(result.backupCodes)
      else setError(result.error ?? t('An error occurred. Please try again.', 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។'))
    } catch { setError(t('An error occurred. Please try again.', 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។')) } finally { setBusy(false) }
  }

  if (codes) return <BackupCodes codes={codes} finish={{
    label: t('Sign in again with a code', 'ចូលម្តងទៀតដោយប្រើលេខកូដ'),
    note: t('Two-step sign-in is on. Sign in once more with your phone to finish.', 'ការចូលពីរជំហានបានបើក។ សូមចូលម្តងទៀតជាមួយទូរស័ព្ទរបស់អ្នកដើម្បីបញ្ចប់។'),
    run: () => { void signOut({ callbackUrl: '/auth/login' }) },
  }} />

  if (!setup) return <div className="grid gap-4">
    <ul className="grid gap-2 text-sm text-(--text-secondary)">
      <li>• {t('Works with Google Authenticator, Microsoft Authenticator, Authy or 1Password.', 'ដំណើរការជាមួយ Google Authenticator, Microsoft Authenticator, Authy ឬ 1Password។')}</li>
      <li>• {t('No internet or SMS needed on your phone.', 'មិនត្រូវការអ៊ីនធឺណិត ឬ SMS លើទូរស័ព្ទទេ។')}</li>
      <li>• {t('You get 10 backup codes in case you lose your phone.', 'អ្នកទទួលបានលេខកូដបម្រុង 10 ក្នុងករណីបាត់ទូរស័ព្ទ។')}</li>
    </ul>
    {error && <p role="alert" className="text-sm text-(--danger)">{error}</p>}
    <div><button type="button" onClick={begin} disabled={busy} className={primaryButton}><ShieldCheck size={16} aria-hidden />{busy ? t('Preparing…', 'កំពុងរៀបចំ…') : t('Turn on two-step sign-in', 'បើកការចូលពីរជំហាន')}</button></div>
  </div>

  return <form onSubmit={confirm} className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)] md:items-start">
    <div className="grid justify-items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- data URL made on the server */}
      <img src={setup.qr} alt={t('QR code for your authenticator app', 'QR កូដសម្រាប់កម្មវិធីផ្ទៀងផ្ទាត់របស់អ្នក')} width={220} height={220} className="rounded-xl border border-(--bg-border) bg-white p-2" />
      <button type="button" className="inline-flex items-center gap-1.5 text-xs font-semibold text-(--primary)"
        onClick={() => { void navigator.clipboard?.writeText(setup.key.replace(/\s/g, '')).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000) }) }}>
        {copied ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}{copied ? t('Key copied', 'បានចម្លងសោ') : t('Can’t scan? Copy the key', 'មិនអាចស្កេន? ចម្លងសោ')}
      </button>
      <code className="text-center text-xs break-all text-(--text-secondary)">{setup.key}</code>
    </div>
    <div className="grid gap-4">
      <ol className="grid gap-2 text-sm">
        <li><strong>1.</strong> {t('Open your authenticator app and tap +.', 'បើកកម្មវិធីផ្ទៀងផ្ទាត់ ហើយចុច +។')}</li>
        <li><strong>2.</strong> {t('Scan the QR code (or paste the key).', 'ស្កេន QR កូដ (ឬបិទភ្ជាប់សោ)។')}</li>
        <li><strong>3.</strong> {t('Type the 6-digit code it shows.', 'វាយលេខកូដ 6 ខ្ទង់ដែលវាបង្ហាញ។')}</li>
      </ol>
      <label className="grid max-w-56 gap-1.5 text-xs font-semibold">{t('6-digit code', 'លេខកូដ 6 ខ្ទង់')}
        <input value={code} onChange={e => { setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6)); setError('') }} inputMode="numeric" autoComplete="one-time-code" autoFocus
          aria-invalid={error ? true : undefined} placeholder="123456"
          className={`min-h-11 rounded-lg border bg-(--bg-surface) px-3 text-lg tracking-[0.4em] ${error ? 'border-(--danger)' : 'border-(--bg-border)'}`} />
      </label>
      {error && <p role="alert" className="text-sm text-(--danger)">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || code.length !== 6} className={primaryButton}>{busy ? t('Checking…', 'កំពុងពិនិត្យ…') : t('Confirm and turn on', 'បញ្ជាក់ ហើយបើក')}</button>
        <button type="button" onClick={() => { setSetup(null); setCode(''); setError('') }} className={ghostButton}>{t('Cancel', 'បោះបង់')}</button>
      </div>
    </div>
  </form>
}

function TwoStepOn({ info, since }: { info: TwoStepInfo; since: string }) {
  const { t } = useI18n()
  const [mode, setMode] = useState<'idle' | 'codes' | 'off'>('idle')
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const low = info.backupLeft <= 3

  const renew = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      const result = await renewBackupCodes(code)
      if (result.backupCodes) setCodes(result.backupCodes)
      else setError(result.error ?? t('An error occurred. Please try again.', 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។'))
    } catch { setError(t('An error occurred. Please try again.', 'មានបញ្ហាកើតឡើង។ សូមព្យាយាមម្តងទៀត។')) } finally { setBusy(false) }
  }

  if (codes) return <BackupCodes codes={codes} finish={{ label: t('Done', 'រួចរាល់'), note: t('Your old backup codes no longer work.', 'លេខកូដបម្រុងចាស់របស់អ្នកលែងដំណើរការហើយ។'), run: () => { setCodes(null); setMode('idle'); setCode('') } }} />

  return <div className="grid gap-5">
    <dl className="grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-(--bg-border) p-3"><dt className="text-xs text-(--text-secondary)">{t('Turned on', 'បានបើក')}</dt><dd className="mt-1 text-sm font-semibold">{since || '—'}</dd></div>
      <div className={`rounded-xl border p-3 ${low ? 'border-(--danger)' : 'border-(--bg-border)'}`}><dt className="text-xs text-(--text-secondary)">{t('Backup codes left', 'លេខកូដបម្រុងនៅសល់')}</dt>
        <dd className={`mt-1 text-sm font-semibold ${low ? 'text-(--danger)' : ''}`}>{info.backupLeft} / 10{low ? ` · ${t('make new ones', 'បង្កើតថ្មី')}` : ''}</dd></div>
    </dl>

    {mode === 'idle' && <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => setMode('codes')} className={ghostButton}><LifeBuoy size={16} aria-hidden />{t('New backup codes', 'លេខកូដបម្រុងថ្មី')}</button>
      <button type="button" onClick={() => setMode('off')} className={`${ghostButton} hover:border-(--danger)! hover:text-(--danger)!`}><ShieldOff size={16} aria-hidden />{t('Turn off', 'បិទ')}</button>
    </div>}

    {mode === 'codes' && <form onSubmit={renew} className="grid max-w-lg gap-3 rounded-xl border border-(--bg-border) p-4">
      <p className="text-sm">{t('Enter the current code from your app. Your old backup codes will stop working.', 'បញ្ចូលលេខកូដបច្ចុប្បន្នពីកម្មវិធីរបស់អ្នក។ លេខកូដបម្រុងចាស់នឹងលែងដំណើរការ។')}</p>
      <input value={code} onChange={e => { setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6)); setError('') }} inputMode="numeric" autoComplete="one-time-code" autoFocus placeholder="123456"
        aria-label={t('6-digit code', 'លេខកូដ 6 ខ្ទង់')} className="min-h-11 max-w-56 rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 text-lg tracking-[0.4em]" />
      {error && <p role="alert" className="text-sm text-(--danger)">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || code.length !== 6} className={primaryButton}>{busy ? t('Checking…', 'កំពុងពិនិត្យ…') : t('Make new codes', 'បង្កើតលេខកូដថ្មី')}</button>
        <button type="button" onClick={() => { setMode('idle'); setCode(''); setError('') }} className={ghostButton}>{t('Cancel', 'បោះបង់')}</button>
      </div>
    </form>}

    {mode === 'off' && <div className="grid max-w-lg gap-3 rounded-xl border border-(--bg-border) p-4">
      <p className="text-sm">{t('Without it, your password alone opens every restaurant on the platform.', 'បើគ្មានវា ពាក្យសម្ងាត់តែមួយរបស់អ្នកអាចបើកភោជនីយដ្ឋានទាំងអស់លើប្រព័ន្ធ។')}</p>
      <PlatformForm action={disableTwoStep} tone="danger" label={t('Turn off two-step sign-in', 'បិទការចូលពីរជំហាន')}
        confirmMessage={t('Turn off two-step sign-in for your account?', 'បិទការចូលពីរជំហានសម្រាប់គណនីរបស់អ្នក?')} fields={[
          CONFIRM_PASSWORD,
          { name: 'code', label: { en: 'Code from your app, or a backup code', km: 'លេខកូដពីកម្មវិធី ឬលេខកូដបម្រុង' }, required: true },
        ]} />
      <div><button type="button" onClick={() => setMode('idle')} className={ghostButton}>{t('Cancel', 'បោះបង់')}</button></div>
    </div>}
  </div>
}

function BackupCodes({ codes, finish }: { codes: string[]; finish: { label: string; note: string; run: () => void } }) {
  const { t } = useI18n()
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = codes.join('\n')
  const download = () => {
    const url = URL.createObjectURL(new Blob([`${t('Backup codes — each works once', 'លេខកូដបម្រុង — នីមួយៗប្រើបានតែម្តង')}\n\n${text}\n`], { type: 'text/plain' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: 'backup-codes.txt' })
    link.click()
    URL.revokeObjectURL(url)
    setSaved(true)
  }
  return <div className="grid max-w-xl gap-4">
    <p className="rounded-xl bg-(--primary-glow) p-3 text-sm text-(--primary)">{finish.note}</p>
    <div>
      <h3 className="font-semibold">{t('Save your backup codes', 'រក្សាទុកលេខកូដបម្រុងរបស់អ្នក')}</h3>
      <p className="text-sm text-(--text-secondary)">{t('If you lose your phone, each code signs you in once. They won’t be shown again.', 'ប្រសិនបើអ្នកបាត់ទូរស័ព្ទ លេខកូដនីមួយៗអាចចូលបានតែម្តង។ វានឹងមិនបង្ហាញម្តងទៀតទេ។')}</p>
    </div>
    <ul className="grid grid-cols-2 gap-2 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3 font-mono text-sm sm:grid-cols-2" aria-label={t('Backup codes', 'លេខកូដបម្រុង')}>
      {codes.map(code => <li key={code} className="rounded-lg bg-(--bg-card) px-3 py-2 text-center tracking-wider">{code}</li>)}
    </ul>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={ghostButton} onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setSaved(true) }) }}>
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}{copied ? t('Copied', 'បានចម្លង') : t('Copy', 'ចម្លង')}</button>
      <button type="button" className={ghostButton} onClick={download}><Download size={16} aria-hidden />{t('Download .txt', 'ទាញយក .txt')}</button>
    </div>
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} className="size-4" />
      {t('I saved these codes somewhere safe', 'ខ្ញុំបានរក្សាទុកលេខកូដទាំងនេះនៅកន្លែងសុវត្ថិភាព')}
    </label>
    <div><button type="button" disabled={!saved} onClick={finish.run} className={primaryButton}>{finish.label}</button></div>
  </div>
}

// --- Super admins ------------------------------------------------------------------------------

/**
 * Read-only list. Adding, turning back on and resetting two-step happen in the database
 * (database/ADD-SUPER-ADMIN.sql); only "Turn off" is offered here, for a compromised account.
 */
function SuperAdmins({ admins }: { admins: SuperAdminRow[] }) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  const activeCount = admins.filter(admin => admin.active).length
  // Only owners manage other super admins; a support helper just sees the list.
  const iAmOwner = admins.find(admin => admin.me)?.role === 'owner'

  return <Section id="admins-title" icon={Users} title={t('Super admins', 'អ្នកគ្រប់គ្រងប្រព័ន្ធ')}
    hint={t(`${activeCount} active. Owners have full control; support helpers can look and help but not change money, plans or settings. To add one, turn one back on or reset a lost phone, use database/ADD-SUPER-ADMIN.sql in Supabase.`, `${activeCount} សកម្ម។ ម្ចាស់មានសិទ្ធិពេញលេញ អ្នកជំនួយអាចមើល និងជួយ ប៉ុន្តែមិនអាចផ្លាស់ប្តូរប្រាក់ គម្រោង ឬការកំណត់បានទេ។ ដើម្បីបន្ថែម បើកវិញ ឬកំណត់ទូរស័ព្ទបាត់ឡើងវិញ សូមប្រើ database/ADD-SUPER-ADMIN.sql នៅក្នុង Supabase។`)}>
    <ul className="divide-y divide-(--bg-border)">
      {admins.map(admin => <li key={admin.id} className="py-3 first:pt-0 last:pb-0">
        <div className="flex flex-wrap items-center gap-3">
          <Avatar name={admin.name || admin.email} tone={admin.active ? 'primary' : 'muted'} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{admin.name || admin.email}{admin.me && <span className="ml-2 text-xs font-normal text-(--text-secondary)">({t('you', 'អ្នក')})</span>}</p>
            <p className="truncate text-sm text-(--text-secondary)">{admin.email}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {admin.role === 'support' ? <Badge tone="muted">{t('Support', 'ជំនួយ')}</Badge> : <Badge tone="info">{t('Owner', 'ម្ចាស់')}</Badge>}
            {admin.active ? <Badge tone="ok">{t('Active', 'សកម្ម')}</Badge> : <Badge tone="muted">{t('Turned off', 'បានបិទ')}</Badge>}
            {admin.twoStep ? <Badge tone="info" icon={Smartphone}>{t('Two-step', 'ពីរជំហាន')}</Badge> : <Badge tone="muted">{t('Password only', 'តែពាក្យសម្ងាត់')}</Badge>}
          </div>
          {iAmOwner && !admin.me && admin.active && open !== admin.id &&
            <button type="button" onClick={() => setOpen(admin.id)} className={ghostButton}>{t('Manage', 'គ្រប់គ្រង')}</button>}
        </div>
        {open === admin.id && <div className="mt-3 max-w-lg rounded-xl border border-(--bg-border) bg-(--bg-surface) p-4">
          <p className="mb-3 text-sm">{t('For an account that may be compromised. They are signed out at once and can’t sign in until turned back on in the database. Their history is kept.', 'សម្រាប់គណនីដែលអាចត្រូវបានលួច។ ពួកគេនឹងចាកចេញភ្លាម ហើយមិនអាចចូលបានរហូតដល់បើកវិញនៅក្នុងមូលដ្ឋានទិន្នន័យ។ ប្រវត្តិរបស់ពួកគេត្រូវបានរក្សាទុក។')}</p>
          <PlatformForm action={turnOffSuperAdmin.bind(null, admin.id)} tone="danger" fields={[CONFIRM_PASSWORD]} label={t('Turn off', 'បិទ')} />
          {admin.role === 'owner' && <div className="mt-4 border-t border-(--bg-border) pt-4">
            <p className="mb-3 text-sm">{t('Change to support: they can still look at everything, view a shop read-only, sign people out and answer support requests, but can’t change money, plans, shops or settings. Making someone an owner again is done in the database (ADD-SUPER-ADMIN.sql, section 6).', 'ប្តូរទៅជាជំនួយ៖ ពួកគេនៅតែអាចមើលគ្រប់យ៉ាង មើលហាងដោយមិនកែប្រែ ចាកចេញមនុស្ស និងឆ្លើយសំណើជំនួយ ប៉ុន្តែមិនអាចផ្លាស់ប្តូរប្រាក់ គម្រោង ហាង ឬការកំណត់បានទេ។ ការធ្វើឱ្យនរណាម្នាក់ជាម្ចាស់វិញ ត្រូវធ្វើនៅក្នុងមូលដ្ឋានទិន្នន័យ (ADD-SUPER-ADMIN.sql ផ្នែកទី 6)។')}</p>
            <PlatformForm action={makeSuperAdminSupport.bind(null, admin.id)} fields={[CONFIRM_PASSWORD]} label={t('Change to support', 'ប្តូរទៅជាជំនួយ')} />
          </div>}
          <button type="button" onClick={() => setOpen(null)} className={`${ghostButton} mt-3`}>{t('Close', 'បិទ')}</button>
        </div>}
      </li>)}
    </ul>
  </Section>
}
