'use client'

import { useState, useTransition } from 'react'
import { Construction, Eye, EyeOff, Palette, PartyPopper, Wrench } from 'lucide-react'
import { setFeatureStatus } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'
import { notify } from '@/components/Toast'
import { FEATURE_STATUSES, STATUS_LABELS, type FeatureStatus } from '@/lib/feature-status-shared'
import type { Bilingual } from '@/lib/i18n'

type Feature = { key: string; kind: 'colors' | 'theme'; label: Bilingual; detail: Bilingual; colors: string[]; status: FeatureStatus }

const STATUS_ICON = { available: Eye, maintenance: Wrench, development: Construction, hidden: EyeOff } as const
const STATUS_TONE: Record<FeatureStatus, string> = {
  available: 'bg-(--fresh-glow) text-(--fresh)',
  maintenance: 'bg-(--primary-glow) text-(--primary)',
  development: 'bg-[color-mix(in_srgb,var(--info)_14%,transparent)] text-(--info)',
  hidden: 'bg-(--bg-elevated) text-(--text-secondary)',
}

/** One row per feature with a 4-way status switch; each change saves at once (and is audited). */
export function FeatureStatusBoard({ features, disabled }: { features: Feature[]; disabled: boolean }) {
  const { t } = useI18n()
  const [statuses, setStatuses] = useState(() => Object.fromEntries(features.map(feature => [feature.key, feature.status])) as Record<string, FeatureStatus>)
  const [saving, setSaving] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  function change(key: string, status: FeatureStatus) {
    const previous = statuses[key]
    if (previous === status) return
    setStatuses(current => ({ ...current, [key]: status }))
    setSaving(key)
    startTransition(async () => {
      const result = await setFeatureStatus(key, status)
      setSaving(null)
      if (result.error) {
        setStatuses(current => ({ ...current, [key]: previous }))
        notify('error', result.error)
      } else notify('success', result.success ?? t('Status saved.', 'បានរក្សាទុកស្ថានភាព។'))
    })
  }

  const group = (kind: Feature['kind'], title: string, Icon: typeof Palette) => <section className="rounded-2xl border border-(--bg-border) bg-(--bg-card)">
    <h2 className="flex items-center gap-2 border-b border-(--bg-border) px-6 py-4 text-base font-semibold"><Icon size={17} className="text-(--primary)" aria-hidden="true" />{title}</h2>
    <ul>
      {features.filter(feature => feature.kind === kind).map(feature => {
        const status = statuses[feature.key]
        const StatusIcon = STATUS_ICON[status]
        return <li key={feature.key} className="grid gap-4 border-b border-(--bg-border) px-6 py-5 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 size-9 shrink-0 rounded-xl" style={{ background: `linear-gradient(135deg, ${feature.colors.join(', ')})` }} aria-hidden="true" />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{t(feature.label)}
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_TONE[status]}`}><StatusIcon size={11} aria-hidden="true" />{t(STATUS_LABELS[status].label)}</span>
              </p>
              <p className="mt-1 text-xs leading-5 text-(--text-secondary)">{t(feature.detail)}</p>
              <p className="mt-1 text-[11px] text-(--text-secondary)">{t(STATUS_LABELS[status].hint)}</p>
            </div>
          </div>
          <div role="radiogroup" aria-label={t(`Status of ${feature.label.en}`, `ស្ថានភាពនៃ ${feature.label.km}`)} className="inline-flex flex-wrap gap-1 justify-self-start rounded-xl border border-(--bg-border) bg-(--bg-surface) p-1">
            {FEATURE_STATUSES.map(option => {
              const OptionIcon = STATUS_ICON[option]
              return <button key={option} type="button" role="radio" aria-checked={status === option} disabled={disabled || saving === feature.key}
                onClick={() => change(feature.key, option)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${status === option ? 'bg-(--bg-card) text-(--text-primary) shadow-sm' : 'text-(--text-secondary) hover:text-(--text-primary)'}`}>
                <OptionIcon size={13} aria-hidden="true" />{t(STATUS_LABELS[option].label)}
              </button>
            })}
          </div>
        </li>
      })}
    </ul>
  </section>

  return <div className="grid gap-6">
    {group('colors', t('Colours', 'ពណ៌'), Palette)}
    {group('theme', t('Themes', 'រចនាប័ទ្ម'), PartyPopper)}
  </div>
}
