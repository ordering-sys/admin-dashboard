'use client'

import { useState, useTransition } from 'react'
import { Construction, Eye, EyeOff, Loader2, Palette, PartyPopper, Wrench } from 'lucide-react'
import { setFeatureStatus } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'
import { notify } from '@/components/Toast'
import { FEATURE_STATUSES, STATUS_LABELS, type FeatureStatus } from '@/lib/feature-status-shared'
import type { Bilingual } from '@/lib/i18n'
import { Metric, PageHeading, card, useConfirm, type Tone } from '@/components/platform/PlatformUi'

type Feature = { key: string; kind: 'colors' | 'theme'; label: Bilingual; detail: Bilingual; colors: string[]; status: FeatureStatus }

const STATUS_ICON = { available: Eye, maintenance: Wrench, development: Construction, hidden: EyeOff } as const
const STATUS_METRIC_TONE: Record<FeatureStatus, Tone> = { available: 'ok', maintenance: 'warn', development: 'info', hidden: 'muted' }
/** Soft badge colours. */
const STATUS_SOFT: Record<FeatureStatus, string> = {
  available: 'bg-(--fresh-glow) text-(--fresh)',
  maintenance: 'bg-(--primary-glow) text-(--primary)',
  development: 'bg-(--info)/10 text-(--info)',
  hidden: 'bg-(--bg-elevated) text-(--text-secondary)',
}
/** Solid colours for the selected option, so the current status stands out. */
const STATUS_SOLID: Record<FeatureStatus, string> = {
  available: 'bg-(--fresh) text-(--text-invert) shadow-sm',
  maintenance: 'bg-(--primary) text-(--text-invert) shadow-sm',
  development: 'bg-(--info) text-(--text-invert) shadow-sm',
  hidden: 'bg-(--text-secondary) text-(--bg-card) shadow-sm',
}
const STATUS_BORDER: Record<FeatureStatus, string> = {
  available: 'border-l-(--fresh)', maintenance: 'border-l-(--primary)', development: 'border-l-(--info)', hidden: 'border-l-(--bg-border)',
}

type Filter = 'all' | FeatureStatus

