'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import { RangeCalendar } from '@/components/RangeCalendar'
import { addDays, daysInclusive, formatRange, monthEnd, monthStart, shiftMonth } from '@/lib/calendar'

/** The server accepts at most 366 days (app/(admin)/reports/page.tsx); checked here first so Apply never fails. */
const MAX_DAYS = 366

type Preset = { key: string; en: string; km: string; from: string; to: string; days?: 7 | 30 | 90 }

/**
 * Report period picker: the "custom range" segment next to 7 / 30 / 90 days. Opens a panel with
 * quick picks and a two-month range calendar (one month on phones, as a bottom sheet). Future days
 * can't be picked, the 366-day limit is explained before Apply, and every choice is a plain
 * `/reports?from=…&to=…` link, so the server stays the single source of truth.
 */
export function ReportRangePicker({ from, to, today, custom }: { from: string; to: string; today: string; custom: boolean }) {
  const { lang, t } = useI18n()
  const router = useRouter()
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<{ start: string; end: string }>({ start: from, end: to })
  const [month, setMonth] = useState(() => shiftMonth(to.slice(0, 7), -1))

  const lastMonth = shiftMonth(today.slice(0, 7), -1)
  const presets: Preset[] = [
    { key: 'today', en: 'Today', km: 'ថ្ងៃនេះ', from: today, to: today },
    { key: 'yesterday', en: 'Yesterday', km: 'ម្សិលមិញ', from: addDays(today, -1), to: addDays(today, -1) },
    { key: '7', en: 'Last 7 days', km: '7 ថ្ងៃចុងក្រោយ', from: addDays(today, -6), to: today, days: 7 },
    { key: '30', en: 'Last 30 days', km: '30 ថ្ងៃចុងក្រោយ', from: addDays(today, -29), to: today, days: 30 },
    { key: 'month', en: 'This month', km: 'ខែនេះ', from: monthStart(today), to: today },
    { key: 'last-month', en: 'Last month', km: 'ខែមុន', from: `${lastMonth}-01`, to: monthEnd(`${lastMonth}-01`) },
    { key: '90', en: 'Last 90 days', km: '90 ថ្ងៃចុងក្រោយ', from: addDays(today, -89), to: today, days: 90 },
    { key: 'year', en: 'This year', km: 'ឆ្នាំនេះ', from: `${today.slice(0, 4)}-01-01`, to: today },
  ]

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); triggerRef.current?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])

  function toggle() {
    if (!open) {
      // Re-open on the applied range, with its end month on the right.
      setDraft({ start: from, end: to })
      setMonth(shiftMonth(to.slice(0, 7), -1))
    }
    setOpen(!open)
  }

  function go(range: { from: string; to: string; days?: number }) {
    setOpen(false)
    router.push(range.days ? `/reports?days=${range.days}` : `/reports?from=${range.from}&to=${range.to}`)
  }

  function pick(date: string) {
    // First click starts a new range; the second ends it (an earlier day restarts from there).
    if (!draft.start || draft.end || date < draft.start) setDraft({ start: date, end: '' })
    else setDraft({ start: draft.start, end: date })
  }

  const span = draft.start && draft.end ? daysInclusive(draft.start, draft.end) : 0
  const tooLong = span > MAX_DAYS
  const activePreset = presets.find(preset => preset.from === draft.start && preset.to === draft.end)
  const dayCount = (count: number) => t(`${count} ${count === 1 ? 'day' : 'days'}`, `${count} ថ្ងៃ`)

  return <div ref={rootRef} className="relative col-span-3 sm:col-span-1">
    <button ref={triggerRef} type="button" onClick={toggle} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? `${id}-panel` : undefined}
      className={`flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors sm:w-auto ${custom || open ? 'bg-(--primary-glow) text-(--primary)' : 'text-(--text-secondary) hover:bg-(--bg-hover)'}`}>
      <CalendarDays size={16} aria-hidden="true" />
      <span className="whitespace-nowrap">{custom ? formatRange(from, to, lang) : t('Custom', 'ជ្រើសរើសខ្លួនឯង')}</span>
      <ChevronDown size={14} className={`transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>

    {open && <>
      {/* Phones: dim the page behind the bottom sheet. */}
      <div className="fixed inset-0 z-40 bg-black/40 sm:hidden" aria-hidden="true" onClick={() => setOpen(false)} />
      <div id={`${id}-panel`} role="dialog" aria-label={t('Choose report dates', 'ជ្រើសរើសកាលបរិច្ឆេទរបាយការណ៍')}
        className="fixed inset-x-2 bottom-[max(8px,env(safe-area-inset-bottom))] z-70 max-h-[calc(100*var(--dvh)-24px)] overflow-y-auto rounded-2xl border border-(--bg-border) bg-(--bg-card) shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-[calc(100%+8px)] sm:w-[min(48rem,calc(100*var(--vw)-48px))] sm:max-h-none sm:overflow-visible">
        <div className="grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[11rem_minmax(0,1fr)]">
          {/* Quick picks */}
          <div className="border-b border-(--bg-border) p-3 sm:border-r sm:border-b-0">
            <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-(--text-secondary)">{t('Quick picks', 'ជ្រើសរហ័ស')}</p>
            <div className="flex gap-1.5 overflow-x-auto pb-1 sm:grid sm:overflow-visible sm:pb-0">
              {presets.map(preset => {
                const on = activePreset?.key === preset.key
                return <button key={preset.key} type="button" onClick={() => go(preset)} aria-pressed={on}
                  className={`min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-3 text-left text-sm transition-colors ${on ? 'bg-(--primary-glow) font-semibold text-(--primary)' : 'text-(--text-primary) hover:bg-(--bg-hover)'}`}>
                  {lang === 'km' ? preset.km : preset.en}
                </button>
              })}
            </div>
          </div>

          {/* Calendar + footer */}
          <div className="min-w-0 p-4">
            <RangeCalendar months={2} month={month} onMonthChange={setMonth} start={draft.start} end={draft.end} today={today}
              onPick={pick} isDisabled={date => date > today}
              describe={date => date === draft.start ? t('start', 'ចាប់ផ្តើម') : date === draft.end ? t('end', 'បញ្ចប់') : ''} />
            <div className="mt-4 grid gap-3 border-t border-(--bg-border) pt-4 sm:flex sm:items-center sm:justify-between">
              <p className="min-w-0 text-sm" aria-live="polite">
                {draft.start && draft.end
                  ? <><strong className="font-semibold">{formatRange(draft.start, draft.end, lang)}</strong> <span className="text-(--text-secondary)">· {dayCount(span)}</span></>
                  : <span className="text-(--text-secondary)">{t('Now pick the last day.', 'ឥឡូវជ្រើសថ្ងៃចុងក្រោយ។')}</span>}
                {tooLong && <span role="alert" className="mt-1 block text-xs font-medium text-(--danger)">{t(`Reports cover up to ${MAX_DAYS} days. Choose a shorter range.`, `របាយការណ៍គ្របដណ្តប់បានរហូតដល់ ${MAX_DAYS} ថ្ងៃ។ សូមជ្រើសចន្លោះខ្លីជាងនេះ។`)}</span>}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <button type="button" onClick={() => { setOpen(false); triggerRef.current?.focus() }} className="min-h-11 sm:min-h-10 cursor-pointer rounded-lg border border-(--bg-border) px-4 text-sm font-medium hover:bg-(--bg-hover)">{t('Cancel', 'បោះបង់')}</button>
                <button type="button" disabled={!draft.start || !draft.end || tooLong} onClick={() => go({ from: draft.start, to: draft.end })} className="bg-(--primary) min-h-11 sm:min-h-10 cursor-pointer rounded-lg px-4 text-sm font-semibold text-(--text-invert) disabled:cursor-not-allowed disabled:opacity-50">{t('Apply', 'អនុវត្ត')}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>}
  </div>
}
