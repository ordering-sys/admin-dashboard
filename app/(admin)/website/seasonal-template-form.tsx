'use client'

import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react'
import { Construction, Lock, Maximize2, Monitor, RotateCcw, Save, Smartphone, Wrench, X } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateSeasonalTemplate } from './actions'
import { SeasonalSchedulePicker, cambodiaNow, cambodiaToIso, isoToCambodia } from './seasonal-date-time-field'
import { useI18n } from '@/components/LanguageProvider'
import { SEASONAL_TEMPLATES } from '@/lib/seasonal-templates'
import { SHOP_STATUS_BADGE, type FeatureStatus } from '@/lib/feature-status-shared'

type Setting = { public_template_key: string | null; public_template_starts_at: string | null; public_template_ends_at: string | null }
const templates = SEASONAL_TEMPLATES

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

/* Pchum Ben artwork ("Lotus & Candlelight") — matching owner-website/components/site/pchum-ben (no icon library). */
function PchumBenTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M24 38C18 32 18 18 24 10C30 18 30 32 24 38Z" fill="currentColor" fillOpacity=".3" />
    <path d="M24 38C16 36 10 28 10 20C17 22 22 28 24 38ZM24 38C32 36 38 28 38 20C31 22 26 28 24 38Z" />
    <path d="M8 42H40" strokeOpacity=".7" />
  </svg>
}

function PchumBenPagodaArtwork() {
  return <svg viewBox="0 0 112 112" fill="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <circle cx="56" cy="70" r="30" fillOpacity=".3" />
    <path d="M8 104V98H104V104ZM14 98V93H98V98ZM26 93V74H86V93ZM18 76Q36 72 44 60H68Q76 72 94 76ZM32 62Q44 58 49 48H63Q68 58 80 62ZM44 50Q51 46 53 38H59Q61 46 68 50ZM54.5 39L56 22L57.5 39Z" />
  </svg>
}

/* Angkor Wat artwork ("Golden Stone") — matching owner-website/components/site/angkor-wat (no icon library). */
function AngkorWatTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M17 34C16 24 19 14 24 6C29 14 32 24 31 34Z" fill="currentColor" fillOpacity=".3" />
    <path d="M17 28H31M18 22H30M20 16H28" strokeOpacity=".7" />
    <path d="M12 42V34H36V42M8 42H40" />
  </svg>
}

function AngkorWatTempleArtwork() {
  return <svg viewBox="0 0 112 112" fill="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <circle cx="56" cy="60" r="30" fillOpacity=".3" />
    <path d="M4 104V98H108V104ZM8 98V88H104V98ZM30 88V74H82V88Z" />
    <path d="M48 74C47 56 50 40 56 26C62 40 65 56 64 74ZM30 76C29 64 31 54 35 46C39 54 41 64 40 76ZM72 76C71 64 73 54 77 46C81 54 83 64 82 76Z" />
    <path d="M39 74C38 64 40 56 44 50C48 56 49 64 49 74ZM63 74C63 64 64 56 68 50C72 56 74 64 73 74Z" fillOpacity=".6" />
  </svg>
}

/* Glass 3D artwork ("Crystal Light") — a glass cube and an orb with a ring, matching owner-website/components/site/glass-3d (no icon library). */
function Glass3dTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M24 6L39 14.5V31.5L24 40L9 31.5V14.5Z" fill="currentColor" fillOpacity=".2" />
    <path d="M24 6L39 14.5L24 23L9 14.5Z" fill="currentColor" fillOpacity=".55" />
    <path d="M9 14.5L24 23L39 14.5M24 23V40" />
    <path d="M24 23L9 31.5M24 23L39 31.5" strokeWidth="1" strokeDasharray="2 2.5" strokeOpacity=".6" />
    <path d="M14 17L21 21" strokeLinecap="round" strokeOpacity=".9" />
  </svg>
}

function Glass3dOrbArtwork() {
  return <svg viewBox="0 0 112 112" fill="none" stroke="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <circle cx="62" cy="50" r="30" fill="currentColor" fillOpacity=".35" stroke="none" />
    <path d="M42 42A22 22 0 0 1 60 26" strokeWidth="4" strokeLinecap="round" />
    <ellipse cx="56" cy="64" rx="48" ry="16" strokeWidth="5" transform="rotate(-12 56 64)" />
    <path d="M86 90L96 84V96L86 102L76 96V84Z" fill="currentColor" fillOpacity=".5" stroke="none" />
  </svg>
}

