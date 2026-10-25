'use client'

import { useState } from 'react'
import type { MenuItem } from '@/lib/types'
import { SUGAR_LEVELS, isCoffeeCategory } from '@/lib/sugar'

export default function SugarSettings({ item, category }: { item: MenuItem | null; category: string }) {
  const [enabled, setEnabled] = useState(Boolean(item?.sugar_levels?.length) || !item)
  const [levels, setLevels] = useState<number[]>(item?.sugar_levels?.length ? item.sugar_levels : [...SUGAR_LEVELS])
  const [defaultLevel, setDefaultLevel] = useState(item?.default_sugar_level ?? 100)
  if (!isCoffeeCategory(category)) return null

  return <section aria-labelledby="sugar-settings-title" className="space-y-4 rounded-xl border-[1px] border-[var(--bg-border)] bg-[var(--bg-elevated)] p-4 sm:col-span-2">
    <label className="flex items-start gap-3"><input type="checkbox" name="sugar_enabled" checked={enabled} onChange={event => setEnabled(event.target.checked)} className="mt-1" /><span><span id="sugar-settings-title" className="block text-sm font-semibold">Allow sugar selection</span><span className="mt-1 block text-xs font-normal leading-relaxed text-[var(--text-secondary)]">Let guests customize this coffee. Sugar choices do not change its price.</span></span></label>
    {enabled && <>
      <fieldset className="space-y-2"><legend className="mb-2 text-xs font-medium">Allowed sugar levels</legend><div className="flex flex-wrap gap-2">{SUGAR_LEVELS.map(level => <label key={level} className="inline-flex items-center gap-2 rounded-lg border-[1px] border-[var(--bg-border)] bg-[var(--bg-surface)] px-3 py-2"><input type="checkbox" name="sugar_levels" value={level} checked={levels.includes(level)} onChange={event => {
        const next = event.target.checked ? [...levels, level].sort((a, b) => a - b) : levels.filter(value => value !== level)
        setLevels(next)
        if (!next.includes(defaultLevel)) setDefaultLevel(next[0] ?? 100)
      }} /><span className="text-xs">{level}%</span></label>)}</div></fieldset>
      <label className="flex flex-col gap-2! text-xs">Default sugar level<select name="default_sugar_level" required value={levels.length ? defaultLevel : ''} onChange={event => setDefaultLevel(Number(event.target.value))} className="w-full">
        {!levels.length && <option value="">Select at least one allowed level</option>}{levels.map(level => <option key={level} value={level}>{level === 0 ? 'No sugar (0%)' : level + '% sugar'}</option>)}
      </select></label>
      {!levels.length && <p role="alert" className="text-xs font-medium text-[var(--danger)]">Choose at least one allowed sugar level before saving.</p>}
      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">The default is preselected for guests. Use consistent recipes for each percentage. Set 0% as an allowed level to offer no sugar.</p>
    </>}
  </section>
}
