'use client'

import type { CSSProperties } from 'react'
import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { AlertTriangle, Search, X } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'

/** Shared building blocks for the platform owner pages, so they look and behave alike. */

type Icon = ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>
export type Tone = 'primary' | 'ok' | 'warn' | 'danger' | 'muted' | 'info'

export const card = 'rounded-2xl border border-(--bg-border) bg-(--bg-card) shadow-[0_1px_2px_rgb(0_0_0/3%)]'

const toneText: Record<Tone, string> = { primary: 'text-(--primary)', ok: 'text-(--fresh)', warn: 'text-(--primary)', danger: 'text-(--danger)', muted: 'text-(--text-secondary)', info: 'text-(--info)' }
const toneSoft: Record<Tone, string> = {
  primary: 'bg-(--primary-glow) text-(--primary)', ok: 'bg-(--fresh-glow) text-(--fresh)', warn: 'bg-(--primary-glow) text-(--primary)',
  danger: 'bg-(--danger)/10 text-(--danger)', muted: 'bg-(--bg-elevated) text-(--text-secondary)', info: 'bg-(--info)/10 text-(--info)',
}
/** The colour each tone tints a stat card with (.admin-stat-card in globals.css). */
const toneColor: Record<Tone, string> = { primary: 'var(--primary)', ok: 'var(--fresh)', warn: 'var(--primary)', danger: 'var(--danger)', muted: 'var(--text-secondary)', info: 'var(--info)' }
export const toneBar: Record<Tone, string> = { primary: 'bg-(--primary)', ok: 'bg-(--fresh)', warn: 'bg-(--primary)', danger: 'bg-(--danger)', muted: 'bg-(--bg-border)', info: 'bg-(--info)' }

export function PageHeading({ title, description, icon: IconCmp, action }: { title: string; description: string; icon: Icon; action?: ReactNode }) {
  const { t } = useI18n()
  return <header className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex min-w-0 items-start gap-4">
      <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-(--primary-light) to-(--primary-dark) text-(--text-invert) shadow-[0_6px_20px_var(--primary-glow)] sm:grid"><IconCmp size={22} aria-hidden /></span>
      <div className="min-w-0">
        <span className="admin-eyebrow">{t('System owner', 'ម្ចាស់ប្រព័ន្ធ')}</span>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-(--text-secondary)">{description}</p>
      </div>
    </div>
    {action}
  </header>
}

export function Metric({ label, value, hint, icon: IconCmp, tone = 'primary', pressed, onClick }: {
  label: string; value: ReactNode; hint?: string; icon: Icon; tone?: Tone; pressed?: boolean; onClick?: () => void
}) {
  const body = <>
    <span className="min-w-0">
      <span className="block truncate text-xs text-(--text-secondary)">{label}</span>
      <span className="mt-1.5 block text-2xl font-semibold leading-tight tracking-tight tabular-nums sm:text-3xl">{value}</span>
      {hint && <span className="mt-1 block truncate text-[11px] text-(--text-secondary)">{hint}</span>}
    </span>
    <span className="admin-stat-icon grid size-10 shrink-0 place-items-center rounded-xl"><IconCmp size={19} aria-hidden /></span>
  </>
  const toneStyle = { '--tone': toneColor[tone] } as CSSProperties
  const cls = `${card} admin-stat-card flex min-h-11 items-start justify-between gap-3 p-4 text-left sm:p-5`
  return onClick
    ? <button type="button" onClick={onClick} aria-pressed={pressed} style={toneStyle} className={`${cls} transition hover:-translate-y-0.5 hover:border-(--primary)! motion-reduce:transform-none ${pressed ? 'border-(--primary)! ring-2 ring-(--primary-glow)' : ''}`}>{body}</button>
    : <div className={cls} style={toneStyle}>{body}</div>
}

export function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  const { t } = useI18n()
  return <div className="relative min-w-0 flex-1">
    <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--text-secondary)" aria-hidden />
    <input type="search" aria-label={label} value={value} onChange={event => onChange(event.target.value)} maxLength={100} placeholder={placeholder}
      className="min-h-11 w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) py-2 pl-10 pr-10 text-sm transition focus:border-(--primary) [&::-webkit-search-cancel-button]:hidden" />
    {value && <button type="button" onClick={() => onChange('')} aria-label={t('Clear search', 'សម្អាតការស្វែងរក')} className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-(--text-secondary) hover:bg-(--bg-hover)"><X size={16} aria-hidden /></button>}
  </div>
}

