'use client'

import { useState, useSyncExternalStore } from 'react'
import { ArrowRight, CalendarDays, Clock, Globe2, Moon, Sun, Sunrise, Sunset } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { RangeCalendar } from '@/components/RangeCalendar'
import { CAMBODIA_OFFSET_MS, addDays, cambodiaNow, formatDate, formatTime, monthEnd, pad } from '@/lib/calendar'

export { cambodiaNow }

/*
 * Seasonal schedule picker: one inline range calendar for Start and End, plus a time picker
 * grouped the way people say times in Khmer — ព្រឹក · រសៀល · ល្ងាច · យប់ (morning, afternoon,
 * evening, night). Each time is shown once, in the reader's language: "8:40 យប់" or "8:40 PM".
 *
 * Values are Cambodia wall-clock strings "YYYY-MM-DDTHH:mm" (Asia/Phnom_Penh, UTC+7, no DST), the
 * same timezone the reports use. The form converts them with `cambodiaToIso` / `isoToCambodia`.
 *
 * The calendar and date helpers are shared with the Reports range picker (components/RangeCalendar,
 * lib/calendar), so every date picker in the admin looks and behaves the same.
 */

const noopSubscribe = () => () => {}

/** Parts of the day, in the order people read a day. Night wraps past midnight. */
const PERIODS = [
  { key: 'morning', en: 'Morning', km: 'ព្រឹក', icon: Sunrise, hours: [5, 6, 7, 8, 9, 10, 11] },
  { key: 'afternoon', en: 'Afternoon', km: 'រសៀល', icon: Sun, hours: [12, 13, 14, 15, 16] },
  { key: 'evening', en: 'Evening', km: 'ល្ងាច', icon: Sunset, hours: [17, 18] },
  { key: 'night', en: 'Night', km: 'យប់', icon: Moon, hours: [19, 20, 21, 22, 23, 0, 1, 2, 3, 4] },
] as const
const MINUTE_STEPS = Array.from({ length: 12 }, (_, index) => index * 5)
const DURATIONS = [
  { days: 1, en: 'Just that day', km: 'តែថ្ងៃនោះ' },
  { days: 3, en: '3 days', km: '3 ថ្ងៃ' },
  { days: 7, en: '1 week', km: '1 សប្តាហ៍' },
  { days: 14, en: '2 weeks', km: '2 សប្តាហ៍' },
  { days: 0, en: 'To month end', km: 'ដល់ចុងខែ' },
] as const

/** ISO instant → Cambodia wall time "YYYY-MM-DDTHH:mm" ('' if invalid). */
export function isoToCambodia(value: string | null): string {
  const time = value ? Date.parse(value) : NaN
  return Number.isFinite(time) ? new Date(time + CAMBODIA_OFFSET_MS).toISOString().slice(0, 16) : ''
}

/** Cambodia wall time "YYYY-MM-DDTHH:mm" → ISO instant ('' if incomplete). */
export function cambodiaToIso(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return ''
  const time = Date.parse(`${value}:00+07:00`)
  return Number.isFinite(time) ? new Date(time).toISOString() : ''
}

function parse(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2})?:(\d{2})?$/.exec(value)
  return { date: match?.[1] ?? '', hour: match?.[2] ? Number(match[2]) : null, minute: match?.[3] ? Number(match[3]) : null }
}

function compose(date: string, hour: number | null, minute: number | null) {
  return `${date}T${hour == null ? '' : pad(hour)}:${minute == null ? '' : pad(minute)}`
}

export { formatTime }

function durationLabel(ms: number, t: ReturnType<typeof useI18n>['t']) {
  const totalMinutes = Math.round(ms / 60_000)
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  return [
    days && t(`${days} ${days === 1 ? 'day' : 'days'}`, `${days} ថ្ងៃ`),
    hours && t(`${hours} h`, `${hours} ម៉ោង`),
    !days && minutes && t(`${minutes} min`, `${minutes} នាទី`),
  ].filter(Boolean).join(' ')
}

type Field = 'start' | 'end'

