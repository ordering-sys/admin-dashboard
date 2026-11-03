'use client'

import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'

type Toast = { id: number; message: string; kind: 'success' | 'error'; leaving?: boolean }
let nextId = 0
export function notify(kind: Toast['kind'], message: string) {
  window.dispatchEvent(new CustomEvent('admin-toast', { detail: { id: ++nextId, kind, message } }))
}

function ToastItem({ toast, remove }: { toast: Toast; remove: (id: number) => void }) {
  useEffect(() => {
    if (toast.kind !== 'success' || toast.leaving) return
    const timer = window.setTimeout(() => remove(toast.id), 5000)
    return () => window.clearTimeout(timer)
  }, [toast, remove])
  return <div role={toast.kind === 'error' ? 'alert' : 'status'} className={`admin-toast ${toast.leaving ? 'is-leaving' : ''}`}>
    <span className={`admin-toast-icon ${toast.kind}`} aria-hidden="true">{toast.kind === 'success' ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}</span>
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{toast.kind === 'success' ? 'Success' : 'Something went wrong'}</p><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{toast.message}</p></div>
    <button type="button" onClick={() => remove(toast.id)} aria-label="Dismiss notification" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"><X size={17} /></button>
  </div>
}

export function ToastViewport() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const remove = useCallback((id: number) => {
    setToasts(current => current.map(item => item.id === id ? { ...item, leaving: true } : item))
    window.setTimeout(() => setToasts(current => current.filter(item => item.id !== id)), 200)
  }, [])
  useEffect(() => {
    const receive = (event: Event) => setToasts(current => [...current.slice(-3), (event as CustomEvent<Toast>).detail])
    window.addEventListener('admin-toast', receive)
    return () => window.removeEventListener('admin-toast', receive)
  }, [])
  return <div className="admin-toast-viewport" aria-label="Notifications">{toasts.map(toast => <ToastItem key={toast.id} toast={toast} remove={remove} />)}</div>
}
