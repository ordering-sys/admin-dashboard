'use client'

import { useState } from 'react'

type Point = { date: string; value: number }
const money = (value: number) => `$${value.toFixed(2)}`
const label = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })

export function SalesChart({ points }: { points: Point[] }) {
  const [selected, setSelected] = useState<number | null>(null)
  const peak = Math.max(0, ...points.map(point => point.value))
  const scale = peak > 0 ? peak * 1.1 : 1
  const active = selected === null ? null : points[selected]

  return <div>
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">Completed order value</p><p className="mt-1 text-sm text-[var(--text-secondary)]">Daily totals · Phnom Penh time</p></div><div aria-live="polite" className="min-h-10 text-right"><p className="text-sm font-semibold">{active ? money(active.value) : `Peak ${money(peak)}`}</p><p className="text-xs text-[var(--text-secondary)]">{active ? label(active.date) : 'Select a bar for details'}</p></div></div>
    <div className="mt-6 flex gap-3"><div aria-hidden="true" className="flex h-48 shrink-0 flex-col justify-between pb-1 text-right text-[10px] text-[var(--text-secondary)]"><span>{money(scale)}</span><span>{money(scale / 2)}</span><span>$0</span></div><div className="min-w-0 flex-1 overflow-x-auto pb-2"><div className="relative h-48 min-w-full border-b border-[var(--bg-border)]" style={{ width: `${Math.max(points.length * 34, 280)}px` }}><div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between"><span className="border-t border-dashed border-[var(--bg-border)]" /><span className="border-t border-dashed border-[var(--bg-border)]" /><span /></div><div className="relative flex h-full items-end">{points.map((point, index) => <button key={point.date} type="button" onMouseEnter={() => setSelected(index)} onMouseLeave={() => setSelected(null)} onFocus={() => setSelected(index)} onBlur={() => setSelected(null)} aria-label={`${label(point.date)}: ${money(point.value)}`} className="group flex h-full min-h-0 min-w-0 flex-1 items-end justify-center px-1 focus-visible:outline-offset-[-2px]"><span className={`w-full max-w-7 rounded-t-md transition-colors ${selected === index ? 'bg-[var(--primary-light)]' : 'bg-[var(--primary)]'}`} style={{ height: `${Math.max(point.value / scale * 100, point.value > 0 ? 1 : 0.5)}%`, opacity: point.value === 0 ? 0.25 : 1 }} /></button>)}</div></div><div className="flex justify-between pt-2 text-xs text-[var(--text-secondary)]" style={{ width: `${Math.max(points.length * 34, 280)}px` }}><span>{label(points[0].date)}</span><span>{label(points[points.length - 1].date)}</span></div></div></div>
    <p className="mt-2 text-xs text-[var(--text-secondary)]">Each bar represents one day. Scroll horizontally for longer ranges.</p>
  </div>
}
