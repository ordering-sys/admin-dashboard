'use client'

import type { ReactNode } from 'react'
import { Building2, CalendarDays, DoorClosed, DoorOpen, Headset, Info, Mail, Settings2, ShieldCheck } from 'lucide-react'
import { PlatformForm } from '@/components/PlatformForm'
import { savePlatformRecord, saveSupportContact } from '@/app/platform/actions'
import type { FormField } from '@/lib/platform-schema'
import { useI18n } from '@/components/LanguageProvider'
import { Badge, Metric, PageHeading, card } from '@/components/platform/PlatformUi'

export type SettingsRow = { id: string; name: string; support_email: string; trial_days: number; onboarding: string
  support_phone: string; support_telegram: string
  /** False until database/SUPPORT-CONTACT-SETUP.sql adds the phone and Telegram columns. */
  contactReady: boolean }

export function PlatformSettings({ settings, fields, guide }: { settings: SettingsRow | null; fields: FormField[]; guide: ReactNode }) {
  const { t } = useI18n()
  const open = settings?.onboarding === 'open'

  return <div className="grid gap-6">
    <PageHeading icon={Settings2} title={t('System settings', 'ការកំណត់ប្រព័ន្ធ')}
      description={t('Platform identity and onboarding defaults. The support email is published on the public Plans page.', 'អត្តសញ្ញាណប្រព័ន្ធ និងតម្លៃលំនាំដើមនៃការចុះឈ្មោះ។ អ៊ីមែលជំនួយត្រូវបានផ្សព្វផ្សាយនៅទំព័រគម្រោងសាធារណៈ។')} />

    {settings
      ? <section aria-label={t('Current settings', 'ការកំណត់បច្ចុប្បន្ន')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          <Metric icon={Building2} label={t('Platform name', 'ឈ្មោះប្រព័ន្ធ')} value={<span className="block truncate text-lg sm:text-xl">{settings.name || '—'}</span>} />
          <Metric icon={Mail} tone="info" label={t('Support email', 'អ៊ីមែលជំនួយ')} value={<span className="block truncate text-lg sm:text-xl" title={settings.support_email}>{settings.support_email || '—'}</span>} hint={t('Shown on the Plans page', 'បង្ហាញលើទំព័រគម្រោង')} />
          <Metric icon={CalendarDays} label={t('Default trial', 'ការសាកល្បងលំនាំដើម')} value={t(`${settings.trial_days} days`, `${settings.trial_days} ថ្ងៃ`)} />
          <Metric icon={open ? DoorOpen : DoorClosed} tone={open ? 'ok' : 'warn'} label={t('Client onboarding', 'ការចុះឈ្មោះអតិថិជន')} value={open ? t('Open', 'បើក') : t('Paused', 'បានផ្អាក')} />
        </section>
      : <div role="status" className={`${card} flex items-start gap-3 border-(--primary) bg-(--primary-glow) p-4`}>
          <Info size={18} className="mt-0.5 shrink-0 text-(--primary)" aria-hidden />
          <div><p className="text-sm font-semibold">{t('Finish setting up your platform', 'បញ្ចប់ការរៀបចំប្រព័ន្ធរបស់អ្នក')}</p><p className="mt-1 text-sm text-(--text-secondary)">{t('Fill in the form below to publish your platform name and support email.', 'បំពេញទម្រង់ខាងក្រោម ដើម្បីផ្សព្វផ្សាយឈ្មោះប្រព័ន្ធ និងអ៊ីមែលជំនួយរបស់អ្នក។')}</p></div>
        </div>}

    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className={card} aria-labelledby="settings-form-title">
        <div className="border-b border-(--bg-border) px-5 py-4 sm:px-6">
          <h2 id="settings-form-title" className="text-base font-semibold">{settings ? t('Edit settings', 'កែការកំណត់') : t('Configure platform', 'កំណត់រចនាសម្ព័ន្ធប្រព័ន្ធ')}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-(--text-secondary)"><ShieldCheck size={13} aria-hidden />{t('Changes apply immediately and are recorded in the audit log.', 'ការផ្លាស់ប្តូរអនុវត្តភ្លាមៗ ហើយត្រូវបានកត់ត្រាក្នុងកំណត់ត្រាសវនកម្ម។')}</p>
        </div>
        <div className="max-w-2xl p-5 sm:p-6">
          <PlatformForm key={settings?.id ?? 'settings-create'} action={savePlatformRecord.bind(null, 'settings', settings?.id ?? null)} fields={fields} values={settings ?? { trial_days: 14, onboarding: 'paused' }} label={settings ? t('Save settings', 'រក្សាទុកការកំណត់') : t('Create settings', 'បង្កើតការកំណត់')} />
        </div>
      </section>

      {settings && <section className={`${card} lg:col-start-1`} aria-labelledby="contact-title">
        <div className="flex items-center gap-3 border-b border-(--bg-border) px-5 py-4 sm:px-6">
          <span className="grid size-9 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Headset size={17} aria-hidden /></span>
          <div><h2 id="contact-title" className="text-base font-semibold">{t('Owner support contact', 'ទំនាក់ទំនងជំនួយសម្រាប់ម្ចាស់ហាង')}</h2>
            <p className="text-xs text-(--text-secondary)">{t('Shown in the Upgrade and Renew box, with the support email.', 'បង្ហាញក្នុងប្រអប់ ដំឡើង និង បន្ត ជាមួយអ៊ីមែលជំនួយ។')}</p></div>
        </div>
        <div className="max-w-2xl p-5 sm:p-6">
          {settings.contactReady ? <PlatformForm action={saveSupportContact} values={{ support_phone: settings.support_phone, support_telegram: settings.support_telegram }} label={t('Save contact', 'រក្សាទុកទំនាក់ទំនង')} fields={[
            { name: 'support_phone', label: { en: 'Phone (optional)', km: 'ទូរស័ព្ទ (ស្រេចចិត្ត)' } },
            { name: 'support_telegram', label: { en: 'Telegram username (optional), e.g. @yourshop', km: 'ឈ្មោះ Telegram (ស្រេចចិត្ត) ឧ. @yourshop' } },
          ]} />
            : <p className="rounded-xl bg-(--bg-elevated) p-4 text-sm leading-6 text-(--text-secondary)">{t('To add phone and Telegram, run', 'ដើម្បីបន្ថែមទូរស័ព្ទ និង Telegram សូមដំណើរការ')} <code className="font-semibold text-(--text-primary)">database/SUPPORT-CONTACT-SETUP.sql</code> {t('in Supabase, then reload.', 'នៅក្នុង Supabase រួចផ្ទុកឡើងវិញ។')}</p>}
        </div>
      </section>}

      <aside className="grid gap-4 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section className={`${card} p-5`} aria-labelledby="onboarding-title">
          <div className="flex items-center justify-between gap-3">
            <h2 id="onboarding-title" className="text-sm font-semibold">{t('Onboarding status', 'ស្ថានភាពការចុះឈ្មោះ')}</h2>
            <Badge tone={!settings ? 'muted' : open ? 'ok' : 'warn'} icon={open ? DoorOpen : DoorClosed}>{!settings ? t('Not configured', 'មិនទាន់កំណត់') : open ? t('Open', 'បើក') : t('Paused', 'បានផ្អាក')}</Badge>
          </div>
          <p className="mt-3 text-sm leading-6 text-(--text-secondary)">{open
            ? t('Visitors can send subscription enquiries from the public Plans page.', 'អ្នកទស្សនាអាចផ្ញើការសាកសួរអំពីការជាវពីទំព័រគម្រោងសាធារណៈ។')
            : t('Plans stay visible, but the enquiry buttons are hidden. Set onboarding to Open to receive enquiries.', 'គម្រោងនៅតែបង្ហាញ ប៉ុន្តែប៊ូតុងសាកសួរត្រូវបានលាក់។ សូមកំណត់ការចុះឈ្មោះជា បើក ដើម្បីទទួលការសាកសួរ។')}</p>
        </section>

        {/* What a visitor sees for the enquiry button, from the saved values. */}
        <section className={`${card} p-5`} aria-labelledby="preview-title">
          <h2 id="preview-title" className="text-sm font-semibold">{t('Public preview', 'មើលជាមុនសាធារណៈ')}</h2>
          <div className="mt-3 rounded-xl border border-dashed border-(--bg-border) bg-(--bg-surface) p-4">
            <p className="text-xs text-(--text-secondary)">{settings?.name || t('Your platform', 'ប្រព័ន្ធរបស់អ្នក')}</p>
            <p className="mt-1 font-semibold">{t('Pro plan', 'គម្រោង Pro')}</p>
            <span className={`mt-3 flex min-h-10 items-center justify-center rounded-lg text-sm font-semibold ${open && settings?.support_email ? 'bg-(--primary) text-(--text-invert)' : 'bg-(--bg-elevated) text-(--text-secondary)'}`}>{open && settings?.support_email ? t('Email to subscribe', 'ផ្ញើអ៊ីមែលដើម្បីជាវ') : t('Enquiries paused', 'ការសាកសួរបានផ្អាក')}</span>
            {open && settings?.support_email && <p className="mt-2 truncate text-center text-[11px] text-(--text-secondary)">{settings.support_email}</p>}
          </div>
        </section>
      </aside>
    </div>

    <details className={`${card} group p-5 sm:p-6`}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">{t('How plans & subscriptions are set up', 'របៀបរៀបចំគម្រោង និងការជាវ')}<span aria-hidden className="text-(--text-secondary) transition group-open:rotate-45">+</span></summary>
      <div className="mt-4">{guide}</div>
    </details>
  </div>
}