/* Wonderful Cartoon artwork ("Storybook World") — a spotted mushroom and a cottage on a hill under a cloud, matching owner-website/components/site/wonder-cartoon (no icon library). */
function WonderCartoonTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M6 24C6 9 42 9 42 24Q24 28 6 24Z" fill="currentColor" fillOpacity=".35" />
    <path d="M19 26Q18 36 19 42H29Q30 36 29 26" />
    <circle cx="16" cy="17" r="2.4" fill="currentColor" stroke="none" />
    <circle cx="27" cy="14" r="2" fill="currentColor" stroke="none" />
    <circle cx="34" cy="19" r="1.8" fill="currentColor" stroke="none" />
  </svg>
}

function WonderCartoonValleyArtwork() {
  return <svg viewBox="0 0 112 112" fill="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <path d="M30 34C22 34 21 24 29 23C29 14 41 12 45 19C50 12 62 15 61 24C68 24 69 34 61 34Z" fillOpacity=".45" />
    <path d="M0 112V82C26 70 52 72 76 80S104 88 112 84V112Z" fillOpacity=".3" />
    <path d="M36 92V66H64V92ZM30 68L50 50L70 68Z" />
    <circle cx="86" cy="62" r="12" fillOpacity=".7" />
    <path d="M85 74V90" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
}

/* Valentine artwork ("Love Letters") — a heart, and two hearts with a rose bud, matching owner-website/components/site/valentine (no icon library). */
function ValentineTileArtwork() {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-7" aria-hidden="true" focusable="false">
    <path d="M24 40C12 31 6 24 6 17C6 11 11 7 16 7C20 7 22.5 9.5 24 12C25.5 9.5 28 7 32 7C37 7 42 11 42 17C42 24 36 31 24 40Z" fill="currentColor" fillOpacity=".3" />
    <path d="M13 17C13 14 15 12 17.5 12" strokeOpacity=".8" />
  </svg>
}

function ValentineHeartsArtwork() {
  return <svg viewBox="0 0 112 112" fill="currentColor" className="size-28" aria-hidden="true" focusable="false">
    <path d="M44 96C20 78 8 64 8 50C8 38 17 30 28 30C35 30 40 34 44 40C48 34 53 30 60 30C71 30 80 38 80 50C80 64 68 78 44 96Z" fillOpacity=".45" />
    <path d="M84 52C74 45 69 39 69 33C69 28 73 24 78 24C81 24 83 26 84 28C85 26 87 24 90 24C95 24 99 28 99 33C99 39 94 45 84 52Z" />
    <path d="M96 12C90 12 87 17 89 21C91 25 96 24 98 20C100 16 99 12 96 12Z M94 21C92 30 92 40 88 50" fillOpacity=".7" />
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
  } else if (kind === 'pchum_ben') {
    tileIcon = <PchumBenTileArtwork />
    watermarkIcon = <PchumBenPagodaArtwork />
  } else if (kind === 'angkor_wat') {
    tileIcon = <AngkorWatTileArtwork />
    watermarkIcon = <AngkorWatTempleArtwork />
  } else if (kind === 'glass_3d') {
    tileIcon = <Glass3dTileArtwork />
    watermarkIcon = <Glass3dOrbArtwork />
  } else if (kind === 'valentine') {
    tileIcon = <ValentineTileArtwork />
    watermarkIcon = <ValentineHeartsArtwork />
  } else if (kind === 'wonder_cartoon') {
    tileIcon = <WonderCartoonTileArtwork />
    watermarkIcon = <WonderCartoonValleyArtwork />
  } else {
    tileIcon = <WaterFestivalTileArtwork />
    watermarkIcon = <WaterFestivalMoonArtwork />
  }
  return <>
    <span aria-hidden="true" className="relative z-10 grid size-12 place-items-center rounded-xl text-white shadow-md" style={{ background: `linear-gradient(145deg, ${secondary}, ${accent})` }}>{tileIcon}</span>
    <span aria-hidden="true" className="pointer-events-none absolute -bottom-8 -right-4 scale-90 opacity-[0.12] transition-transform duration-150 group-hover:-translate-y-1 motion-reduce:transition-none" style={{ color: kind === 'chinese_new_year' ? secondary : accent }}>{watermarkIcon}</span>
  </>
}

