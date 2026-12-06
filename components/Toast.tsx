'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'

type Kind = 'success' | 'error' | 'info'
type Toast = { id: number; message: string; kind: Kind; leaving?: boolean }
let nextId = 0

/** Shows a short message in the corner. Success and info close by themselves; errors stay until closed. */
export function notify(kind: Kind, message: string) {
  window.dispatchEvent(new CustomEvent('admin-toast', { detail: { id: ++nextId, kind, message } }))
}

const SUCCESS_MS = 5000
const INFO_MS = 6000

function ToastItem({ toast, remove }: { toast: Toast; remove: (id: number) => void }) {
  const { t } = useI18n()
  const [paused, setPaused] = useState(false)
  const duration = toast.kind === 'success' ? SUCCESS_MS : toast.kind === 'info' ? INFO_MS : 0
  const left = useRef(duration)

  // Counts down only while the pointer or keyboard focus is away, so a message being read stays.
  useEffect(() => {
    if (!duration || toast.leaving || paused) return
    const started = Date.now()
    const timer = window.setTimeout(() => remove(toast.id), left.current)
    return () => { window.clearTimeout(timer); left.current -= Date.now() - started }
  }, [duration, paused, toast, remove])

  const title = toast.kind === 'success' ? t('Done', 'រួចរាល់') : toast.kind === 'error' ? t('Something needs attention', 'មានអ្វីត្រូវពិនិត្យ') : t('For your information', 'សម្រាប់ជាព័ត៌មាន')
  const Icon = toast.kind === 'success' ? CheckCircle2 : toast.kind === 'error' ? AlertCircle : Info
  return <div role={toast.kind === 'error' ? 'alert' : 'status'} data-kind={toast.kind} className={`admin-toast ${toast.leaving ? 'is-leaving' : ''}`}
    onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
    <span className="admin-toast-icon" aria-hidden="true"><Icon size={19} /></span>
    <div className="min-w-0 flex-1">
      <p className="admin-toast-title">{title}</p>
      <p className="admin-toast-message">{toast.message}</p>
    </div>
    <button type="button" onClick={() => remove(toast.id)} aria-label={t('Close message', 'បិទសារ')} className="admin-toast-close"><X size={16} /></button>
    {duration > 0 && !toast.leaving && <span className="admin-toast-timer" aria-hidden="true" style={{ animationDuration: `${duration}ms`, animationPlayState: paused ? 'paused' : 'running' }} />}
  </div>
}

/**
 * Where messages appear: top right, newest at the bottom, at most four. It is a popover, so it sits
 * above open dialogs too (a message from inside a dialog used to appear behind it).
 */
export function ToastViewport() {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const remove = useCallback((id: number) => {
    setToasts(current => current.map(item => item.id === id ? { ...item, leaving: true } : item))
    window.setTimeout(() => setToasts(current => current.filter(item => item.id !== id)), 200)
  }, [])
  useEffect(() => {
    const receive = (event: Event) => {
      setToasts(current => [...current.slice(-3), (event as CustomEvent<Toast>).detail])
      // Re-open so it moves above any dialog opened since the last message.
      const el = ref.current
      if (el?.matches(':popover-open')) el.hidePopover()
      el?.showPopover?.()
    }
    window.addEventListener('admin-toast', receive)
    return () => window.removeEventListener('admin-toast', receive)
  }, [])
  useEffect(() => {
    const el = ref.current
    if (!toasts.length && el?.matches(':popover-open')) el.hidePopover()
  }, [toasts])
  return <div ref={ref} popover="manual" className="admin-toast-viewport" aria-label={t('Messages', 'សារ')}>
    {toasts.map(toast => <ToastItem key={toast.id} toast={toast} remove={remove} />)}
  </div>
}
