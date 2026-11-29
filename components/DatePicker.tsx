'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { RangeCalendar } from '@/components/RangeCalendar'
import { cambodiaToday, formatDate, isDateKey, pad, shiftMonth } from '@/lib/calendar'

/*
 * Single-day picker for admin forms, replacing the browser's native date input. The trigger matches
 * <Select>; the popover reuses the shared RangeCalendar, so every calendar in the admin looks the same.
 * Values are "YYYY-MM-DD" in Cambodia time. With `name`, the value posts with the surrounding form.
 */

/** Same day `months` later, clamped to the month's last day (Jan 31 + 1 month = Feb 28/29). */
function addMonths(date: string, months: number) {
  const target = shiftMonth(date.slice(0, 7), months)
  const lastDay = new Date(Date.UTC(Number(target.slice(0, 4)), Number(target.slice(5)), 0)).getUTCDate()
  return `${target}-${pad(Math.min(Number(date.slice(8)), lastDay))}`
}

export function DatePicker({ value, onChange, label, name, placeholder, disabled = false, shortcuts = false }: {
  value: string
  onChange: (value: string) => void
  /** Accessible name (the visible label is rendered by the caller). */
  label: string
  name?: string
  placeholder?: string
  disabled?: boolean
  /** Show "+1 month / +3 months / +1 year" chips, counted from the chosen day (or today). */
  shortcuts?: boolean
}) {
  const { lang, t } = useI18n()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [openUp, setOpenUp] = useState(false)
  const today = cambodiaToday()
  const valid = isDateKey(value)
  const [month, setMonth] = useState((valid ? value : today).slice(0, 7))

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); triggerRef.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])

  function toggle() {
    if (open) return setOpen(false)
    const trigger = triggerRef.current?.getBoundingClientRect()
    const dialog = rootRef.current?.closest('dialog')?.getBoundingClientRect()
    const lowerEdge = Math.min(window.innerHeight - 12, dialog?.bottom ?? window.innerHeight)
    const zoom = trigger && triggerRef.current?.offsetHeight ? trigger.height / triggerRef.current.offsetHeight : 1
    const panelHeight = (shortcuts ? 440 : 390) * zoom
    setOpenUp(Boolean(trigger && lowerEdge - trigger.bottom < panelHeight && trigger.top > panelHeight))
    setMonth((valid ? value : today).slice(0, 7))
    setOpen(true)
  }

  function pick(date: string) {
    onChange(date)
    setMonth(date.slice(0, 7))
    setOpen(false)
    triggerRef.current?.focus()
  }

  const base = valid ? value : today
  const quick = [
    { label: t('Today', 'ថ្ងៃនេះ'), date: today },
    ...(shortcuts ? [
      { label: t('+1 month', '+1 ខែ'), date: addMonths(base, 1) },
      { label: t('+3 months', '+3 ខែ'), date: addMonths(base, 3) },
      { label: t('+1 year', '+1 ឆ្នាំ'), date: addMonths(base, 12) },
    ] : []),
  ]
  const daysAway = valid ? Math.round((Date.parse(value) - Date.parse(today)) / 86_400_000) : null
  const relative = daysAway === null ? '' : daysAway === 0 ? t('today', 'ថ្ងៃនេះ')
    : daysAway > 0 ? t(`in ${daysAway} ${daysAway === 1 ? 'day' : 'days'}`, `ក្នុង ${daysAway} ថ្ងៃ`)
    : t(`${-daysAway} ${daysAway === -1 ? 'day' : 'days'} ago`, `${-daysAway} ថ្ងៃមុន`)

  return <div ref={rootRef} className="relative min-w-0">
    {name && <input type="hidden" name={name} value={valid ? value : ''} />}
    <button ref={triggerRef} type="button" disabled={disabled} aria-label={valid ? `${label}: ${formatDate(value, lang, { withYear: true, long: true })}` : label}
      aria-haspopup="dialog" aria-expanded={open} onClick={toggle}
      className="flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3 text-left text-sm text-(--text-primary) transition-colors hover:border-(--text-secondary) focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow) disabled:cursor-not-allowed disabled:opacity-50">
      <CalendarDays size={16} className="shrink-0 text-(--primary)" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">
        {valid ? <><span className="font-semibold">{formatDate(value, lang, { withYear: true })}</span><span className={`ml-1.5 text-xs ${daysAway! < 0 ? 'text-(--danger)' : 'text-(--text-secondary)'}`}>{relative}</span></>
          : <span className="text-(--text-secondary)">{placeholder ?? t('Pick a date', 'ជ្រើសកាលបរិច្ឆេទ')}</span>}
      </span>
    </button>
    {open && <div role="dialog" aria-label={label}
      className={`absolute left-0 z-70 w-[min(20rem,calc(100*var(--vw)-32px))] rounded-xl border border-(--bg-border) bg-(--bg-card) p-3 shadow-xl ${openUp ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'}`}>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {quick.map(option => <button key={option.label} type="button" onClick={() => pick(option.date)}
          className={`min-h-9 cursor-pointer rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--primary) ${value === option.date ? 'border-(--primary) bg-(--primary) text-(--text-invert)' : 'border-(--bg-border) bg-(--bg-surface) text-(--text-primary) hover:border-(--primary)'}`}>
          {option.label}
        </button>)}
        <button type="button" onClick={() => { setOpen(false); triggerRef.current?.focus() }} aria-label={t('Close calendar', 'បិទប្រតិទិន')}
          className="ml-auto grid size-9 cursor-pointer place-items-center rounded-full text-(--text-secondary) hover:bg-(--bg-hover)"><X size={15} aria-hidden="true" /></button>
      </div>
      <RangeCalendar month={month} onMonthChange={setMonth} start={valid ? value : undefined} end={valid ? value : undefined}
        today={today} onPick={pick} describe={date => date === value ? t('selected', 'បានជ្រើស') : ''} />
      {valid && <p className="mt-2 border-t border-(--bg-border) pt-2 text-xs text-(--text-secondary)">{formatDate(value, lang, { withYear: true, long: true })} · {relative}</p>}
    </div>}
  </div>
}
