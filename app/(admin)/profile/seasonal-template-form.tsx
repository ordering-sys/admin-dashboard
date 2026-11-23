'use client'

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, Maximize2, Monitor, RotateCcw, Save, Smartphone, X } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateSeasonalTemplate } from './actions'
import { SeasonalDateTimeField } from './seasonal-date-time-field'

type Setting = { public_template_key: string | null; public_template_starts_at: string | null; public_template_ends_at: string | null }
const templates = [
  { key: 'christmas', label: 'Christmas', detail: 'Gentle snowfall, pine and berry baubles', accent: '#d7474e', secondary: '#316c59' },
  { key: 'khmer_new_year', label: 'Khmer New Year', detail: 'Angkor sunrise, rumduol, krama and the chhoung game', accent: '#e8ad37', secondary: '#4e9b79' },
  { key: 'chinese_new_year', label: 'Chinese New Year', detail: 'Red lanterns, plum blossom and the lion dance', accent: '#d83c37', secondary: '#a9822e' },
  { key: 'new_year', label: 'New Year', detail: 'Midnight gala, gold deco and fireworks', accent: '#7d73d8', secondary: '#427ca8' },
  { key: 'water_festival', label: 'Khmer Water Festival', detail: 'Dragon boats, floating lights and the full moon', accent: '#319ec4', secondary: '#386baa' },
] as const

function LanternArtwork() {
  return <svg viewBox="0 0 64 80" fill="none" className="size-7" aria-hidden="true"><path d="M23 9h18M32 3v6M20 15C9 24 9 52 20 61h24c11-9 11-37 0-46H20Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /><path d="M20 15h24M20 61h24M32 15v46M15 38h34M25 66h14M32 66v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M20 15C9 24 9 52 20 61h24c11-9 11-37 0-46H20Z" fill="currentColor" fillOpacity=".12" /></svg>
}

/* Christmas artwork — hand-drawn SVG, same style as owner-website/components/site/christmas/ChristmasArt.tsx (no icon library). */
function ChristmasTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M6 9C12 11 18 11 24 9C30 11 36 11 42 9" />
    <path d="M24 9V15" strokeWidth="1.75" />
    <rect x="20" y="15" width="8" height="4" rx="1" fill="currentColor" fillOpacity=".55" />
    <circle cx="24" cy="31" r="12" fill="currentColor" fillOpacity=".2" />
    <path d="M12.6 32C17 35 31 35 35.4 32" />
    <path d="M17.5 26A7.5 7.5 0 0 1 21 22.5" strokeWidth="2.75" strokeOpacity=".9" />
    <path d="M6 9L10 3.5M14 10.2L15.5 4M42 9L38 3.5M34 10.2L32.5 4" strokeWidth="1.75" />
  </svg>
}

function ChristmasBranchArtwork() {
  const leaves: [number, number, number, number][] = [[106, 6, -100, 1.3], [90, 10, -103, 1.25], [74, 15, -104, 1.2], [58, 20, -103, 1.1], [42, 24, -100, 1], [26, 26, -96, .9]]
  return <svg viewBox="0 0 112 112" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-28" aria-hidden="true" focusable="false">
    <path d="M112 4C86 8 60 20 34 25C26 26.5 20 27 14 26" />
    {leaves.map(([x, y, a, s]) => <g key={x} transform={`translate(${x} ${y}) rotate(${a}) scale(${s})`}><path d="M0 0C-5-1-8-6-8-10C-3-9-1-5 0 0Z" fill="currentColor" fillOpacity=".3" /><path d="M0 0C5-1 8-6 8-10C3-9 1-5 0 0Z" fill="currentColor" fillOpacity=".2" /></g>)}
    <path d="M80 13V46" strokeWidth="1" /><circle cx="80" cy="58" r="10" fill="currentColor" fillOpacity=".35" />
    <path d="M48 23V62" strokeWidth="1" /><circle cx="48" cy="71" r="7.5" fill="currentColor" fillOpacity=".35" />
  </svg>
}

