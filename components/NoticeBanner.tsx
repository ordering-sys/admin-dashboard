'use client'

import { useSyncExternalStore } from 'react'
import { AlertTriangle, Info, Megaphone, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import type { NoticeTone, ShopNotice } from '@/lib/platform-notices'

const HIDDEN_KEY = 'admin-hidden-notices'
const CHANGE_EVENT = 'admin-hidden-notices'
const ICONS: Record<NoticeTone, typeof Info> = { info: Megaphone, warning: Info, urgent: AlertTriangle }
const TONES: Record<NoticeTone, string> = { info: 'info', warning: 'warning', urgent: 'danger' }

/** Notice ids (with their version) this browser has hidden. Edited notices show again. */
function readHidden(): string {
  try { return localStorage.getItem(HIDDEN_KEY) ?? '' } catch { return '' }
}

function useHidden() {
  const raw = useSyncExternalStore(
    callback => {
      const onStorage = (event: StorageEvent) => { if (event.key === HIDDEN_KEY) callback() }
      window.addEventListener(CHANGE_EVENT, callback)
      window.addEventListener('storage', onStorage)
      return () => { window.removeEventListener(CHANGE_EVENT, callback); window.removeEventListener('storage', onStorage) }
    },
    readHidden,
    // On the server nothing is hidden yet; hidden notices disappear right after the page loads.
    () => '',
  )
  const hidden = new Set(raw ? raw.split('|') : [])
  const hide = (key: string, keep: string[]) => {
    // Keep only keys for notices still showing, so the list can't grow forever.
    const next = [...hidden].filter(item => keep.includes(item)).concat(key)
    try { localStorage.setItem(HIDDEN_KEY, next.join('|')) } catch {}
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }
  return [hidden, hide] as const
}

/** Notices from the platform, under the top bar, for owners and staff. Urgent ones can't be hidden. */
export function NoticeBanner({ notices }: { notices: ShopNotice[] }) {
  const { t } = useI18n()
  const [hidden, hide] = useHidden()
  const keyOf = (notice: ShopNotice) => `${notice.id}@${notice.version}`
  const showing = notices.filter(notice => notice.tone === 'urgent' || !hidden.has(keyOf(notice)))
  if (!showing.length) return null
  return <>
    {showing.map(notice => {
      const Icon = ICONS[notice.tone]
      return <div key={notice.id} role={notice.tone === 'urgent' ? 'alert' : 'status'} className="admin-subscription-banner admin-notice" data-tone={TONES[notice.tone]}>
        <Icon size={17} aria-hidden />
        <div className="min-w-0 flex-1">
          <p>{t(notice.title)}</p>
          {notice.body && <p className="admin-notice-body">{t(notice.body)}</p>}
        </div>
        {notice.tone !== 'urgent' && <button type="button" className="admin-banner-close" onClick={() => hide(keyOf(notice), notices.map(keyOf))}
          aria-label={t(`Hide notice: ${notice.title.en}`, `លាក់សេចក្តីជូនដំណឹង៖ ${notice.title.km}`)}><X size={16} /></button>}
      </div>
    })}
  </>
}
