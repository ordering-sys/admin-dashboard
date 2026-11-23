'use client'

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0'))
const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))

function dateParts(value: string) {
  const date = /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : ''
  const hour = value.match(/T(\d{2})/)?.[1] ?? ''
  const minute = value.match(/T(?:\d{2})?:(\d{2})/)?.[1] ?? ''
  return { date, hour, minute }
}

function localDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function SeasonalDateTimeField({ label, value, onChange, sameDate, onSameDate }: {
  label: string
  value: string
  onChange: (value: string) => void
  sameDate?: string
  onSameDate?: () => void
}) {
  const { date, hour, minute } = dateParts(value)
  const [open, setOpen] = useState(false)
  const [openTime, setOpenTime] = useState<'hour' | 'minute' | null>(null)
  const [month, setMonth] = useState(() => {
    const chosen = date ? localDate(date) : new Date()
    return new Date(chosen.getFullYear(), chosen.getMonth(), 1)
  })
  const pickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open && !openTime) return
    const closeOutside = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setOpenTime(null)
      }
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open, openTime])

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const formattedDate = date ? new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(localDate(date)) : 'Choose date'

  return <div className="min-w-0 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-4" ref={pickerRef} onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); setOpenTime(null) } }}>
    <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
      <span className="text-xs font-semibold text-[var(--text-primary)]">{label}</span>
      {onSameDate && <button type="button" onClick={onSameDate} disabled={!sameDate} className="cursor-pointer text-xs font-semibold text-[var(--primary)] underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-40">Same day as start</button>}
    </div>
    <div className="relative">
    <button type="button" aria-expanded={open} aria-label={`${label}: ${formattedDate}. Open calendar`} onClick={() => { const chosen = date ? localDate(date) : new Date(); setMonth(new Date(chosen.getFullYear(), chosen.getMonth(), 1)); setOpenTime(null); setOpen(!open) }} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] px-3 text-left text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]">
      <span className="flex min-w-0 items-center gap-2"><CalendarDays className="size-4 shrink-0 text-[var(--primary)]" aria-hidden="true" /><span className="truncate">{formattedDate}</span></span><ChevronDown className="size-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
    </button>
    {open && <div role="dialog" aria-label={`${label} calendar`} className="absolute left-0 top-[calc(100%-1px)] z-30 w-[min(340px,calc(100*var(--vw)-32px))] rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-3 shadow-xl">
      <div className="mb-3 flex items-center justify-between gap-2"><button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month" className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-[var(--bg-elevated)]"><ChevronLeft className="size-4" /></button><span className="text-sm font-semibold text-[var(--text-primary)]">{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(month)}</span><button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month" className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-[var(--bg-elevated)]"><ChevronRight className="size-4" /></button></div>
      <div className="grid grid-cols-7 gap-1 text-center">{weekdays.map(day => <span key={day} className="py-1 text-[11px] font-semibold text-[var(--text-secondary)]">{day}</span>)}{Array.from({ length: firstDay }, (_, index) => <span key={`blank-${index}`} />)}{Array.from({ length: daysInMonth }, (_, index) => {
        const day = index + 1
        const key = dateKey(month.getFullYear(), month.getMonth(), day)
        const selected = date === key
        return <button key={key} type="button" aria-label={new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(localDate(key))} aria-pressed={selected} onClick={() => { onChange(`${key}T${hour}:${minute}`); setOpen(false) }} style={{ minWidth: 0 }} className={`grid size-8 cursor-pointer place-items-center rounded-lg text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:size-10 ${selected ? 'bg-[var(--primary)] text-[var(--text-invert)]' : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'}`}>{day}</button>
      })}</div>
      <div className="mt-3 flex gap-2 border-t border-[var(--bg-border)] pt-3">{[0, 1].map(offset => {
        const choice = new Date()
        choice.setDate(choice.getDate() + offset)
        const key = dateKey(choice.getFullYear(), choice.getMonth(), choice.getDate())
        return <button key={offset} type="button" onClick={() => { onChange(`${key}T${hour}:${minute}`); setOpen(false) }} className="min-h-10 cursor-pointer rounded-lg px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-glow)]">{offset === 0 ? 'Today' : 'Tomorrow'}</button>
      })}</div>
    </div>}
    </div>
    <div className="mt-3 grid grid-cols-2 gap-3">
      {(['hour', 'minute'] as const).map(part => {
        const selected = part === 'hour' ? hour : minute
        const options = part === 'hour' ? hours : minutes
        return <div key={part} className="relative min-w-0">
          <span className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">{part === 'hour' ? 'Hour' : 'Minute'}</span>
          <button type="button" disabled={!date} aria-expanded={openTime === part} aria-label={`${label} ${part}: ${selected || 'not selected'}`} onClick={() => { setOpen(false); setOpenTime(openTime === part ? null : part) }} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--bg-border)] bg-[var(--bg-card)] px-3 text-sm font-semibold text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"><span>{selected || (part === 'hour' ? 'HH' : 'MM')}</span><ChevronDown className="size-4 text-[var(--text-secondary)]" aria-hidden="true" /></button>
          {openTime === part && <div role="group" aria-label={`Choose ${label.toLowerCase()} ${part}`} className={`absolute top-[calc(100%-1px)] z-40 w-[min(300px,calc(100*var(--vw)-40px))] rounded-xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-3 shadow-xl ${part === 'hour' ? 'left-0' : 'right-0'}`}>
            <p className="mb-2 text-xs font-semibold text-[var(--text-secondary)]">{part === 'hour' ? 'Hour · 24-hour clock' : 'Minute'}</p>
            <div className={`grid max-h-60 gap-1 overflow-y-auto overscroll-contain ${part === 'hour' ? 'grid-cols-4' : 'grid-cols-5'}`}>
              {options.map(option => <button key={option} type="button" aria-pressed={selected === option} onClick={() => { onChange(`${date}T${part === 'hour' ? option : hour}:${part === 'minute' ? option : minute}`); setOpenTime(null) }} className={`grid min-h-11 cursor-pointer place-items-center rounded-lg text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${selected === option ? 'bg-[var(--primary)] text-[var(--text-invert)]' : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'}`}>{option}</button>)}
            </div>
          </div>}
        </div>
      })}
    </div>
  </div>
}
