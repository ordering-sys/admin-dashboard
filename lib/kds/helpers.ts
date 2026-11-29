import type { Order } from '@/lib/types'
import type { Lang } from '@/lib/i18n'

export type ActiveOrderStatus = 'pending' | 'preparing' | 'ready'

export const ACTIVE_ORDER_STATUSES: ActiveOrderStatus[] = [
  'pending',
  'preparing',
  'ready',
]

export const KDS_STATUS_LABELS = {
  pending: { km: 'ថ្មី', en: 'New' },
  preparing: { km: 'កំពុងរៀបចំ', en: 'Preparing' },
  ready: { km: 'រួចរាល់', en: 'Ready' },
} as const

export function nextOrderStatus(
  status: ActiveOrderStatus
): 'preparing' | 'ready' | 'completed' {
  if (status === 'pending') return 'preparing'
  if (status === 'preparing') return 'ready'
  return 'completed'
}

export function formatElapsed(since: string, lang: Lang = 'en'): string {
  const ms = Date.now() - new Date(since).getTime()
  const mins = Math.floor(ms / 60000)
  const km = lang === 'km'
  if (mins < 1) return km ? '<1 នាទី' : '<1 min'
  if (mins < 60) return km ? `${mins} នាទី` : `${mins} min`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  if (km) return rem > 0 ? `${hrs} ម៉ោង ${rem} នាទី` : `${hrs} ម៉ោង`
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`
}

export type { Order }