/** One card per feature with a 4-way status switch; each change saves at once (and is audited). */
export function FeatureStatusBoard({ features, disabled }: { features: Feature[]; disabled: boolean }) {
  const { t } = useI18n()
  const [statuses, setStatuses] = useState(() => Object.fromEntries(features.map(feature => [feature.key, feature.status])) as Record<string, FeatureStatus>)
  const [saving, setSaving] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [, startTransition] = useTransition()
  const [ask, confirmDialog] = useConfirm()
  const count = (status: FeatureStatus) => features.filter(feature => statuses[feature.key] === status).length

  async function change(feature: Feature, status: FeatureStatus) {
    const previous = statuses[feature.key]
    if (previous === status) return
    // Taking a feature away affects every shop using it right now, so ask first.
    if (previous === 'available' && !await ask({
      icon: STATUS_ICON[status],
      tone: status === 'hidden' ? 'danger' : 'warn',
      title: t(`Set “${feature.label.en}” to ${STATUS_LABELS[status].label.en}?`, `កំណត់ “${feature.label.km}” ជា ${STATUS_LABELS[status].label.km}?`),
      // Matches owner-website getRestaurantVisit: a feature that isn't available falls back to the default look,
      // while each shop's saved choice stays in the database and returns once it is available again.
      message: feature.kind === 'theme'
        ? t('Guest websites using this theme switch to the default look straight away. Each shop’s choice is kept and comes back automatically when you set it to Available again.', 'គេហទំព័រភ្ញៀវដែលកំពុងប្រើរចនាប័ទ្មនេះនឹងប្តូរទៅរូបរាងលំនាំដើមភ្លាមៗ។ ជម្រើសរបស់ហាងនីមួយៗត្រូវបានរក្សាទុក ហើយនឹងត្រឡប់មកវិញដោយស្វ័យប្រវត្តិ នៅពេលអ្នកកំណត់វាជា អាចប្រើបាន ម្តងទៀត។')
        : t('Guest websites using custom colours switch to the default colours straight away. Each shop’s colours are kept and come back automatically when you set it to Available again.', 'គេហទំព័រភ្ញៀវដែលកំពុងប្រើពណ៌ផ្ទាល់ខ្លួននឹងប្តូរទៅពណ៌លំនាំដើមភ្លាមៗ។ ពណ៌របស់ហាងនីមួយៗត្រូវបានរក្សាទុក ហើយនឹងត្រឡប់មកវិញដោយស្វ័យប្រវត្តិ នៅពេលអ្នកកំណត់វាជា អាចប្រើបាន ម្តងទៀត។'),
      confirmLabel: t(`Set to ${STATUS_LABELS[status].label.en}`, `កំណត់ជា ${STATUS_LABELS[status].label.km}`),
    })) return
    setStatuses(current => ({ ...current, [feature.key]: status }))
    setSaving(feature.key)
    startTransition(async () => {
      const result = await setFeatureStatus(feature.key, status)
      setSaving(null)
      if (result.error) {
        setStatuses(current => ({ ...current, [feature.key]: previous }))
        notify('error', result.error)
      } else notify('success', result.success ?? t('Status saved.', 'បានរក្សាទុកស្ថានភាព។'))
    })
  }

  const row = (feature: Feature) => {
    const status = statuses[feature.key]
    const StatusIcon = STATUS_ICON[status]
    const busy = saving === feature.key
    return <li key={feature.key} className={`grid gap-4 border-b border-l-4 border-b-(--bg-border) ${STATUS_BORDER[status]} p-4 transition-colors last:border-b-0 sm:px-6 sm:py-5 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center`}>
      <div className="flex min-w-0 items-start gap-4">
        <span className={`relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl shadow-inner ring-1 ring-black/5 ${status === 'hidden' ? 'opacity-40 grayscale' : ''}`} style={{ background: `linear-gradient(135deg, ${feature.colors.join(', ')})` }} aria-hidden="true">
          {feature.kind === 'colors' && <Palette size={20} className="text-white drop-shadow" />}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">{t(feature.label)}
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_SOFT[status]}`}>
              {busy ? <Loader2 size={11} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <StatusIcon size={11} aria-hidden="true" />}
              {busy ? t('Saving…', 'កំពុងរក្សាទុក…') : t(STATUS_LABELS[status].label)}
            </span>
          </p>
          <p className="mt-1 text-sm leading-6 text-(--text-secondary)">{t(feature.detail)}</p>
          <p className="mt-1 text-xs text-(--text-secondary)"><span className="font-semibold text-(--text-primary)">{t('Shops see:', 'ហាងឃើញ៖')}</span> {t(STATUS_LABELS[status].hint)}</p>
        </div>
      </div>
      <div role="radiogroup" aria-label={t(`Status of ${feature.label.en}`, `ស្ថានភាពនៃ ${feature.label.km}`)}
        className="grid grid-cols-2 gap-1 rounded-xl border border-(--bg-border) bg-(--bg-surface) p-1 sm:inline-grid sm:grid-cols-4 sm:justify-self-start">
        {FEATURE_STATUSES.map(option => {
          const OptionIcon = STATUS_ICON[option]
          const selected = status === option
          return <button key={option} type="button" role="radio" aria-checked={selected} disabled={disabled || busy}
            onClick={() => void change(feature, option)}
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${selected ? STATUS_SOLID[option] : 'text-(--text-secondary) hover:bg-(--bg-card) hover:text-(--text-primary)'}`}>
            <OptionIcon size={14} aria-hidden="true" />{t(STATUS_LABELS[option].label)}
          </button>
        })}
      </div>
    </li>
  }

  const group = (kind: Feature['kind'], title: string, subtitle: string, Icon: typeof Palette) => {
    const items = features.filter(feature => feature.kind === kind && (filter === 'all' || statuses[feature.key] === filter))
    if (!items.length) return null
    return <section className={`${card} overflow-hidden`} aria-labelledby={`group-${kind}`}>
      <div className="flex items-center gap-3 border-b border-(--bg-border) px-4 py-4 sm:px-6">
        <span className="grid size-9 place-items-center rounded-xl bg-(--primary-glow) text-(--primary)"><Icon size={17} aria-hidden="true" /></span>
        <div><h2 id={`group-${kind}`} className="text-base font-semibold">{title}</h2><p className="text-xs text-(--text-secondary)">{subtitle}</p></div>
      </div>
      <ul>{items.map(row)}</ul>
    </section>
  }

  const shown = features.filter(feature => filter === 'all' || statuses[feature.key] === filter).length

  return <div className="grid gap-6">
    {confirmDialog}
    <section aria-label={t('Status summary', 'សេចក្តីសង្ខេបស្ថានភាព')} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {FEATURE_STATUSES.map(status => <Metric key={status} icon={STATUS_ICON[status]} tone={STATUS_METRIC_TONE[status]} label={t(STATUS_LABELS[status].label)} value={count(status)}
        hint={t(`of ${features.length} features`, `ក្នុងចំណោម ${features.length} មុខងារ`)} pressed={filter === status} onClick={() => setFilter(filter === status ? 'all' : status)} />)}
    </section>

    <details className={`${card} group px-4 py-3 sm:px-6`}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold">{t('What each status means', 'អត្ថន័យនៃស្ថានភាពនីមួយៗ')}<span aria-hidden className="text-(--text-secondary) transition group-open:rotate-45">+</span></summary>
      <dl className="grid gap-3 pb-2 pt-2 sm:grid-cols-2 xl:grid-cols-4">
        {FEATURE_STATUSES.map(status => { const Icon = STATUS_ICON[status]; return <div key={status} className="rounded-xl border border-(--bg-border) bg-(--bg-surface) p-3">
          <dt><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_SOFT[status]}`}><Icon size={12} aria-hidden="true" />{t(STATUS_LABELS[status].label)}</span></dt>
          <dd className="mt-2 text-xs leading-5 text-(--text-secondary)">{t(STATUS_LABELS[status].hint)}</dd>
        </div> })}
      </dl>
    </details>

    {filter !== 'all' && <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-(--text-secondary)" role="status">
      <span>{t(`Showing ${shown} ${STATUS_LABELS[filter].label.en.toLowerCase()} features`, `បង្ហាញមុខងារ ${STATUS_LABELS[filter].label.km} ${shown}`)}</span>
      <button type="button" onClick={() => setFilter('all')} className="min-h-10 font-semibold text-(--primary)">{t('Show all', 'បង្ហាញទាំងអស់')}</button>
    </div>}

    {group('colors', t('Colours', 'ពណ៌'), t('Lets shops pick their own accent colours', 'អនុញ្ញាតឱ្យហាងជ្រើសពណ៌ផ្ទាល់ខ្លួន'), Palette)}
    {group('theme', t('Festival themes', 'រចនាប័ទ្មបុណ្យ'), t(`${features.filter(f => f.kind === 'theme').length} seasonal looks for the guest website`, `រូបរាងតាមរដូវ ${features.filter(f => f.kind === 'theme').length} សម្រាប់គេហទំព័រភ្ញៀវ`), PartyPopper)}
    {shown === 0 && <p className={`${card} p-6 text-center text-sm text-(--text-secondary)`}>{t('No features have this status.', 'គ្មានមុខងារណាមានស្ថានភាពនេះទេ។')}</p>}
  </div>
}

/** Page header with icon; a client component so the server page doesn't pass an icon function across. */
export function ThemesHeading({ description }: { description: string }) {
  const { t } = useI18n()
  return <PageHeading icon={Palette} title={t('Themes & features', 'រចនាប័ទ្ម និងមុខងារ')} description={description} />
}