/* Khmer New Year artwork ("Angkor Sunrise") — matching owner-website/components/site/khmer-new-year (no icon library). */
function RumduolArtwork() {
  return <svg viewBox="-12 -12 24 24" fill="currentColor" className="size-7" aria-hidden="true" focusable="false">
    {[0, 120, 240].map(angle => <path key={angle} d="M0 -1.5C-4.2 -3.5 -5 -9.5 0 -11.2C5 -9.5 4.2 -3.5 0 -1.5Z" fillOpacity=".85" transform={`rotate(${angle})`} />)}
    <circle r="4.4" fillOpacity=".55" />
  </svg>
}

function AngkorSunriseArtwork() {
  const tower = (cx: number, base: number, w: number, h: number) => `M${cx - w} ${base}L${cx - w} ${base - h * 0.32}C${cx - w * 1.18} ${base - h * 0.58} ${cx - w * 0.62} ${base - h * 0.86} ${cx} ${base - h}C${cx + w * 0.62} ${base - h * 0.86} ${cx + w * 1.18} ${base - h * 0.58} ${cx + w} ${base - h * 0.32}L${cx + w} ${base}Z`
  return <svg viewBox="0 0 112 112" fill="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <circle cx="56" cy="52" r="20" fillOpacity=".35" />
    {Array.from({ length: 9 }, (_, i) => <path key={i} d="M56 26V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" transform={`rotate(${-80 + i * 20} 56 52)`} />)}
    <path d={`M4 96V90H108V96ZM14 90V84H98V90ZM30 84V78H82V84Z${tower(40, 78, 4, 18)}${tower(72, 78, 4, 18)}${tower(56, 78, 6, 32)}`} />
    <path d="M10 102H102M24 108H88" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".5" />
  </svg>
}

/* Chinese New Year artwork ("Spring Lanterns") — a plum branch in blossom, matching owner-website/components/site/chinese-new-year (no icon library). */
function PlumBranchArtwork() {
  const blossoms: [number, number, number][] = [[30, 34, 7], [58, 52, 8], [84, 46, 6.5], [96, 78, 7], [44, 76, 5.5]]
  return <svg viewBox="0 0 112 112" fill="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <path d="M4 14C30 24 50 40 66 60C78 74 90 86 108 104M30 34C36 22 46 16 60 12M66 60C74 50 86 46 96 48M48 44C46 58 44 68 44 76" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    {blossoms.map(([x, y, r]) => <g key={x}>
      {[0, 72, 144, 216, 288].map(angle => <circle key={angle} cx={x + Math.cos(((angle - 90) * Math.PI) / 180) * r * 0.8} cy={y + Math.sin(((angle - 90) * Math.PI) / 180) * r * 0.8} r={r * 0.62} fillOpacity=".45" />)}
      <circle cx={x} cy={y} r={r * 0.35} />
    </g>)}
  </svg>
}

/* New Year artwork ("Midnight Gala", Art Deco) — hand-drawn SVG, matching owner-website/components/site/new-year (no icon library). */
function NewYearTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M10 16A14 14 0 0 1 38 16" strokeWidth="1.5" strokeOpacity=".75" />
    <path d="M24 2V8M14 5L17 10M34 5L31 10M7 12L12 14M41 12L36 14" strokeWidth="1.5" />
    <path d="M15 20H33L31.5 27C30.5 31 27.5 33 24 33C20.5 33 17.5 31 16.5 27Z" fill="currentColor" fillOpacity=".25" />
    <path d="M24 33V42M18 44H30" />
    <circle cx="21" cy="25" r="1" fill="currentColor" /><circle cx="26" cy="27.5" r=".9" fill="currentColor" />
  </svg>
}

