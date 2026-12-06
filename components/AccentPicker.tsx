'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Check, Palette, Pipette } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { ADMIN_ACCENT_KEY } from '@/lib/admin-boot'

/** Swatch colours match the presets in app/globals.css (dark-theme value shown). */
const ACCENTS = [
  { id: 'terracotta', color: '#d9653f', en: 'Terracotta', km: 'ដីដុត' },
  { id: 'saffron', color: '#d98e2b', en: 'Saffron', km: 'រមៀត' },
  { id: 'jade', color: '#14a08a', en: 'Jade', km: 'ត្បូងបៃតង' },
  { id: 'ocean', color: '#3b82e0', en: 'Ocean', km: 'សមុទ្រ' },
  { id: 'plum', color: '#a35bc9', en: 'Plum', km: 'ផ្លែព្រូន' },
  { id: 'graphite', color: '#52525b', en: 'Graphite', km: 'ក្រាហ្វីត' },
  { id: 'rose', color: '#d9497f', en: 'Rose', km: 'ផ្កាកុលាប' },
  { id: 'forest', color: '#3f8f46', en: 'Forest', km: 'ព្រៃឈើ' },
  { id: 'indigo', color: '#5b5fe0', en: 'Indigo', km: 'ខៀវចាស់' },
  { id: 'coffee', color: '#9a6a45', en: 'Coffee', km: 'កាហ្វេ' },
] as const

/* Custom colour: the dark-theme shade is lightened and the light-theme shade darkened until text in
   that colour reads at 4.5:1 or better on the card (WCAG AA), so any pick stays legible. */
const hexToRgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const rgbToHex = (rgb: number[]) => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
function luminance(rgb: number[]) {
  const [r, g, b] = rgb.map(v => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: number[], b: number[]) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
function readable(hex: string, background: string, towards: number) {
  let rgb = hexToRgb(hex)
  const bg = hexToRgb(background)
  for (let step = 0; step < 40 && contrast(rgb, bg) < 4.5; step++) rgb = rgb.map(v => v + (towards - v) * 0.08)
  return rgbToHex(rgb)
}
function applyCustom(hex: string) {
  const dark = readable(hex, '#161618', 255)
  const light = readable(hex, '#ffffff', 0)
  const root = document.documentElement
  root.style.setProperty('--custom-d', dark)
  root.style.setProperty('--custom-l', light)
  root.setAttribute('data-admin-accent', 'custom')
  return `custom:${dark},${light}`
}

function subscribe(callback: () => void) {
  window.addEventListener('admin-accent-change', callback)
  window.addEventListener('storage', callback)
  return () => { window.removeEventListener('admin-accent-change', callback); window.removeEventListener('storage', callback) }
}
function getAccent() {
  try { return localStorage.getItem(ADMIN_ACCENT_KEY) ?? 'terracotta' } catch { return 'terracotta' }
}

/** Top-bar colour choice for the dashboard. Saved on this device, like the light/dark choice. */
export function AccentPicker() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const accent = useSyncExternalStore(subscribe, getAccent, () => 'terracotta')

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])

  const customHex = accent.startsWith('custom:') ? accent.slice(7, 14) : '#d9653f'

  function save(value: string) {
    try { localStorage.setItem(ADMIN_ACCENT_KEY, value) } catch { /* The colour still applies until reload. */ }
    window.dispatchEvent(new Event('admin-accent-change'))
  }
  function choose(id: string) {
    document.documentElement.style.removeProperty('--custom-d')
    document.documentElement.style.removeProperty('--custom-l')
    if (id === 'terracotta') document.documentElement.removeAttribute('data-admin-accent')
    else document.documentElement.setAttribute('data-admin-accent', id)
    save(id)
  }

  const label = t('Dashboard colour', 'ពណ៌ផ្ទាំងគ្រប់គ្រង')
  return <div ref={wrap} className="relative">
    <button type="button" className="admin-icon-button" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-haspopup="true" title={label} aria-label={label}><Palette size={19} /></button>
    {open && <div className="admin-accent-menu">
      <p className="text-sm font-semibold">{label}</p>
      <p className="mt-0.5 text-xs text-(--text-secondary)">{t('Saved on this device only.', 'រក្សាទុកតែលើឧបករណ៍នេះ។')}</p>
      <div role="radiogroup" aria-label={label} className="mt-3 grid grid-cols-5 gap-2">
        {ACCENTS.map(item => <div key={item.id} className="grid gap-1 text-center">
          <button type="button" role="radio" aria-checked={accent === item.id} aria-label={t(item.en, item.km)} onClick={() => choose(item.id)}
            className="admin-accent-swatch" style={{ background: item.color }}>{accent === item.id && <Check size={18} aria-hidden />}</button>
          <span className="truncate text-[10px] text-(--text-secondary)">{t(item.en, item.km)}</span>
        </div>)}
      </div>
      <label className={`mt-3 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 text-sm font-medium hover:bg-(--bg-hover) ${accent.startsWith('custom:') ? 'border-(--text-primary)' : 'border-(--bg-border)'}`}>
        <span className="relative grid size-7 shrink-0 place-items-center overflow-hidden rounded-lg" style={{ background: customHex }}>
          <input type="color" value={customHex} onChange={event => save(applyCustom(event.target.value))} className="absolute inset-0 cursor-pointer opacity-0" aria-label={t('Pick your own colour', 'ជ្រើសពណ៌ផ្ទាល់ខ្លួន')} />
          <Pipette size={14} className="pointer-events-none text-white mix-blend-difference" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">{t('Your own colour', 'ពណ៌ផ្ទាល់ខ្លួន')}<span className="block text-[11px] font-normal text-(--text-secondary)">{t('Adjusted so text stays easy to read', 'កែតម្រូវដើម្បីឱ្យអក្សរងាយអាន')}</span></span>
        {accent.startsWith('custom:') && <Check size={16} aria-hidden />}
      </label>
    </div>}
  </div>
}
