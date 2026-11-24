'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'

const OPTIONS = [
  { value: 'all', label: { en: 'All availability', km: 'គ្រប់ស្ថានភាពលក់' } },
  { value: 'available', label: { en: 'Available', km: 'មានលក់' } },
  { value: 'unavailable', label: { en: 'Unavailable', km: 'អស់ពីលក់' } },
]

export function AvailabilityFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useI18n()
  const options = OPTIONS.map(option => ({ value: option.value, label: t(option.label) }))
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    if (!open) return
    function outside(event: PointerEvent) { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  function openMenu() { setOpen(true); requestAnimationFrame(() => items.current[Math.max(0, options.findIndex(option => option.value === value))]?.focus()) }
  function handleKeys(event: React.KeyboardEvent) {
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); trigger.current?.focus(); return }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const index = items.current.indexOf(document.activeElement as HTMLButtonElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
    items.current[next]?.focus()
  }
  return <div ref={root} className="relative" onKeyDown={handleKeys} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
    <button ref={trigger} type="button" aria-label={t('Filter by availability', 'ត្រងតាមស្ថានភាពលក់')} aria-haspopup="menu" aria-expanded={open} onClick={() => open ? setOpen(false) : openMenu()} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-4 text-left text-sm font-medium text-(--text-primary) transition-colors hover:border-(--primary)">
      {options.find(option => option.value === value)?.label}<ChevronDown size={17} aria-hidden="true" className={`shrink-0 text-(--text-secondary) transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && <div role="menu" aria-label={t('Availability', 'ស្ថានភាពលក់')} className="absolute right-0 z-20 mt-2 w-full min-w-48 rounded-xl border border-(--bg-border) bg-(--bg-card) p-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.15)]">
      {options.map((option, index) => <button key={option.value} ref={element => { items.current[index] = element }} type="button" role="menuitemradio" aria-checked={value === option.value} onClick={() => { onChange(option.value); setOpen(false); trigger.current?.focus() }} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm transition-colors ${value === option.value ? 'bg-(--primary-glow) font-semibold text-(--primary)' : 'text-(--text-primary) hover:bg-(--bg-elevated)'}`}>{option.label}{value === option.value && <Check size={16} aria-hidden="true" />}</button>)}
    </div>}
  </div>
}