function NewYearFanArtwork() {
  const rays = Array.from({ length: 9 }, (_, i) => {
    const angle = Math.PI / 2 + (Math.PI / 2) * (i / 8)
    return { x1: 112 + Math.cos(angle) * 34, y1: Math.sin(angle) * 34, x2: 112 + Math.cos(angle) * 108, y2: Math.sin(angle) * 108 }
  })
  return <svg viewBox="0 0 112 112" fill="none" stroke="currentColor" strokeLinecap="round" className="size-28" aria-hidden="true" focusable="false">
    {[34, 58, 84, 108].map(radius => <path key={radius} d={`M${112 - radius} 0A${radius} ${radius} 0 0 0 112 ${radius}`} strokeWidth="1.5" />)}
    {rays.map(({ x1, y1, x2, y2 }, i) => <path key={i} d={`M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`} strokeWidth={i % 2 ? 1 : 1.75} />)}
    <path d="M112 0H90A22 22 0 0 0 112 22Z" fill="currentColor" fillOpacity=".5" stroke="none" />
  </svg>
}

/* Water Festival artwork ("River of Lights") — hand-drawn SVG, matching owner-website/components/site/water-festival (no icon library). */
function WaterFestivalTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <circle cx="35" cy="11" r="6" fill="currentColor" fillOpacity=".3" strokeWidth="1.5" />
    <path d="M5 29H41C40 33 37 35 33 35H13C9 35 6 33 5 29Z" fill="currentColor" fillOpacity=".25" />
    <path d="M41 29C43 26 43 22 40 20C39 22 39 25 41 29Z" strokeWidth="1.75" />
    <path d="M13 29L10 23M19 29L16 23M25 29L22 23M31 29L28 23" strokeWidth="1.5" />
    <path d="M4 41C8 39 12 39 16 41C20 43 24 43 28 41C32 39 36 39 40 41" strokeWidth="1.5" strokeOpacity=".8" />
  </svg>
}

function WaterFestivalMoonArtwork() {
  return <svg viewBox="0 0 112 112" fill="none" stroke="currentColor" strokeLinecap="round" className="size-28" aria-hidden="true" focusable="false">
    <circle cx="70" cy="38" r="26" fill="currentColor" fillOpacity=".35" stroke="none" />
    <path d="M62 44C60 38 63 32 66 30M70 44C70 37 72 31 74 30" strokeWidth="2" />
    {[78, 90, 102].map((y, i) => <path key={y} d={`M${-4 + i * 6} ${y}${'q10 -6 20 0'.repeat(6)}`} strokeWidth={i === 1 ? 2 : 1.5} />)}
    <path d="M58 70h24M62 76h16" strokeWidth="1.5" strokeOpacity=".7" />
  </svg>
}

function FestivalArtwork({ kind, accent, secondary }: { kind: (typeof templates)[number]['key']; accent: string; secondary: string }) {
  let tileIcon: ReactNode
  let watermarkIcon: ReactNode
  if (kind === 'christmas') {
    tileIcon = <ChristmasTileArtwork />
    watermarkIcon = <ChristmasBranchArtwork />
  } else if (kind === 'khmer_new_year') {
    tileIcon = <RumduolArtwork />
    watermarkIcon = <AngkorSunriseArtwork />
  } else if (kind === 'chinese_new_year') {
    tileIcon = <LanternArtwork />
    watermarkIcon = <PlumBranchArtwork />
  } else if (kind === 'new_year') {
    tileIcon = <NewYearTileArtwork />
    watermarkIcon = <NewYearFanArtwork />
  } else {
    tileIcon = <WaterFestivalTileArtwork />
    watermarkIcon = <WaterFestivalMoonArtwork />
  }
  return <>
    <span aria-hidden="true" className="relative z-10 grid size-12 place-items-center rounded-xl text-white shadow-md" style={{ background: `linear-gradient(145deg, ${secondary}, ${accent})` }}>{tileIcon}</span>
    <span aria-hidden="true" className="pointer-events-none absolute -bottom-8 -right-4 scale-90 opacity-[0.12] transition-transform duration-150 group-hover:-translate-y-1 motion-reduce:transition-none" style={{ color: kind === 'chinese_new_year' ? secondary : accent }}>{watermarkIcon}</span>
  </>
}