export function Chips<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; label: string }) {
  return <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none]" role="group" aria-label={label}>
    {items.map(item => <button key={item.id} type="button" onClick={() => onChange(item.id)} aria-pressed={value === item.id}
      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition ${value === item.id ? 'border-(--primary) bg-(--primary) text-(--text-invert)' : 'border-(--bg-border) bg-(--bg-card) text-(--text-secondary) hover:border-(--primary) hover:text-(--text-primary)'}`}>
      {item.label}{item.count !== undefined && <span className={`rounded-md px-1.5 py-0.5 text-[11px] tabular-nums ${value === item.id ? 'bg-white/20' : 'bg-(--bg-elevated)'}`}>{item.count}</span>}
    </button>)}
  </div>
}

export function Badge({ tone, icon: IconCmp, children }: { tone: Tone; icon?: Icon; children: ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${toneSoft[tone]}`}>{IconCmp && <IconCmp size={13} aria-hidden />}{children}</span>
}

export function Avatar({ name, tone = 'primary' }: { name: string; tone?: Tone }) {
  return <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-xl text-[15px] font-semibold ${toneSoft[tone]}`}>{name.trim().slice(0, 1).toUpperCase() || '•'}</span>
}

export function EmptyState({ icon: IconCmp, title, text, action }: { icon: Icon; title: string; text: string; action?: ReactNode }) {
  return <div className={`${card} flex flex-col items-center px-6 py-12 text-center`}>
    <span className="mb-5 grid size-16 place-items-center rounded-2xl bg-(--primary-glow) text-(--primary) shadow-[0_0_0_8px_var(--bg-surface)]"><IconCmp size={28} aria-hidden /></span>
    <h3 className="text-lg font-semibold">{title}</h3>
    <p className="mt-2 max-w-sm text-sm leading-6 text-(--text-secondary)">{text}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
}

export function ToneText({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={toneText[tone]}>{children}</span>
}

export const ghostButton = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-(--bg-border) bg-(--bg-card) px-3.5 text-sm font-semibold transition hover:border-(--primary) hover:text-(--primary) disabled:opacity-50'
export const primaryButton = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) transition disabled:opacity-60'

type ConfirmOptions = { title: string; message: string; confirmLabel: string; tone?: 'primary' | 'danger' | 'warn'; icon?: Icon }

/**
 * Styled replacement for window.confirm: `const [ask, dialog] = useConfirm()`, render `dialog`,
 * then `if (await ask({...}))`. Escape, the backdrop and Cancel all answer "no".
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const [request, setRequest] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null)
  const ask = useCallback((options: ConfirmOptions) => new Promise<boolean>(resolve => setRequest({ ...options, resolve })), [])
  const close = (ok: boolean) => { request?.resolve(ok); setRequest(null) }
  return [ask, request ? <ConfirmDialog key="confirm" {...request} onClose={close} /> : null]
}

function ConfirmDialog({ title, message, confirmLabel, tone = 'primary', icon: IconCmp = AlertTriangle, onClose }: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => { ref.current?.showModal() }, [])
  const iconTone = tone === 'danger' ? 'bg-(--danger)/10 text-(--danger)' : tone === 'warn' ? 'bg-(--primary-glow) text-(--primary)' : 'bg-(--primary-glow) text-(--primary)'
  const confirmTone = tone === 'danger' ? 'bg-(--danger)' : 'bg-(--primary)'
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(false) }}
    onClick={event => { if (event.target === event.currentTarget) onClose(false) }}
    className="m-auto w-[min(440px,calc(100*var(--vw)-32px))] rounded-2xl border border-(--bg-border) bg-(--bg-card) p-0 text-(--text-primary) shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm">
    <div className="p-6">
      <span className={`grid size-12 place-items-center rounded-2xl ${iconTone}`}><IconCmp size={22} aria-hidden /></span>
      <h2 id={titleId} className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-(--text-secondary)">{message}</p>
    </div>
    <div className="flex flex-col-reverse gap-2 border-t border-(--bg-border) bg-(--bg-surface) px-6 py-4 sm:flex-row sm:justify-end">
      <button type="button" autoFocus onClick={() => onClose(false)} className={`${ghostButton} min-h-11`}>{t('Cancel', 'បោះបង់')}</button>
      <button type="button" onClick={() => onClose(true)} className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold text-(--text-invert) transition hover:brightness-110 ${confirmTone}`}>{confirmLabel}</button>
    </div>
  </dialog>
}
