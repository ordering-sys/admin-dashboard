import 'server-only'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { isMissingTable } from '@/lib/rate-limit-settings'
import { NOTICE_TONES, type ManagedNotice, type NoticeTone, type ShopNotice } from '@/lib/platform-notices'

type Row = {
  id: string; title_en: string; title_km: string; body_en: string | null; body_km: string | null
  tone: string; audience: string; starts_at: string; ends_at: string | null; updated_at: string
  platform_notice_restaurants?: { restaurant_id: string }[] | null
}

const COLUMNS = 'id, title_en, title_km, body_en, body_km, tone, audience, starts_at, ends_at, updated_at, platform_notice_restaurants(restaurant_id)'
const TONE_ORDER: Record<NoticeTone, number> = { urgent: 0, warning: 1, info: 2 }

function toNotice(row: Row): ManagedNotice {
  const tone = (NOTICE_TONES as readonly string[]).includes(row.tone) ? row.tone as NoticeTone : 'info'
  const bodyEn = String(row.body_en ?? '').trim()
  const bodyKm = String(row.body_km ?? '').trim()
  return {
    id: String(row.id), tone,
    title: { en: String(row.title_en ?? ''), km: String(row.title_km ?? '') },
    body: bodyEn && bodyKm ? { en: bodyEn, km: bodyKm } : null,
    version: String(row.updated_at),
    audience: row.audience === 'chosen' ? 'chosen' : 'all',
    shopIds: (row.platform_notice_restaurants ?? []).map(link => String(link.restaurant_id)),
    startsAt: String(row.starts_at), endsAt: row.ends_at ? String(row.ends_at) : null, updatedAt: String(row.updated_at),
  }
}

/**
 * Notices showing now for one shop, most urgent first (at most 3). Any error just means
 * "no notices": a banner must never stop the dashboard from loading.
 */
export const getShopNotices = cache(async (restaurantId: string): Promise<ShopNotice[]> => {
  const now = new Date().toISOString()
  const { data, error } = await createAdminClient().from('platform_notices').select(COLUMNS)
    .lte('starts_at', now).or(`ends_at.is.null,ends_at.gt.${now}`)
    .order('starts_at', { ascending: false }).limit(50)
  if (error) {
    if (!isMissingTable(error)) console.error('Notices not loaded:', error.message)
    return []
  }
  return ((data ?? []) as Row[]).map(toNotice)
    .filter(notice => notice.audience === 'all' || notice.shopIds.includes(restaurantId))
    .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])
    .slice(0, 3)
    .map(({ id, tone, title, body, version }) => ({ id, tone, title, body, version }))
})

export type NoticeLoad = { status: 'ready' | 'missing' | 'unavailable'; notices: ManagedNotice[] }

/** Every notice for the super admin page, newest first. */
export async function loadAllNotices(): Promise<NoticeLoad> {
  const { data, error } = await createAdminClient().from('platform_notices').select(COLUMNS)
    .order('starts_at', { ascending: false }).limit(300)
  if (error) return { status: isMissingTable(error) ? 'missing' : 'unavailable', notices: [] }
  return { status: 'ready', notices: ((data ?? []) as Row[]).map(toNotice) }
}
