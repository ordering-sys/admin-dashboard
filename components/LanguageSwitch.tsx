'use client'

import { Languages } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { LANGS, type Lang } from '@/lib/i18n'

const LABELS: Record<Lang, { short: string; full: string }> = {
  en: { short: 'EN', full: 'English' },
  km: { short: 'ខ្មែរ', full: 'ភាសាខ្មែរ' },
}

export function LanguageSwitch({ className = '' }: { className?: string }) {
  const { lang, setLang, switching, t } = useI18n()
  return (
    <div role="group" aria-label={t('Language', 'ភាសា')} className={`admin-lang-switch ${className}`} aria-busy={switching}>
      <Languages size={16} aria-hidden="true" className="admin-lang-switch-icon" />
      {LANGS.map(option => (
        <button key={option} type="button" lang={option} aria-pressed={lang === option} title={LABELS[option].full}
          onClick={() => { if (option !== lang) setLang(option) }}>
          {LABELS[option].short}
        </button>
      ))}
    </div>
  )
}
