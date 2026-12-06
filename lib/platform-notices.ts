/*
 * Notices from the super admin to shop owners and staff. Client-safe.
 * The limits match the checks in database/PLATFORM-NOTICES-SETUP.sql.
 */
import type { Bilingual } from '@/lib/i18n'

export const NOTICE_TONES = ['info', 'warning', 'urgent'] as const
export type NoticeTone = (typeof NOTICE_TONES)[number]
export const NOTICE_LIMITS = { title: 100, body: 600 } as const

/** What a shop sees in its banner. */
export type ShopNotice = {
  id: string
  tone: NoticeTone
  title: Bilingual
  body: Bilingual | null
  /** Changes when the notice is edited, so an owner who hid it sees the new version. */
  version: string
}

/** A notice as the super admin manages it. Times are ISO strings. */
export type ManagedNotice = ShopNotice & {
  audience: 'all' | 'chosen'
  shopIds: string[]
  startsAt: string
  endsAt: string | null
  updatedAt: string
}

export type NoticeState = 'live' | 'scheduled' | 'ended'

export function noticeState(notice: { startsAt: string; endsAt: string | null }, now: number): NoticeState {
  if (Date.parse(notice.startsAt) > now) return 'scheduled'
  if (notice.endsAt && Date.parse(notice.endsAt) <= now) return 'ended'
  return 'live'
}

export const TONE_LABELS: Record<NoticeTone, Bilingual> = {
  info: { en: 'Info', km: 'ព័ត៌មាន' },
  warning: { en: 'Warning', km: 'ការព្រមាន' },
  urgent: { en: 'Urgent', km: 'បន្ទាន់' },
}

/** Cambodia has no daylight saving: always UTC+7. */
const CAMBODIA_OFFSET = '+07:00'

/** "2026-12-05T23:00" typed in Cambodia time -> ISO instant, or null when empty/invalid. */
export function cambodiaInputToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null
  const time = Date.parse(`${value}:00${CAMBODIA_OFFSET}`)
  if (Number.isNaN(time)) return null
  const iso = new Date(time).toISOString()
  // Refuse dates that roll over (30 Feb would become 2 Mar).
  return isoToCambodiaInput(iso) === value ? iso : null
}

/** ISO instant -> "2026-12-05T23:00" in Cambodia time, for a datetime-local input. */
export function isoToCambodiaInput(value: string | null): string {
  if (!value) return ''
  const time = Date.parse(value)
  if (Number.isNaN(time)) return ''
  return new Date(time + 7 * 3600_000).toISOString().slice(0, 16)
}