export function SeasonalSchedulePicker({ start, end, onChange }: {
  start: string
  end: string
  onChange: (start: string, end: string) => void
}) {
  const { lang, t } = useI18n()
  const s = parse(start)
  const e = parse(end)
  const today = cambodiaNow().slice(0, 10)
  const thisYear = today.slice(0, 4)
  const [active, setActive] = useState<Field>(s.date ? 'end' : 'start')
  const [month, setMonth] = useState(() => (s.date || today).slice(0, 7))
  const current = active === 'start' ? s : e
  // Read after hydration only (the server render has no device timezone).
  const browserOffsetDiffers = useSyncExternalStore(noopSubscribe, () => new Date().getTimezoneOffset() !== -420, () => false)
  const dateText = (date: string, long = false) => formatDate(date, lang, { withYear: long || date.slice(0, 4) !== thisYear, long })

  function pickDay(date: string) {
    if (active === 'start') {
      // A start after the chosen end clears the end so the range can't silently run backwards.
      onChange(compose(date, s.hour ?? 8, s.minute ?? 0), e.date && e.date < date ? '' : end)
      setActive('end')
    } else {
      onChange(start, compose(date, e.hour ?? 23, e.minute ?? 59))
    }
  }

  function setTime(hour: number | null, minute: number | null) {
    if (!current.date) return
    const value = compose(current.date, hour, minute)
    if (active === 'start') onChange(value, end)
    else onChange(start, value)
  }

  function startNow() {
    const now = cambodiaNow()
    onChange(now, e.date && e.date >= now.slice(0, 10) ? end : compose(addDays(now.slice(0, 10), 6), 23, 59))
    setMonth(now.slice(0, 7))
    setActive('end')
  }

  function applyDuration(days: number) {
    if (!s.date) return
    onChange(start, compose(days === 0 ? monthEnd(s.date) : addDays(s.date, days - 1), 23, 59))
    setActive('end')
  }

  const startIso = cambodiaToIso(start)
  const endIso = cambodiaToIso(end)
  const span = startIso && endIso ? Date.parse(endIso) - Date.parse(startIso) : 0
  const minuteOptions = current.minute != null && !MINUTE_STEPS.includes(current.minute) ? [...MINUTE_STEPS, current.minute].sort((a, b) => a - b) : MINUTE_STEPS
  // Only the first matching length lights up ("1 week" and "To month end" can land on the same day).
  const matchedDuration = DURATIONS.findIndex(option => s.date && e.hour === 23 && e.minute === 59
    && e.date === (option.days === 0 ? monthEnd(s.date) : addDays(s.date, option.days - 1)))
  const edgeTime = active === 'start' ? { hour: 0, minute: 0, en: 'Start of day', km: 'ដើមថ្ងៃ' } : { hour: 23, minute: 59, en: 'End of day', km: 'ចុងថ្ងៃ' }

  const fieldCard = (field: Field) => {
    const value = field === 'start' ? s : e
    const selected = active === field
    return <button type="button" onClick={() => { setActive(field); if (value.date) setMonth(value.date.slice(0, 7)) }} aria-pressed={selected}
      className={`w-full min-w-0 cursor-pointer rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) ${selected ? 'border-(--primary) bg-(--primary-glow)' : 'border-(--bg-border) bg-(--bg-card) hover:bg-(--bg-hover)'}`}>
      <span className={`block text-[11px] font-semibold uppercase tracking-wider ${selected ? 'text-(--primary)' : 'text-(--text-secondary)'}`}>{field === 'start' ? t('Start', 'ចាប់ផ្តើម') : t('End', 'បញ្ចប់')}</span>
      <span className="mt-1 block truncate text-sm font-semibold text-(--text-primary)">{value.date ? dateText(value.date) : t('Pick a day', 'ជ្រើសថ្ងៃ')}</span>
      <span className="mt-0.5 block truncate text-xs text-(--text-secondary)">{value.hour != null && value.minute != null ? formatTime(value.hour, value.minute, lang) : '—'}</span>
    </button>
  }

  const chip = (label: string, onClick: () => void, on = false, disabled = false) =>
    <button key={label} type="button" onClick={onClick} disabled={disabled} aria-pressed={on}
      className={`min-h-10 cursor-pointer rounded-full border px-3 text-xs leading-tight font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? 'border-(--primary) bg-(--primary) text-(--text-invert)' : 'border-(--bg-border) bg-(--bg-card) text-(--text-primary) hover:border-(--primary) hover:text-(--primary)'}`}>{label}</button>

  const timeButton = (label: string, on: boolean, onClick: () => void, ariaLabel: string) =>
    <button key={ariaLabel} type="button" onClick={onClick} disabled={!current.date} aria-pressed={on} aria-label={ariaLabel}
      className={`grid min-h-10 min-w-0 cursor-pointer place-items-center rounded-lg text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--primary) disabled:cursor-not-allowed disabled:opacity-40 ${on ? 'bg-(--primary) text-(--text-invert) shadow-sm' : 'bg-(--bg-elevated) text-(--text-primary) hover:bg-(--primary-glow) hover:text-(--primary)'}`}>{label}</button>

  return <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
    {/* Start → End summary cards; the active one is edited by the calendar and time picker below. */}
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1.5 sm:gap-2">
      {fieldCard('start')}
      <ArrowRight className="size-4 self-center text-(--text-secondary)" aria-hidden="true" />
      {fieldCard('end')}
    </div>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:flex sm:flex-wrap sm:items-center">
      <div className="flex items-center gap-2">
        {chip(t('Start now', 'ចាប់ផ្តើមឥឡូវ'), startNow)}
        <span className="mx-1 hidden h-5 w-px bg-(--bg-border) sm:block" aria-hidden="true" />
        <span className="text-xs text-(--text-secondary)">{t('Show for', 'បង្ហាញរយៈ')}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
        {DURATIONS.map((option, index) => chip(lang === 'km' ? option.km : option.en, () => applyDuration(option.days), index === matchedDuration, !s.date))}
      </div>
    </div>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      {/* Range calendar (shared with Reports) */}
      <div className="self-start rounded-xl border border-(--bg-border) bg-(--bg-card) p-3" role="group" aria-label={active === 'start' ? t('Choose the start day', 'ជ្រើសថ្ងៃចាប់ផ្តើម') : t('Choose the end day', 'ជ្រើសថ្ងៃបញ្ចប់')}>
        <RangeCalendar month={month} onMonthChange={setMonth} start={s.date || undefined} end={e.date || undefined} today={today}
          onPick={pickDay} isDisabled={date => date < today || (active === 'end' && Boolean(s.date) && date < s.date)}
          describe={date => date === s.date ? t('start', 'ចាប់ផ្តើម') : date === e.date ? t('end', 'បញ្ចប់') : ''} />
      </div>

      {/* Time picker for the active field, grouped by part of the day */}
      <div className="min-w-0 rounded-xl border border-(--bg-border) bg-(--bg-card) p-3 sm:p-4" role="group" aria-label={active === 'start' ? t('Start time', 'ម៉ោងចាប់ផ្តើម') : t('End time', 'ម៉ោងបញ្ចប់')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-(--text-secondary)"><Clock className="size-3.5 text-(--primary)" aria-hidden="true" />{active === 'start' ? t('Start time', 'ម៉ោងចាប់ផ្តើម') : t('End time', 'ម៉ោងបញ្ចប់')}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-(--text-primary) tabular-nums" aria-live="polite">
              {current.hour != null && current.minute != null ? formatTime(current.hour, current.minute, lang) : <span className="text-base font-medium text-(--text-secondary)">{current.date ? t('Choose a time', 'ជ្រើសម៉ោង') : t('Pick a day first', 'សូមជ្រើសថ្ងៃជាមុនសិន')}</span>}
            </p>
          </div>
          {chip(`${lang === 'km' ? edgeTime.km : edgeTime.en} · ${formatTime(edgeTime.hour, edgeTime.minute, lang)}`, () => setTime(edgeTime.hour, edgeTime.minute), current.hour === edgeTime.hour && current.minute === edgeTime.minute, !current.date)}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PERIODS.map(period => {
            const Icon = period.icon
            return <div key={period.key} className="min-w-0">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-(--text-secondary)"><Icon className="size-3.5" aria-hidden="true" />{lang === 'km' ? period.km : period.en}</p>
              <div className="grid grid-cols-5 gap-1.5">
                {period.hours.map(hour => timeButton(String(((hour + 11) % 12) + 1), current.hour === hour, () => setTime(hour, current.minute ?? 0), formatTime(hour, current.minute ?? 0, lang)))}
              </div>
            </div>
          })}
        </div>

        <p className="mt-4 mb-1.5 text-xs font-semibold text-(--text-secondary)">{t('Minute', 'នាទី')}</p>
        <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
          {minuteOptions.map(minute => timeButton(`:${pad(minute)}`, current.minute === minute, () => setTime(current.hour ?? 0, minute), t(`${minute} minutes`, `${minute} នាទី`)))}
        </div>
      </div>
    </div>

    {/* Plain-language confirmation of what guests will get */}
    <div className="grid gap-1.5 rounded-xl border border-(--bg-border) bg-(--bg-card) p-3 text-xs leading-5 text-(--text-secondary)">
      {startIso && endIso && span > 0 && <p className="text-sm text-(--text-primary)">
        <CalendarDays className="mr-1.5 inline size-4 align-[-3px] text-(--primary)" aria-hidden="true" />
        {t('Shows for', 'បង្ហាញរយៈ')} <strong>{durationLabel(span, t)}</strong>{t(': from ', ' ៖ ពី ')}
        <strong>{dateText(s.date, true)}, {formatTime(s.hour!, s.minute!, lang)}</strong>{t(' to ', ' ដល់ ')}
        <strong>{dateText(e.date, true)}, {formatTime(e.hour!, e.minute!, lang)}</strong>
      </p>}
      <p><Globe2 className="mr-1 inline size-3.5 align-[-2px]" aria-hidden="true" />{t('Times are Cambodia time (Phnom Penh, UTC+7). After the end time, the guest website returns to its normal saved colors.', 'ពេលវេលាគិតតាមម៉ោងកម្ពុជា (ភ្នំពេញ UTC+7)។ ក្រោយពេលបញ្ចប់ គេហទំព័រភ្ញៀវនឹងត្រឡប់ទៅពណ៌ធម្មតាដែលបានរក្សាទុកវិញ។')}</p>
      {browserOffsetDiffers && <p className="font-semibold text-(--primary)">{t('Your device is set to a different timezone — the times above are still Cambodia time.', 'ឧបករណ៍របស់អ្នកប្រើល្វែងម៉ោងផ្សេង — ពេលវេលាខាងលើនៅតែជាម៉ោងកម្ពុជា។')}</p>}
    </div>
  </div>
}
