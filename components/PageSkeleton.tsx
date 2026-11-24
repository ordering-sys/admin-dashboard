'use client'

import type { ReactNode } from 'react'
import { useI18n } from '@/components/LanguageProvider'

/*
 * Loading placeholders for the admin workspace. Each one mirrors the real page layout so nothing
 * jumps when content arrives, and colours come from the theme tokens so light/dark match.
 *
 * Pages that fetch in the browser (Tables, Orders) reuse the same bones for their in-page loader,
 * so the route skeleton hands over to the page without a second, different-looking loader.
 */

const panel = 'rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 sm:p-6'

function Bone({ className = '' }: { className?: string }) {
  return <span className={`admin-bone block ${className}`} />
}

/**
 * Accessible wrapper: announces "Loading…" once and pulses the bones.
 * `delayed` fades in after 150ms so fast route changes never flash; in-page loaders that take over
 * from a route skeleton pass `delayed={false}` so the hand-over is seamless.
 */
export function SkeletonRegion({ label, delayed = true, className = '', children }: {
  label?: string; delayed?: boolean; className?: string; children: ReactNode
}) {
  const { t } = useI18n()
  return (
    <div className={`${delayed ? 'admin-skeleton' : ''} ${className}`} role="status" aria-live="polite">
      <span className="sr-only">{label ?? t('Loading…', 'កំពុងផ្ទុក…')}</span>
      <div className="admin-skeleton-pulse" aria-hidden="true">{children}</div>
    </div>
  )
}

function HeaderBones({ eyebrow = false, action = 'h-11 w-36 rounded-xl' }: { eyebrow?: boolean; action?: string | null }) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <Bone className="mb-3 h-3 w-36" />}
        <Bone className="h-8 w-52 max-w-[calc(60*var(--vw))]" />
        <Bone className="mt-3 h-4 w-80 max-w-[calc(75*var(--vw))]" />
      </div>
      {action && <Bone className={action} />}
    </div>
  )
}

/* ── Overview ───────────────────────────────────────────── */
function DashboardBones() {
  return <div className="space-y-5 sm:space-y-6">
    <HeaderBones action="h-9 w-28 rounded-lg" />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map(i => <div key={i} className={panel}>
        <div className="flex items-start justify-between gap-3"><Bone className="mt-1 h-3.5 w-32" /><Bone className="size-10 rounded-xl" /></div>
        <Bone className="mt-3 h-7 w-24" />
        <Bone className="mt-3 h-3 w-28" />
      </div>)}
    </div>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <div className={panel}>
        <div className="flex items-start justify-between gap-3"><div><Bone className="h-4 w-32" /><Bone className="mt-2 h-3 w-60 max-w-[calc(55*var(--vw))]" /></div><Bone className="h-3.5 w-20" /></div>
        <div className="mt-6 flex h-48 flex-col justify-between py-2">{[0, 1, 2, 3].map(i => <span key={i} className="block h-px bg-(--bg-border)" />)}</div>
        <div className="mt-3 flex justify-between"><Bone className="h-2.5 w-16" /><Bone className="h-2.5 w-16" /><Bone className="h-2.5 w-16" /></div>
      </div>
      <div className={panel}>
        <Bone className="h-4 w-28" /><Bone className="mt-2 h-3 w-48" />
        <div className="admin-bone mx-auto mt-6 grid size-36 place-items-center rounded-full"><span className="block size-24 rounded-full bg-(--bg-card)" /></div>
        <div className="mt-6 space-y-3">{[0, 1, 2, 3].map(i => <div key={i} className="flex items-center gap-2"><Bone className="size-2 rounded-full" /><Bone className="h-3 flex-1" /><Bone className="h-3 w-6" /></div>)}</div>
      </div>
    </div>
    <div className={panel}>
      <div className="flex justify-between gap-3"><div><Bone className="h-4 w-36" /><Bone className="mt-2 h-3 w-64 max-w-[calc(55*var(--vw))]" /></div><Bone className="h-3.5 w-14" /></div>
      <div className="mt-5 divide-y divide-(--bg-border)">{[0, 1, 2].map(i => <div key={i} className="flex items-center gap-4 py-3.5"><Bone className="h-3.5 flex-1" /><Bone className="h-3.5 w-10" /><Bone className="h-3.5 w-16" /></div>)}</div>
    </div>
  </div>
}

