import type { Lang } from '@/lib/i18n'

/*
 * Date helpers shared by the admin date pickers (Reports range, seasonal schedule).
 *
 * Dates are plain "YYYY-MM-DD" strings in Cambodia time (Asia/Phnom_Penh, UTC+7, no DST) — the
 * timezone reports and schedules use — and all maths runs on UTC midnight so the device timezone
 * can never shift a day. Khmer names are built in: some browsers ship without Khmer Intl data and
 * silently fall back to English.
 */

export const CAMBODIA_OFFSET_MS = 7 * 60 * 60_000
export const DAY_MS = 86_400_000

export const CALENDAR_NAMES = {
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdayShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  },
  km: {
    months: ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'],
    weekdays: ['អាទិត្យ', 'ច័ន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'],
    weekdayShort: ['អា', 'ច', 'អ', 'ពុ', 'ព្រ', 'សុ', 'ស'],
  },
} as const

export const pad = (value: number) => String(value).padStart(2, '0')

/** True for a real calendar date in "YYYY-MM-DD" form (rejects 2026-02-30 etc.). */
export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

export const dayValue = (date: string) => Date.parse(`${date}T00:00:00Z`)
export const addDays = (date: string, days: number) => new Date(dayValue(date) + days * DAY_MS).toISOString().slice(0, 10)
/** Whole days from `from` to `to`, inclusive of both (same day = 1). */
export const daysInclusive = (from: string, to: string) => Math.round((dayValue(to) - dayValue(from)) / DAY_MS) + 1
export const monthStart = (date: string) => `${date.slice(0, 7)}-01`
export function monthEnd(date: string) {
  const d = new Date(dayValue(date))
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)
}
/** "YYYY-MM" shifted by whole months. */
export function shiftMonth(month: string, by: number) {
  const [year, index] = month.split('-').map(Number)
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7)
}

/** Current Cambodia wall time "YYYY-MM-DDTHH:mm", rounded up to the next 5 minutes. */
export function cambodiaNow(): string {
  const time = Math.ceil((Date.now() + CAMBODIA_OFFSET_MS) / 300_000) * 300_000
  return new Date(time).toISOString().slice(0, 16)
}
/** Today's date in Cambodia. */
export const cambodiaToday = () => new Date(Date.now() + CAMBODIA_OFFSET_MS).toISOString().slice(0, 10)

/** "Tue, Nov 24" / "អង្គារ 24 វិច្ឆិកា"; `withYear` adds the year, `long` spells names out. */
export function formatDate(date: string, lang: Lang, { withYear = false, long = false } = {}) {
  const d = new Date(dayValue(date))
  const names = CALENDAR_NAMES[lang]
  const day = d.getUTCDate()
  const month = names.months[d.getUTCMonth()]
  const weekday = names.weekdays[d.getUTCDay()]
  const year = d.getUTCFullYear()
  if (lang === 'km') return `${long ? 'ថ្ងៃ' : ''}${weekday} ${day} ${month}${withYear ? ` ${year}` : ''}`
  return `${long ? weekday : weekday.slice(0, 3)}, ${long ? month : month.slice(0, 3)} ${day}${withYear ? `, ${year}` : ''}`
}

/** Khmer part of the day: ព្រឹក 5–11, ថ្ងៃត្រង់ 12, រសៀល 13–16, ល្ងាច 17–18, យប់ 19–4. */
export function khmerPeriod(hour: number) {
  if (hour >= 5 && hour < 12) return 'ព្រឹក'
  if (hour === 12) return 'ថ្ងៃត្រង់'
  if (hour > 12 && hour < 17) return 'រសៀល'
  if (hour >= 17 && hour < 19) return 'ល្ងាច'
  return 'យប់'
}

/** One time, said the local way: "6:00 PM" or "6:00 ល្ងាច". */
export function formatTime(hour: number, minute: number, lang: Lang) {
  const h12 = ((hour + 11) % 12) + 1
  return `${h12}:${pad(minute)} ${lang === 'km' ? khmerPeriod(hour) : hour < 12 ? 'AM' : 'PM'}`
}

/** Cambodia wall-clock parts of an instant (ISO string, epoch ms or Date); null if invalid. */
function cambodiaParts(value: string | number | Date) {
  const time = new Date(value).getTime()
  if (!Number.isFinite(time)) return null
  const wall = new Date(time + CAMBODIA_OFFSET_MS).toISOString()
  return { date: wall.slice(0, 10), hour: Number(wall.slice(11, 13)), minute: Number(wall.slice(14, 16)) }
}

/** The Cambodia calendar date ("YYYY-MM-DD") of an instant; '' if invalid. */
export function cambodiaDate(value: string | number | Date) {
  return cambodiaParts(value)?.date ?? ''
}

/** An instant in Cambodia time: "Tue, Nov 24, 2026 · 8:40 PM" / "អង្គារ 24 វិច្ឆិកា 2026 · 8:40 យប់". */
export function formatCambodiaDateTime(value: string | number | Date, lang: Lang, { withYear = true } = {}) {
  const parts = cambodiaParts(value)
  return parts ? `${formatDate(parts.date, lang, { withYear })} · ${formatTime(parts.hour, parts.minute, lang)}` : ''
}

/** Just the Cambodia time of an instant: "8:40 PM" / "8:40 យប់". */
export function formatCambodiaTime(value: string | number | Date, lang: Lang) {
  const parts = cambodiaParts(value)
  return parts ? formatTime(parts.hour, parts.minute, lang) : ''
}

/** Compact range: "Nov 18 – 24, 2026", "Nov 28 – Dec 3, 2026", "18 – 24 វិច្ឆិកា 2026". */
export function formatRange(from: string, to: string, lang: Lang) {
  const a = new Date(dayValue(from))
  const b = new Date(dayValue(to))
  const months = CALENDAR_NAMES[lang].months
  const sameYear = a.getUTCFullYear() === b.getUTCFullYear()
  const sameMonth = sameYear && a.getUTCMonth() === b.getUTCMonth()
  if (lang === 'km') {
    if (from === to) return `${a.getUTCDate()} ${months[a.getUTCMonth()]} ${a.getUTCFullYear()}`
    if (sameMonth) return `${a.getUTCDate()} – ${b.getUTCDate()} ${months[b.getUTCMonth()]} ${b.getUTCFullYear()}`
    return `${a.getUTCDate()} ${months[a.getUTCMonth()]}${sameYear ? '' : ` ${a.getUTCFullYear()}`} – ${b.getUTCDate()} ${months[b.getUTCMonth()]} ${b.getUTCFullYear()}`
  }
  const short = (d: Date) => `${months[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`
  if (from === to) return `${short(a)}, ${a.getUTCFullYear()}`
  if (sameMonth) return `${short(a)} – ${b.getUTCDate()}, ${b.getUTCFullYear()}`
  return `${short(a)}${sameYear ? '' : `, ${a.getUTCFullYear()}`} – ${short(b)}, ${b.getUTCFullYear()}`
}
