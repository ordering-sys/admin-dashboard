'use client'

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, Coins, Flower2, Gift, Maximize2, Monitor, PartyPopper, RotateCcw, Sailboat, Save, Smartphone, Star, Sun, TreePine, Waves, X } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateSeasonalTemplate } from './actions'
import { SeasonalDateTimeField } from './seasonal-date-time-field'

type Setting = { public_template_key: string | null; public_template_starts_at: string | null; public_template_ends_at: string | null }
const templates = [
  { key: 'christmas', label: 'Christmas', detail: 'Falling ornaments and festive cards', accent: '#d7474e', secondary: '#316c59' },
  { key: 'khmer_new_year', label: 'Khmer New Year', detail: 'Flowers and warm gold', accent: '#e8ad37', secondary: '#4e9b79' },
  { key: 'chinese_new_year', label: 'Chinese New Year', detail: 'Lanterns and lucky gold', accent: '#d83c37', secondary: '#a9822e' },
  { key: 'new_year', label: 'New Year', detail: 'Stars and celebration', accent: '#7d73d8', secondary: '#427ca8' },
  { key: 'water_festival', label: 'Khmer Water Festival', detail: 'Boats and river waves', accent: '#319ec4', secondary: '#386baa' },
] as const

function LanternArtwork() {
  return <svg viewBox="0 0 64 80" fill="none" className="size-7" aria-hidden="true"><path d="M23 9h18M32 3v6M20 15C9 24 9 52 20 61h24c11-9 11-37 0-46H20Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /><path d="M20 15h24M20 61h24M32 15v46M15 38h34M25 66h14M32 66v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M20 15C9 24 9 52 20 61h24c11-9 11-37 0-46H20Z" fill="currentColor" fillOpacity=".12" /></svg>
}

function FestivalArtwork({ kind, accent, secondary }: { kind: (typeof templates)[number]['key']; accent: string; secondary: string }) {
  let tileIcon: ReactNode
  let watermarkIcon: ReactNode
  if (kind === 'christmas') {
    tileIcon = <Gift className="size-6" strokeWidth={1.8} />
    watermarkIcon = <TreePine className="size-28" strokeWidth={1.5} />
  } else if (kind === 'khmer_new_year') {
    tileIcon = <Flower2 className="size-6" strokeWidth={1.8} />
    watermarkIcon = <Sun className="size-28" strokeWidth={1.5} />
  } else if (kind === 'chinese_new_year') {
    tileIcon = <LanternArtwork />
    watermarkIcon = <Coins className="size-28" strokeWidth={1.5} />
  } else if (kind === 'new_year') {
    tileIcon = <PartyPopper className="size-6" strokeWidth={1.8} />
    watermarkIcon = <Star className="size-28" strokeWidth={1.5} />
  } else {
    tileIcon = <Sailboat className="size-6" strokeWidth={1.8} />
    watermarkIcon = <Waves className="size-28" strokeWidth={1.5} />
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
          {templates.map((template, index) => <button key={template.key} type="button" aria-pressed={selected === template.key} onClick={() => setSelected(template.key)} className={`group relative min-h-40 cursor-pointer overflow-hidden rounded-2xl border p-5 text-left shadow-sm transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] motion-reduce:transition-none motion-reduce:hover:transform-none ${index < 3 ? 'xl:col-span-2' : 'xl:col-span-3'} ${index === 4 ? 'sm:col-span-2 xl:col-span-3' : ''} ${selected === template.key ? 'ring-2 ring-[var(--primary-glow)]' : ''}`} style={{ borderColor: selected === template.key ? 'var(--primary)' : `${template.accent}55`, background: `linear-gradient(125deg, var(--bg-card) 58%, ${template.secondary}12)` }}>
            <FestivalArtwork kind={template.key} accent={template.accent} secondary={template.secondary} />
            <span className="absolute right-5 top-5 text-[10px] font-bold uppercase tracking-[.12em] text-[var(--text-secondary)]">{selected === template.key ? 'Selected' : 'Theme'}</span>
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
    <dialog ref={previewDialog} id="seasonal-full-preview" onClose={() => setFullPreviewOpen(false)} aria-labelledby="seasonal-full-preview-title" className="fixed inset-0 m-0 h-dvh max-h-dvh w-dvw max-w-none border-0 bg-[var(--bg-base)] p-0 text-[var(--text-primary)] backdrop:bg-black/70">
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-[var(--bg-border)] bg-[var(--bg-card)] px-4 py-2 sm:px-6"><div><h3 id="seasonal-full-preview-title" className="text-sm font-semibold">Full-screen seasonal preview</h3><p className="text-xs text-[var(--text-secondary)]">Preview only · Changes are not published</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'} aria-label="Desktop preview" className="rounded-lg border border-[var(--bg-border)] p-2 aria-pressed:bg-[var(--primary-glow)] aria-pressed:text-[var(--primary)]"><Monitor size={18} /></button><button type="button" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'} aria-label="Mobile preview" className="rounded-lg border border-[var(--bg-border)] p-2 aria-pressed:bg-[var(--primary-glow)] aria-pressed:text-[var(--primary)]"><Smartphone size={18} /></button><button type="button" onClick={() => previewDialog.current?.close()} aria-label="Close full-screen preview" className="rounded-lg border border-[var(--bg-border)] p-2 hover:bg-[var(--bg-elevated)]"><X size={18} /></button></div></div>
        <div className="min-h-0 flex-1 overflow-auto bg-[var(--bg-elevated)] p-2 sm:p-4">{fullPreviewOpen && previewUrl && <iframe key={previewUrl} title="Full-screen seasonal guest website preview" src={previewUrl} className="mx-auto block h-full min-h-[500px] w-full border border-[var(--bg-border)] bg-white" style={{ maxWidth: device === 'mobile' ? 390 : undefined }} referrerPolicy="no-referrer" />}</div>
      </div>
    </dialog>
  </div>
}