export function SeasonalTemplateForm({ setting, previewBase, allowedTemplates, planName, templateStatus }: { setting: Setting; previewBase: string | null; allowedTemplates: readonly string[]; planName: string | null; templateStatus: Record<string, FeatureStatus> }) {
  // Templates outside the shop's plan stay visible but locked (the server rejects them too).
  // A theme is usable only if the platform has it available (Themes & features) AND the plan includes it.
  // Hidden themes are not shown; maintenance / coming soon / not in plan are shown locked. The server checks both.
  const statusOf = (key: string): FeatureStatus => templateStatus[key] ?? 'available'
  const shown = templates.filter(template => statusOf(template.key) !== 'hidden')
  const planAllowed = new Set(allowedTemplates)
  const allowed = new Set<string>(shown.filter(template => planAllowed.has(template.key) && statusOf(template.key) === 'available').map(template => template.key))
  const { t } = useI18n()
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
      setStartsAt(isoToCambodia(setting.public_template_starts_at))
      setEndsAt(isoToCambodia(setting.public_template_ends_at))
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
  const startIso = cambodiaToIso(startsAt)
  const endIso = cambodiaToIso(endsAt)
  /** Switching to a schedule with nothing chosen yet pre-fills "now → 7 days" (Cambodia time), ready to adjust. */
  const chooseSchedule = () => {
    setScheduled(true)
    if (startsAt || endsAt) return
    const now = cambodiaNow()
    const lastDay = new Date(Date.parse(`${now.slice(0, 10)}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10)
    setStartsAt(now)
    setEndsAt(`${lastDay}T23:59`)
  }
  const scheduleIncomplete = Boolean(selected && scheduled && (!startIso || !endIso))
  const scheduleError = !selected || !scheduled || scheduleIncomplete ? '' : Date.parse(startIso) >= Date.parse(endIso) ? t('End must be later than start.', 'ពេលបញ្ចប់ត្រូវតែក្រោយពេលចាប់ផ្តើម។') : currentTime && Date.parse(endIso) <= currentTime ? t('End must be in the future.', 'ពេលបញ្ចប់ត្រូវតែនៅពេលអនាគត។') : ''

  return <div className="grid gap-7">
    <form action={action} className="grid gap-6">
      <input type="hidden" name="template_key" value={selected} />
      <input type="hidden" name="template_mode" value={scheduled ? 'scheduled' : 'manual'} />
      <input type="hidden" name="starts_at" value={scheduled ? startIso : ''} />
      <input type="hidden" name="ends_at" value={scheduled ? endIso : ''} />
      <div>
        <p className="mb-3 text-sm font-semibold">{t('Choose a design', 'ជ្រើសរើសរចនា')}</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6" role="group" aria-label={t('Themes', 'រចនាប័ទ្ម')}>
          {shown.map((template, index) => <button key={template.key} type="button" aria-pressed={selected === template.key} disabled={!allowed.has(template.key)} aria-describedby={allowed.has(template.key) ? undefined : 'seasonal-locked-note'} onClick={() => { if (allowed.has(template.key)) setSelected(template.key) }} className={`group relative min-h-40 cursor-pointer overflow-hidden rounded-2xl border p-5 text-left shadow-sm transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) motion-reduce:transition-none motion-reduce:hover:transform-none ${index < 3 ? 'xl:col-span-2' : 'xl:col-span-3'} ${index === 4 ? 'sm:col-span-2 xl:col-span-3' : ''} `} style={{ borderColor: selected === template.key ? template.accent : `${template.accent}55`, background: `linear-gradient(125deg, var(--bg-card) 58%, ${template.secondary}12)`, boxShadow: selected === template.key ? `0 0 0 2px ${template.accent}, 0 10px 24px -12px ${template.accent}88` : undefined }}>
            <FestivalArtwork kind={template.key} accent={template.accent} secondary={template.secondary} />
            {!allowed.has(template.key) && <span className="absolute inset-0 z-20 flex items-end justify-start bg-(--bg-base)/55 p-4 backdrop-blur-[1px]"><span className="inline-flex items-center gap-1.5 rounded-full bg-(--bg-card) px-3 py-1.5 text-xs font-semibold text-(--text-primary) shadow"><Lock size={13} aria-hidden="true" />{statusOf(template.key) === 'maintenance' ? <><Wrench size={13} aria-hidden="true" />{t(SHOP_STATUS_BADGE.maintenance)}</> : statusOf(template.key) === 'development' ? <><Construction size={13} aria-hidden="true" />{t(SHOP_STATUS_BADGE.development)}</> : t('Upgrade to unlock', 'ដំឡើងគម្រោងដើម្បីបើក')}</span></span>}
            <span className="absolute right-5 top-5 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-(--text-secondary)">{selected === template.key && <span aria-hidden="true" className="relative grid size-4 place-items-center rounded-full" style={{ background: template.accent }}><span className="mb-0.5 block h-2 w-1 rotate-45 border-b-2 border-r-2 border-white" /></span>}{selected === template.key ? t('Selected', 'បានជ្រើស') : t('Theme', 'រចនាប័ទ្ម')}</span>
            <span className="relative z-10 mt-4 block max-w-[82%] text-sm font-semibold text-(--text-primary)">{t(template.label)}</span><span className="relative z-10 mt-1 block max-w-[82%] text-xs leading-5 text-(--text-secondary)">{t(template.detail)}</span>
          </button>)}
        </div>
        <p className="mt-3 text-xs text-(--text-secondary)">{t('Design colors, icons, and animations are locked so each template stays consistent.', 'ពណ៌ រូបតំណាង និងចលនានៃរចនាត្រូវបានចាក់សោ ដើម្បីឱ្យគំរូនីមួយៗនៅដដែល។')}</p>
        {shown.some(template => !planAllowed.has(template.key) && statusOf(template.key) === 'available') && <p id="seasonal-locked-note" className="mt-2 flex items-center gap-1.5 text-xs text-(--text-secondary)"><Lock size={12} aria-hidden="true" />{planName ? t(`Locked designs are not included in your plan (${planName}). Contact us to upgrade.`, `រចនាដែលជាប់សោមិនរួមបញ្ចូលក្នុងគម្រោងរបស់អ្នក (${planName}) ទេ។ សូមទាក់ទងយើងដើម្បីដំឡើងគម្រោង។`) : t('Locked designs are not included in your plan. Contact us to upgrade.', 'រចនាដែលជាប់សោមិនរួមបញ្ចូលក្នុងគម្រោងរបស់អ្នកទេ។ សូមទាក់ទងយើងដើម្បីដំឡើងគម្រោង។')}</p>}        {setting.public_template_key && !allowed.has(setting.public_template_key) && <p role="status" className="mt-2 text-xs font-semibold text-(--danger)">{t('Your saved design is no longer in your plan, so guests see the normal website. Choose an unlocked design or reset.', 'រចនាដែលបានរក្សាទុករបស់អ្នកលែងមានក្នុងគម្រោងហើយ ដូច្នេះភ្ញៀវឃើញគេហទំព័រធម្មតា។ សូមជ្រើសរចនាដែលបានបើក ឬកំណត់ឡើងវិញ។')}</p>}
      </div>
      <fieldset className="min-w-0 border-t border-(--bg-border) pt-5" disabled={!selected}>
        <legend className="text-sm font-semibold">{t('When should it appear?', 'តើគួរបង្ហាញនៅពេលណា?')}</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={`flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm focus-within:ring-2 focus-within:ring-(--primary-glow) ${!scheduled ? 'border-(--primary) bg-(--primary-glow)' : 'border-(--bg-border) bg-(--bg-card)'}`}><input type="radio" name="display_window" checked={!scheduled} onChange={() => setScheduled(false)} className="mt-1 accent-(--primary)" /><span><span className="block font-semibold text-(--text-primary)">{t('Show now', 'បង្ហាញឥឡូវ')}</span><span className="mt-1 block text-xs leading-5 text-(--text-secondary)">{t('Stays on until you change or reset it.', 'នៅបង្ហាញរហូតដល់អ្នកប្តូរ ឬកំណត់ឡើងវិញ។')}</span></span></label>
          <label className={`flex min-h-20 cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm focus-within:ring-2 focus-within:ring-(--primary-glow) ${scheduled ? 'border-(--primary) bg-(--primary-glow)' : 'border-(--bg-border) bg-(--bg-card)'}`}><input type="radio" name="display_window" checked={scheduled} onChange={chooseSchedule} className="mt-1 accent-(--primary)" /><span><span className="block font-semibold text-(--text-primary)">{t('Set a schedule', 'កំណត់កាលវិភាគ')}</span><span className="mt-1 block text-xs leading-5 text-(--text-secondary)">{t('Starts and ends at the times you choose.', 'ចាប់ផ្តើម និងបញ្ចប់តាមពេលដែលអ្នកជ្រើសរើស។')}</span></span></label>
        </div>
        {scheduled && <div className="mt-3 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border border-(--bg-border) bg-(--bg-elevated) p-3 sm:p-4">
          <SeasonalSchedulePicker start={startsAt} end={endsAt} onChange={(nextStart, nextEnd) => { setStartsAt(nextStart); setEndsAt(nextEnd) }} />
          {(scheduleIncomplete || scheduleError) && <p role="status" className={`text-xs${scheduleError ? 'font-semibold text-(--danger)' : 'text-(--text-secondary)'}`}>{scheduleError || t('Choose a date and time for both Start and End to enable Save.', 'សូមជ្រើសរើសកាលបរិច្ឆេទ និងម៉ោងសម្រាប់ទាំងចាប់ផ្តើម និងបញ្ចប់ ដើម្បីអាចរក្សាទុក។')}</p>}
        </div>}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 border-t border-(--bg-border) pt-5">
        <button type="submit" disabled={pending || scheduleIncomplete || Boolean(scheduleError)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) disabled:cursor-not-allowed disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? t('Saving…', 'កំពុងរក្សាទុក…') : t('Save template', 'រក្សាទុកគំរូ')}</button>
        <button type="button" disabled={pending} onClick={() => { setSelected(''); setScheduled(false); setStartsAt(''); setEndsAt('') }} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--bg-border) px-4 py-3 text-sm font-semibold text-(--text-secondary) hover:bg-(--bg-elevated)"><RotateCcw size={16} aria-hidden="true" />{t('Reset to normal', 'កំណត់ទៅធម្មតាវិញ')}</button>
        {expired && <p className="w-full text-xs text-(--text-secondary)">{t('The saved schedule has ended. Guests now see the normal website design.', 'កាលវិភាគដែលបានរក្សាទុកបានបញ្ចប់។ ភ្ញៀវឥឡូវឃើញរចនាគេហទំព័រធម្មតា។')}</p>}
        <p className="w-full text-xs text-(--text-secondary)">{t('Previewing and resetting the selection here do not affect guests until you click Save template.', 'ការមើលជាមុន និងការកំណត់ឡើងវិញនៅទីនេះ មិនប៉ះពាល់ភ្ញៀវទេ រហូតដល់អ្នកចុច រក្សាទុកគំរូ។')}</p>
      </div>
    </form>
    <section aria-labelledby="seasonal-preview-title" className="min-w-0 border-t border-(--bg-border) pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h3 id="seasonal-preview-title" className="text-base font-semibold">{t('Live website preview', 'មើលគេហទំព័រផ្ទាល់ជាមុន')}</h3><p className="mt-1 text-xs text-(--text-secondary)">{t('The actual guest website design, without publishing your selection.', 'រចនាគេហទំព័រភ្ញៀវពិតប្រាកដ ដោយមិនផ្សព្វផ្សាយជម្រើសរបស់អ្នក។')}</p></div><div className="flex gap-2"><button type="button" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'} aria-label={t('Desktop preview', 'មើលលើកុំព្យូទ័រ')} className="rounded-lg border border-(--bg-border) p-2 aria-pressed:bg-(--primary-glow) aria-pressed:text-(--primary)"><Monitor size={18} /></button><button type="button" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'} aria-label={t('Mobile preview', 'មើលលើទូរស័ព្ទ')} className="rounded-lg border border-(--bg-border) p-2 aria-pressed:bg-(--primary-glow) aria-pressed:text-(--primary)"><Smartphone size={18} /></button></div></div>
      {previewUrl ? <div className="overflow-x-auto rounded-xl border border-(--bg-border) bg-(--bg-elevated) p-2 sm:p-4">{!fullPreviewOpen && <iframe key={previewUrl} title={t('Live theme preview of the guest website', 'មើលរចនាប័ទ្មគេហទំព័រភ្ញៀវផ្ទាល់ជាមុន')} src={previewUrl} className="mx-auto block h-[620px] w-full rounded-lg border border-(--bg-border) bg-white" style={{ maxWidth: device === 'mobile' ? 390 : 1024 }} referrerPolicy="no-referrer" loading="lazy" />}<button type="button" onClick={() => setFullPreviewOpen(true)} aria-haspopup="dialog" aria-controls="seasonal-full-preview" className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-semibold text-(--primary) hover:bg-(--primary-glow)"><Maximize2 size={15} aria-hidden="true" />{t('Expand preview', 'ពង្រីកការមើលជាមុន')}</button></div> : <p role="status" className="rounded-xl border border-(--bg-border) p-4 text-sm text-(--text-secondary)">{t('Set NEXT_PUBLIC_OWNER_SITE_URL in the admin dashboard to enable the live preview.', 'សូមកំណត់ NEXT_PUBLIC_OWNER_SITE_URL ក្នុងផ្ទាំងអ្នកគ្រប់គ្រង ដើម្បីបើកការមើលផ្ទាល់ជាមុន។')}</p>}
    </section>
    <dialog ref={previewDialog} id="seasonal-full-preview" onClose={() => setFullPreviewOpen(false)} aria-labelledby="seasonal-full-preview-title" className="fixed inset-0 m-0 h-[calc(100*var(--dvh))] max-h-[calc(100*var(--dvh))] w-dvw max-w-none border-0 bg-(--bg-base) p-0 text-(--text-primary) backdrop:bg-black/70">
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-(--bg-border) bg-(--bg-card) px-4 py-2 sm:px-6"><div><h3 id="seasonal-full-preview-title" className="text-sm font-semibold">{t('Full-screen theme preview', 'មើលរចនាប័ទ្មពេញអេក្រង់ជាមុន')}</h3><p className="text-xs text-(--text-secondary)">{t('Preview only · Changes are not published', 'មើលជាមុនតែប៉ុណ្ណោះ · ការផ្លាស់ប្តូរមិនត្រូវបានផ្សព្វផ្សាយទេ')}</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'} aria-label={t('Desktop preview', 'មើលលើកុំព្យូទ័រ')} className="rounded-lg border border-(--bg-border) p-2 aria-pressed:bg-(--primary-glow) aria-pressed:text-(--primary)"><Monitor size={18} /></button><button type="button" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'} aria-label={t('Mobile preview', 'មើលលើទូរស័ព្ទ')} className="rounded-lg border border-(--bg-border) p-2 aria-pressed:bg-(--primary-glow) aria-pressed:text-(--primary)"><Smartphone size={18} /></button><button type="button" onClick={() => previewDialog.current?.close()} aria-label={t('Close full-screen preview', 'បិទការមើលពេញអេក្រង់')} className="rounded-lg border border-(--bg-border) p-2 hover:bg-(--bg-elevated)"><X size={18} /></button></div></div>
        <div className="min-h-0 flex-1 overflow-auto bg-(--bg-elevated) p-2 sm:p-4">{fullPreviewOpen && previewUrl && <iframe key={previewUrl} title={t('Full-screen theme preview of the guest website', 'មើលរចនាប័ទ្មគេហទំព័រភ្ញៀវពេញអេក្រង់ជាមុន')} src={previewUrl} className="mx-auto block h-full min-h-[500px] w-full border border-(--bg-border) bg-white" style={{ maxWidth: device === 'mobile' ? 390 : undefined }} referrerPolicy="no-referrer" />}</div>
      </div>
    </dialog>
  </div>
}