/* ── Generic list page (menu, staff, reports, website, profile, alerts) ── */
function PageBones() {
  return <div className="space-y-5 sm:space-y-6">
    <HeaderBones />
    <div className={panel}>
      <div className="flex flex-wrap items-center gap-3"><Bone className="h-11 min-w-0 flex-1 rounded-xl" /><Bone className="h-11 w-28 rounded-xl" /></div>
      <div className="mt-5 divide-y divide-(--bg-border)">
        {[0, 1, 2, 3, 4].map(i => <div key={i} className="flex items-center gap-4 py-4">
          <Bone className="size-12 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1"><Bone className="h-4 w-2/5" /><Bone className="mt-2 h-3 w-3/5" /></div>
          <Bone className="hidden h-7 w-20 rounded-full sm:block" />
        </div>)}
      </div>
    </div>
  </div>
}

/* ── Tables & QR: same card shape as TableCard ── */
export function TableCardBones() {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {[0, 1, 2].map(i => <div key={i} className="flex flex-col rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3"><Bone className="size-11 rounded-xl" /><div><Bone className="h-2.5 w-14" /><Bone className="mt-2 h-4 w-24" /></div></div>
        <Bone className="h-6 w-16 rounded-full" />
      </div>
      <Bone className="mb-4 h-16 rounded-xl" />
      <Bone className="mb-5 h-3 w-20" />
      <div className="flex items-center gap-2 border-t border-(--bg-border) pt-4"><Bone className="h-10 flex-1 rounded-lg" /><Bone className="size-11 rounded-lg" /><Bone className="size-11 rounded-lg" /></div>
    </div>)}
  </div>
}

function TablesBones() {
  return <div className="space-y-6">
    <HeaderBones eyebrow />
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><Bone className="h-6 w-36" /><Bone className="h-11 w-full rounded-xl sm:max-w-xs" /></div>
      <TableCardBones />
    </div>
  </div>
}

/* ── Orders (embedded live queue): header bar + three status columns ── */
export function OrderColumnBones() {
  return <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
    {[0, 1, 2].map(col => <div key={col} className="overflow-hidden rounded-2xl border border-(--bg-border) bg-(--bg-card)">
      <div className="flex items-center justify-between border-b border-(--bg-border) px-4 py-3"><div className="flex items-center gap-2"><Bone className="size-2.5 rounded-full" /><Bone className="h-3.5 w-20" /></div><Bone className="h-5 w-7 rounded-full" /></div>
      <div className="space-y-3 p-4">{[0, 1].map(card => <div key={card} className="rounded-xl border border-(--bg-border) p-4">
        <div className="flex justify-between gap-3"><Bone className="h-4 w-20" /><Bone className="h-3 w-12" /></div>
        <Bone className="mt-3 h-3 w-4/5" /><Bone className="mt-2 h-3 w-3/5" />
        <Bone className="mt-4 h-10 rounded-lg" />
      </div>)}</div>
    </div>)}
  </div>
}

function OrdersBones() {
  return <div className="mx-auto max-w-[1600px] space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-(--bg-border) bg-(--bg-card) px-5 py-4">
      <div className="flex items-center gap-3"><Bone className="size-10 rounded-xl" /><div><Bone className="h-2.5 w-28" /><Bone className="mt-2 h-5 w-24" /></div></div>
      <div className="flex gap-2"><Bone className="h-9 w-20 rounded-lg" /><Bone className="h-9 w-24 rounded-lg" /><Bone className="size-9 rounded-lg" /></div>
    </div>
    <OrderColumnBones />
  </div>
}

const variants = { page: PageBones, dashboard: DashboardBones, tables: TablesBones, orders: OrdersBones }

export function PageSkeleton({ variant = 'page' }: { variant?: keyof typeof variants }) {
  const Bones = variants[variant]
  return <SkeletonRegion className={variant === 'orders' ? 'p-4' : 'mx-auto max-w-7xl'}><Bones /></SkeletonRegion>
}
