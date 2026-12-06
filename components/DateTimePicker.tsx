'use client'

import { useState } from 'react'
import { DatePicker } from '@/components/DatePicker'
import { Select } from '@/components/Select'
import { useI18n } from '@/components/LanguageProvider'
import { pad } from '@/lib/calendar'

/** Every half hour of the day, "00:00" to "23:30". */
const HALF_HOURS = Array.from({ length: 48 }, (_, index) => `${pad(Math.floor(index / 2))}:${index % 2 ? '30' : '00'}`)

/** "14:30" as "2:30 PM" in English; Khmer keeps the 24-hour clock people read there. */
function timeLabel(value: string, lang: string) {
  if (lang === 'km') return value
  const [hour, minute] = value.split(':').map(Number)
  return `${hour % 12 || 12}:${pad(minute)} ${hour < 12 ? 'AM' : 'PM'}`
}

/**
 * Date and time for admin forms, replacing the browser's datetime-local input with the shared
 * calendar and dropdown. Posts `name` as "YYYY-MM-DDTHH:mm" (the same text datetime-local sent),
 * or "" when no date is chosen, so form handlers don't change.
 */
export function DateTimePicker({ name, label, initial = '', defaultTime = '09:00' }: {
  name: string
  /** Accessible name (the visible label is rendered by the caller). */
  label: string
  /** "YYYY-MM-DDTHH:mm" or "". */
  initial?: string
  /** Time used when a date is picked and no time was set yet. */
  defaultTime?: string
}) {
  const { lang, t } = useI18n()
  const [date, setDate] = useState(initial.slice(0, 10))
  const [time, setTime] = useState(initial.slice(11, 16) || defaultTime)
  // A saved time off the half-hour grid (e.g. 09:10) stays choosable.
  const times = HALF_HOURS.includes(time) ? HALF_HOURS : [...HALF_HOURS, time].sort()

  return <div className="grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2">
    <DatePicker label={label} value={date} onChange={setDate} />
    <Select label={t(`${label}: time`, `${label}៖ ម៉ោង`)} value={time} onChange={setTime} disabled={!date}
      options={times.map(value => ({ value, label: timeLabel(value, lang) }))} />
    <input type="hidden" name={name} value={date ? `${date}T${time}` : ''} />
  </div>
}