function toLocal(value: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

function toIso(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return ''
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : ''
}

export function SeasonalTemplateForm({ setting, previewBase }: { setting: Setting; previewBase: string | null }) {
  const [selected, setSelected] = useState(setting.public_template_key ?? '')
  const [scheduled, setScheduled] = useState(Boolean(setting.public_template_starts_at && setting.public_template_ends_at))
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false)
  const previewDialog = useRef<HTMLDialogElement>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [state, action, pending] = useActionState(updateSeasonalTemplate, { message: '', success: false })

  useEffect(() => {
    queueMicrotask(() => {
      setStartsAt(toLocal(setting.public_template_starts_at))
      setEndsAt(toLocal(setting.public_template_ends_at))
    })
  }, [setting.public_template_starts_at, setting.public_template_ends_at])
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  useEffect(() => {
    const refresh = () => setCurrentTime(Date.now())
    queueMicrotask(refresh)
    const interval = window.setInterval(refresh, 60_000)
    return () => window.clearInterval(interval)
  }, [])
  useEffect(() => {
    const dialog = previewDialog.current
    if (!dialog) return
    if (fullPreviewOpen && !dialog.open) dialog.showModal()
    if (!fullPreviewOpen && dialog.open) dialog.close()
  }, [fullPreviewOpen])

  const previewUrl = previewBase ? `${previewBase}?templatePreview=${encodeURIComponent(selected || 'default')}` : null
  const savedEnd = setting.public_template_ends_at ? Date.parse(setting.public_template_ends_at) : NaN
  const expired = setting.public_template_key && Number.isFinite(savedEnd) && savedEnd <= currentTime
  const startIso = toIso(startsAt)
  const endIso = toIso(endsAt)
  const scheduleIncomplete = Boolean(selected && scheduled && (!startIso || !endIso))
  const scheduleError = !selected || !scheduled || scheduleIncomplete ? '' : Date.parse(startIso) >= Date.parse(endIso) ? 'End must be later than start.' : currentTime && Date.parse(endIso) <= currentTime ? 'End must be in the future.' : ''

  return <div className="grid gap-7">
    <form action={action} className="grid gap-6">
      <input type="hidden" name="template_key" value={selected} />
      <input type="hidden" name="template_mode" value={scheduled ? 'scheduled' : 'manual'} />
      <input type="hidden" name="starts_at" value={scheduled ? startIso : ''} />
      <input type="hidden" name="ends_at" value={scheduled ? endIso : ''} />
      <div>
        <p className="mb-3 text-sm font-semibold">Choose a design</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6" role="group" aria-label="Seasonal templates">
          {templates.map((template, index) => <button key={template.key} type="button" aria-pressed={selected === template.key} onClick={() => setSelected(template.key)} className={`group relative min-h-40 cursor-pointer overflow-hidden rounded-2xl border p-5 text-left shadow-sm transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none motion-reduce:hover:transform-none ${index < 3 ? 'xl:col-span-2' : 'xl:col-span-3'} ${index === 4 ? 'sm:col-span-2 xl:col-span-3' : ''} `} style={{ borderColor: selected === template.key ? template.accent : `${template.accent}55`, background: `linear-gradient(125deg, var(--bg-card) 58%, ${template.secondary}12)`, boxShadow: selected === template.key ? `0 0 0 2px ${template.accent}, 0 10px 24px -12px ${template.accent}88` : undefined }}>
            <FestivalArtwork kind={template.key} accent={template.accent} secondary={template.secondary} />
            <span className="absolute right-5 top-5 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-[var(--text-secondary)]">{selected === template.key && <span aria-hidden="true" className="relative grid size-4 place-items-center rounded-full" style={{ background: template.accent }}><span className="mb-0.5 block h-2 w-1 rotate-45 border-b-2 border-r-2 border-white" /></span>}{selected === template.key ? 'Selected' : 'Theme'}</span>
            <span className="relative z-10 mt-4 block max-w-[82%] text-sm font-semibold text-[var(--text-primary)]">{template.label}</span><span className="relative z-10 mt-1 block max-w-[82%] text-xs leading-5 text-[var(--text-secondary)]">{template.detail}</span>
          </button>)}
        </div>
        <p className="mt-3 text-xs text-[var(--text-secondary)]">Design colors, icons, and animations are locked so each template stays consistent.</p>
      </div>
      <fieldset className="min-w-0 border-t border-[var(--bg-border)] pt-5" disabled={!selected}>
        <legend className="text-sm font-semibold">When should it appear?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={`flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm focus-within:ring-2 focus-within:ring-[var(--primary-glow)] ${!scheduled ? 'border-[var(--primary)] bg-[var(--primary-glow)]' : 'border-[var(--bg-border)] bg-[var(--bg-card)]'}`}><input type="radio" name="display_window" checked={!scheduled} onChange={() => setScheduled(false)} className="mt-1 accent-[var(--primary)]" /><span><span className="block font-semibold text-[var(--text-primary)]">Show now</span><span className="mt-1 block text-xs leading-5 text-[var(--text-secondary)]">Stays on until you change or reset it.</span></span></label>
          <label className={`flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm focus-within:ring-2 focus-within:ring-[var(--primary-glow)] ${scheduled ? 'border-[var(--primary)] bg-[var(--primary-glow)]' : 'border-[var(--bg-border)] bg-[var(--bg-card)]'}`}><input type="radio" name="display_window" checked={scheduled} onChange={() => setScheduled(true)} className="mt-1 accent-[var(--primary)]" /><span><span className="block font-semibold text-[var(--text-primary)]">Set a schedule</span><span className="mt-1 block text-xs leading-5 text-[var(--text-secondary)]">Starts and ends at the times you choose.</span></span></label>
        </div>
        {scheduled && <div className="mt-3 grid gap-4 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] p-4 sm:grid-cols-2">
          <SeasonalDateTimeField label="Start" value={startsAt} onChange={setStartsAt} />
          <SeasonalDateTimeField label="End" value={endsAt} onChange={setEndsAt} sameDate={/^\d{4}-\d{2}-\d{2}/.test(startsAt) ? startsAt.slice(0, 10) : ''} onSameDate={() => setEndsAt(`${startsAt.slice(0, 10)}T${endsAt.slice(11) || ':'}`)} />
          <p className="text-xs leading-5 text-[var(--text-secondary)] sm:col-span-2"><CalendarDays size={14} className="mr-1 inline" aria-hidden="true" />Times use this browser’s local timezone and a 24-hour clock. After the end time, the guest website returns to its normal saved colors.</p>
          {(scheduleIncomplete || scheduleError) && <p role="status" className={`text-xs sm:col-span-2 ${scheduleError ? 'font-semibold text-[var(--danger)]' : 'text-[var(--text-secondary)]'}`}>{scheduleError || 'Choose a date and time for both Start and End to enable Save.'}</p>}
        </div>}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 border-t border-[var(--bg-border)] pt-5">
        <button type="submit" disabled={pending || scheduleIncomplete || Boolean(scheduleError)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] disabled:cursor-not-allowed disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? 'Saving…' : 'Save template'}</button>
        <button type="button" disabled={pending} onClick={() => { setSelected(''); setScheduled(false); setStartsAt(''); setEndsAt('') }} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--bg-border)] px-4 py-3 text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"><RotateCcw size={16} aria-hidden="true" />Reset to normal</button>
        {expired && <p className="w-full text-xs text-[var(--text-secondary)]">The saved schedule has ended. Guests now see the normal website design.</p>}
        <p className="w-full text-xs text-[var(--text-secondary)]">Previewing and resetting the selection here do not affect guests until you click Save template.</p>
      </div>
    </form>
    <section aria-labelledby="seasonal-preview-title" className="min-w-0 border-t border-[var(--bg-border)] pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 id="seasonal-preview-title" className="text-base font-semibold">Live website preview</h3><p className="mt-1 text-xs text-[var(--text-secondary)]">The actual guest website design, without publishing your selection.</p></div><div className="flex gap-2"><button type="button" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'} aria-label="Desktop preview" className="rounded-lg border border-[var(--bg-border)] p-2 aria-pressed:bg-[var(--primary-glow)] aria-pressed:text-[var(--primary)]"><Monitor size={18} /></button><button type="button" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'} aria-label="Mobile preview" className="rounded-lg border border-[var(--bg-border)] p-2 aria-pressed:bg-[var(--primary-glow)] aria-pressed:text-[var(--primary)]"><Smartphone size={18} /></button></div></div>
      {previewUrl ? <div className="overflow-x-auto rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] p-2 sm:p-4">{!fullPreviewOpen && <iframe key={previewUrl} title="Live seasonal guest website preview" src={previewUrl} className="mx-auto block h-[620px] w-full rounded-lg border border-[var(--bg-border)] bg-white" style={{ maxWidth: device === 'mobile' ? 390 : 1024 }} referrerPolicy="no-referrer" loading="lazy" />}<button type="button" onClick={() => setFullPreviewOpen(true)} aria-haspopup="dialog" aria-controls="seasonal-full-preview" className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-glow)]"><Maximize2 size={15} aria-hidden="true" />Expand preview</button></div> : <p role="status" className="rounded-xl border border-[var(--bg-border)] p-4 text-sm text-[var(--text-secondary)]">Set NEXT_PUBLIC_OWNER_SITE_URL in the admin dashboard to enable the live preview.</p>}
    </section>
    <dialog ref={previewDialog} id="seasonal-full-preview" onClose={() => setFullPreviewOpen(false)} aria-labelledby="seasonal-full-preview-title" className="fixed inset-0 m-0 h-[calc(100*var(--dvh))] max-h-[calc(100*var(--dvh))] w-dvw max-w-none border-0 bg-[var(--bg-base)] p-0 text-[var(--text-primary)] backdrop:bg-black/70">
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-[var(--bg-border)] bg-[var(--bg-card)] px-4 py-2 sm:px-6"><div><h3 id="seasonal-full-preview-title" className="text-sm font-semibold">Full-screen seasonal preview</h3><p className="text-xs text-[var(--text-secondary)]">Preview only · Changes are not published</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'} aria-label="Desktop preview" className="rounded-lg border border-[var(--bg-border)] p-2 aria-pressed:bg-[var(--primary-glow)] aria-pressed:text-[var(--primary)]"><Monitor size={18} /></button><button type="button" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'} aria-label="Mobile preview" className="rounded-lg border border-[var(--bg-border)] p-2 aria-pressed:bg-[var(--primary-glow)] aria-pressed:text-[var(--primary)]"><Smartphone size={18} /></button><button type="button" onClick={() => previewDialog.current?.close()} aria-label="Close full-screen preview" className="rounded-lg border border-[var(--bg-border)] p-2 hover:bg-[var(--bg-elevated)]"><X size={18} /></button></div></div>
        <div className="min-h-0 flex-1 overflow-auto bg-[var(--bg-elevated)] p-2 sm:p-4">{fullPreviewOpen && previewUrl && <iframe key={previewUrl} title="Full-screen seasonal guest website preview" src={previewUrl} className="mx-auto block h-full min-h-[500px] w-full border border-[var(--bg-border)] bg-white" style={{ maxWidth: device === 'mobile' ? 390 : undefined }} referrerPolicy="no-referrer" />}</div>
      </div>
    </dialog>
  </div>
}
