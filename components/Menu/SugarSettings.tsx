'use client'

import { useState } from 'react'
import type { MenuItem } from '@/lib/types'
import { SUGAR_LEVELS, isCoffeeCategory } from '@/lib/sugar'
import { useI18n } from '@/components/LanguageProvider'
import { Select } from '@/components/Select'

export default function SugarSettings({ item, category }: { item: MenuItem | null; category: string }) {
  const { t } = useI18n()
  // Existing items keep their saved choice. A new item follows its category (on for coffee, off for
  // anything else) until the owner flips the switch themselves.
  const [choice, setChoice] = useState<boolean | null>(item ? Boolean(item.sugar_levels?.length) : null)
  const enabled = choice ?? isCoffeeCategory(category)
  const setEnabled = (value: boolean) => setChoice(value)
  const [levels, setLevels] = useState<number[]>(item?.sugar_levels?.length ? item.sugar_levels : [...SUGAR_LEVELS])
  const [defaultLevel, setDefaultLevel] = useState(item?.default_sugar_level ?? 100)

  return <section aria-labelledby="sugar-settings-title" className="space-y-5 rounded-2xl border border-(--bg-border) bg-(--bg-surface) p-5 sm:col-span-2">
    <label className="flex items-start gap-3 rounded-xl bg-(--primary-glow) p-4"><input type="checkbox" name="sugar_enabled" checked={enabled} onChange={event => setEnabled(event.target.checked)} className="mt-1" /><span><span id="sugar-settings-title" className="block text-sm font-semibold">{t('Allow sugar selection', 'អនុញ្ញាតឱ្យជ្រើសរើសកម្រិតស្ករ')}</span><span className="mt-1 block text-xs font-normal leading-relaxed text-(--text-secondary)">{t('Let guests choose how sweet this item is. Sugar choices do not change its price.', 'ឱ្យភ្ញៀវជ្រើសកម្រិតផ្អែមនៃមុខម្ហូបនេះ។ ជម្រើសស្ករមិនប្តូរតម្លៃទេ។')}</span></span></label>
    {enabled && <>
      <fieldset className="space-y-2"><legend className="mb-2 text-xs font-semibold">{t('Allowed sugar levels', 'កម្រិតស្ករដែលអនុញ្ញាត')}</legend><p className="mb-3 text-xs text-(--text-secondary)">{t('Choose the options guests can select.', 'ជ្រើសរើសជម្រើសដែលភ្ញៀវអាចជ្រើសបាន។')}</p><div className="flex flex-wrap gap-2">{SUGAR_LEVELS.map(level => <label key={level} className={`relative inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-4 py-2 transition-colors ${levels.includes(level) ? 'border-(--primary) bg-(--primary-glow) text-(--primary)' : 'border-(--bg-border) bg-(--bg-surface) text-(--text-secondary)'}`}><input type="checkbox" name="sugar_levels" value={level} className="sr-only peer" checked={levels.includes(level)} onChange={event => {
        const next = event.target.checked ? [...levels, level].sort((a, b) => a - b) : levels.filter(value => value !== level)
        setLevels(next)
        if (!next.includes(defaultLevel)) setDefaultLevel(next[0] ?? 100)
      }} /><span className="rounded-sm text-xs font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-(--primary)">{level}%</span></label>)}</div></fieldset>
      <div className="flex flex-col gap-2 text-xs font-semibold"><span>{t('Default sugar level', 'កម្រិតស្ករលំនាំដើម')}</span><Select name="default_sugar_level" label={t('Default sugar level', 'កម្រិតស្ករលំនាំដើម')}
        value={levels.length ? defaultLevel : null} onChange={setDefaultLevel} disabled={!levels.length}
        placeholder={t('Select at least one allowed level', 'សូមជ្រើសរើសកម្រិតដែលអនុញ្ញាតយ៉ាងហោចណាស់មួយ')}
        options={levels.map(level => ({ value: level, label: level === 0 ? t('No sugar (0%)', 'គ្មានស្ករ (0%)') : t(`${level}% sugar`, `ស្ករ ${level}%`) }))} /></div>
      {!levels.length && <p role="alert" className="text-xs font-medium text-(--danger)">{t('Choose at least one allowed sugar level before saving.', 'សូមជ្រើសរើសកម្រិតស្ករយ៉ាងហោចណាស់មួយ មុនពេលរក្សាទុក។')}</p>}
    </>}
  </section>
}
