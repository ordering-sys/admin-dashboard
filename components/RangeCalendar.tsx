'use client'

import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { CALENDAR_NAMES, addDays, formatDate, pad, shiftMonth } from '@/lib/calendar'

/*
 * The admin's one calendar: a month grid (or two side by side) with range highlighting, used by
 * the Reports date range and the seasonal schedule. Dates are "YYYY-MM-DD" (Cambodia time).
 *
 * - Range band between `start` and `end`; while only `start` is chosen, hovering previews the band.
 * - Keyboard: arrows move a day/week, Home/End jump to the week's edges, PageUp/PageDown a month;
 *   moving past the visible month turns the page. Enter/Space picks (native buttons).
 */
export function RangeCalendar({ month, onMonthChange, months = 1, start, end, today, onPick, isDisabled, describe }: {
  /** First visible month, "YYYY-MM". */
  month: string
  onMonthChange: (month: string) => void
  months?: 1 | 2
  start?: string
  end?: string
  today: string
  onPick: (date: string) => void
  isDisabled?: (date: string) => boolean
  /** Extra words for a day's accessible name (e.g. "start"). */
  describe?: (date: string) => string
}) {
  const { lang, t } = useI18n()
  const [hover, setHover] = useState<string | null>(null)
  const [focusDate, setFocusDate] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const visible = Array.from({ length: months }, (_, index) => shiftMonth(month, index))
  const lastVisible = visible[visible.length - 1]

  // After keyboard navigation turns the page, move focus to the intended day once it renders.
  useEffect(() => {
    if (!focusDate) return
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-date="${focusDate}"]`)?.focus()
  }, [focusDate, month])

  const bandEnd = end || (start && hover && hover > start ? hover : '')

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -weekday, End: 6 - weekday }
    let next: string | null = null
    if (event.key in step) next = addDays(date, step[event.key])
    else if (event.key === 'PageUp' || event.key === 'PageDown') {
      const target = shiftMonth(date.slice(0, 7), event.key === 'PageUp' ? -1 : 1)
      const day = Math.min(Number(date.slice(8)), new Date(Date.UTC(Number(target.slice(0, 4)), Number(target.slice(5)), 0)).getUTCDate())
      next = `${target}-${pad(day)}`
    }
    if (!next) return
    event.preventDefault()
    const nextMonth = next.slice(0, 7)
    if (nextMonth < month) onMonthChange(nextMonth)
    else if (nextMonth > lastVisible) onMonthChange(shiftMonth(nextMonth, -(months - 1)))
    setFocusDate(next)
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-date="${next}"]`)?.focus()
  }

  // One day in the tab order per month: the selected start, else today, else the 1st.
  const tabStop = (monthKey: string) => [focusDate, start, end, today].find(date => date?.startsWith(monthKey)) ?? `${monthKey}-01`

  return <div ref={rootRef} className={`grid grid-cols-[minmax(0,1fr)] gap-6 ${months === 2 ? 'sm:grid-cols-2' : ''}`} onMouseLeave={() => setHover(null)}>
    {visible.map((monthKey, index) => {
      const [year, monthIndex] = monthKey.split('-').map(Number)
      const firstWeekday = new Date(Date.UTC(year, monthIndex - 1, 1)).getUTCDay()
      const daysInMonth = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate()
      const focusable = tabStop(monthKey)
      return <div key={monthKey} className={months === 2 && index === 0 ? 'hidden sm:block' : ''}>
        <div className="mb-2 flex h-10 items-center justify-between gap-2">
          {/* Previous: on the first month; with two months on phones (first one hidden) it moves to the second. */}
          {index === 0 || months === 2
            ? <button type="button" onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label={t('Previous month', 'ខែមុន')} className={`size-10 cursor-pointer place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary) ${months === 2 && index > 0 ? 'grid sm:invisible' : 'grid'}`}><ChevronLeft className="size-4" /></button>
            : <span className="size-10" aria-hidden="true" />}
          <span className="text-sm font-semibold text-(--text-primary)" aria-live="polite">{CALENDAR_NAMES[lang].months[monthIndex - 1]} {year}</span>
          {index === visible.length - 1
            ? <button type="button" onClick={() => onMonthChange(shiftMonth(month, 1))} aria-label={t('Next month', 'ខែបន្ទាប់')} className="grid size-10 cursor-pointer place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-hover) hover:text-(--text-primary)"><ChevronRight className="size-4" /></button>
            : <span className="size-10" aria-hidden="true" />}
        </div>
        <div className="grid grid-cols-7 text-center" role="group" aria-label={`${CALENDAR_NAMES[lang].months[monthIndex - 1]} ${year}`}>
          {CALENDAR_NAMES[lang].weekdayShort.map(day => <span key={day} className="pb-1 text-[11px] font-semibold text-(--text-secondary)" aria-hidden="true">{day}</span>)}
          {Array.from({ length: firstWeekday }, (_, blank) => <span key={`blank-${blank}`} />)}
          {Array.from({ length: daysInMonth }, (_, dayIndex) => {
            const date = `${monthKey}-${pad(dayIndex + 1)}`
            const isStart = date === start
            const isEnd = date === (end || '')
            const edge = isStart || isEnd
            const inBand = Boolean(start && bandEnd && date > start && date < bandEnd)
            const bandEdgeEnd = date === bandEnd
            const disabled = isDisabled?.(date) ?? false
            const band = (inBand || ((isStart || bandEdgeEnd) && start && bandEnd && start !== bandEnd))
              ? `bg-(--primary-glow) ${isStart ? 'rounded-l-lg' : ''} ${bandEdgeEnd ? 'rounded-r-lg' : ''}` : ''
            const extra = describe?.(date)
            return <div key={date} className={`py-0.5 ${band}`}>
              <button type="button" data-date={date} disabled={disabled} tabIndex={date === focusable ? 0 : -1}
                onClick={() => { setFocusDate(date); onPick(date) }} onKeyDown={event => onKeyDown(event, date)}
                onMouseEnter={() => setHover(date)} onFocus={() => setHover(date)}
                aria-pressed={edge}
                aria-label={`${formatDate(date, lang, { withYear: true, long: true })}${extra ? ` · ${extra}` : ''}${date === today ? ` · ${t('today', 'ថ្ងៃនេះ')}` : ''}`}
                className={`relative mx-auto grid size-9 cursor-pointer place-items-center rounded-lg text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--primary) disabled:cursor-not-allowed disabled:opacity-30 sm:size-10 ${edge || bandEdgeEnd && start && !end ? 'bg-(--primary) text-(--text-invert)' : inBand ? 'text-(--primary)' : 'text-(--text-primary) hover:bg-(--bg-hover)'}`}>
                {dayIndex + 1}
                {date === today && !edge && <span className="absolute bottom-1 size-1 rounded-full bg-(--primary)" aria-hidden="true" />}
              </button>
            </div>
          })}
        </div>
      </div>
    })}
  </div>
}
