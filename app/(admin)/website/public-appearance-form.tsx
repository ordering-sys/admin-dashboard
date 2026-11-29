'use client'

import { useActionState, useEffect, useState } from 'react'
import { RotateCcw, Save } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updatePublicAppearance } from './actions'
import { useI18n } from '@/components/LanguageProvider'

type Appearance = { public_accent_color: string | null; public_glass_color: string | null }
const accentChoices = ['#f0a742', '#30c9a0', '#60a5fa', '#f472b6', '#a78bfa', '#fb7185']
const glassChoices = ['#4c829b', '#30c9a0', '#f0a742', '#a78bfa', '#f472b6', '#ffffff']
const defaultAccent = '#f0a742'
const defaultGlass = '#ffffff'

function previewAccent(color: string, mode: 'dark' | 'light'): string {
  const original = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16))
  const target = mode === 'dark' ? 255 : 0
  const mix = (amount: number) => original.map(value => value + (target - value) * amount)
  const luminance = (channels: number[]) => {
    const [r, g, b] = channels.map(value => {
      const c = value / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const acceptable = (amount: number) => mode === 'dark' ? luminance(mix(amount)) >= 0.36 : luminance(mix(amount)) <= 0.18
  if (acceptable(0)) return color
  let low = 0
  let high = 1
  for (let step = 0; step < 16; step++) {
    const middle = (low + high) / 2
    if (acceptable(middle)) high = middle
    else low = middle
  }
  return `#${mix(high).map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}`
}

function ColorField({ label, hint, value, fallback, choices, onChange }: {
  label: string; hint: string; value: string; fallback: string; choices: string[]; onChange: (value: string) => void
}) {
  const { t } = useI18n()
  const selected = value || fallback
  return <fieldset className="grid gap-3">
    <legend className="text-sm font-semibold">{label}</legend>
    <p className="text-xs leading-5 text-(--text-secondary)">{hint}</p>
    <div className="flex flex-wrap items-center gap-3">
      <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3 py-2 text-xs font-medium">
        <input type="color" value={selected} onChange={event => onChange(event.target.value)} aria-label={t(`Choose ${label.toLowerCase()}`, `ជ្រើសរើស${label}`)} className="size-11 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
        <span className="font-mono uppercase">{selected}</span>
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t(`${label} suggestions`, `${label}ដែលណែនាំ`)}>
        {choices.map(color => <button key={color} type="button" onClick={() => onChange(color)} aria-label={`${label} ${color}`} aria-pressed={selected.toLowerCase() === color} title={color} className="size-11 rounded-full border-2 border-(--bg-border) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)" style={{ background: color, outline: selected.toLowerCase() === color ? '2px solid var(--text-primary)' : undefined, outlineOffset: 2 }} />)}
      </div>
    </div>
  </fieldset>
}

export function PublicAppearanceForm({ appearance }: { appearance: Appearance }) {
  const { t } = useI18n()
  const [accent, setAccent] = useState(appearance.public_accent_color ?? '')
  const [glass, setGlass] = useState(appearance.public_glass_color ?? '')
  const [state, action, pending] = useActionState(updatePublicAppearance, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  const selectedAccent = accent || defaultAccent
  const previewGlass = glass || defaultGlass

  return <form action={action} className="grid gap-6">
    <input type="hidden" name="public_accent_color" value={accent} />
    <input type="hidden" name="public_glass_color" value={glass} />
    <ColorField label={t('Accent color', 'ពណ៌សង្កត់')} hint={t('Buttons, links, and highlighted details. The guest site adjusts this color for light and dark mode readability.', 'ប៊ូតុង តំណ និងព័ត៌មានលម្អិតដែលសង្កត់។ គេហទំព័រភ្ញៀវនឹងកែតម្រូវពណ៌នេះ ដើម្បីងាយអានក្នុងរចនាប័ទ្មភ្លឺ និងងងឹត។')} value={accent} fallback={defaultAccent} choices={accentChoices} onChange={setAccent} />
    <ColorField label={t('Glass tint', 'ពណ៌កញ្ចក់')} hint={t('A subtle translucent tint on the guest site navigation and footer panels. The default has no added tint.', 'ពណ៌ថ្លាស្រាលៗលើរបាររុករក និងផ្នែកខាងក្រោមនៃគេហទំព័រភ្ញៀវ។ លំនាំដើមគ្មានពណ៌បន្ថែមទេ។')} value={glass} fallback={defaultGlass} choices={glassChoices} onChange={setGlass} />
    <div className="grid gap-3 sm:grid-cols-2" aria-label={t('Color preview', 'មើលពណ៌ជាមុន')}>
      {(['dark', 'light'] as const).map(mode => <div key={mode} className="overflow-hidden rounded-xl border border-(--bg-border)" style={{ background: mode === 'dark' ? '#13161b' : '#f7f8fa', color: mode === 'dark' ? '#edf0f4' : '#111318' }}>
        <div className="border-b px-4 py-3 text-xs font-semibold" style={{ borderColor: mode === 'dark' ? '#38404b' : '#d5dbe3', background: `linear-gradient(${glass ? `${previewGlass}29` : 'transparent'}, ${glass ? `${previewGlass}29` : 'transparent'}), ${mode === 'dark' ? '#13161b' : '#ffffff'}` }}>{mode === 'dark' ? t('Dark preview', 'មើលជាមុនរចនាប័ទ្មងងឹត') : t('Light preview', 'មើលជាមុនរចនាប័ទ្មភ្លឺ')}</div>
        <div className="flex items-center gap-3 p-4"><span className="size-7 rounded-full" style={{ background: previewAccent(selectedAccent, mode) }} /><span className="text-xs">{t('Guest website', 'គេហទំព័រភ្ញៀវ')}</span><span className="ml-auto text-xs font-semibold" style={{ color: previewAccent(selectedAccent, mode) }}>{t('Accent', 'ពណ៌សង្កត់')}</span></div>
      </div>)}
    </div>
    <div className="flex flex-wrap items-center gap-3 border-t border-(--bg-border) pt-5">
      <button type="submit" disabled={pending} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) hover:opacity-90 disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? t('Saving...', 'កំពុងរក្សាទុក...') : t('Save colors', 'រក្សាទុកពណ៌')}</button>
      <button type="button" disabled={pending} onClick={() => { setAccent(''); setGlass('') }} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--bg-border) px-4 py-3 text-sm font-medium text-(--text-secondary) hover:bg-(--bg-elevated)"><RotateCcw size={16} aria-hidden="true" />{t('Use default colors', 'ប្រើពណ៌លំនាំដើម')}</button>
      <p className="w-full text-xs text-(--text-secondary)">{t('Preview changes here first. Click Save colors to publish them to your guest website.', 'មើលការផ្លាស់ប្តូរនៅទីនេះជាមុន។ ចុច រក្សាទុកពណ៌ ដើម្បីផ្សព្វផ្សាយទៅគេហទំព័រភ្ញៀវ។')}</p>
    </div>
  </form>
}
