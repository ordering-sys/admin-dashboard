'use client'

import type { LucideIcon } from 'lucide-react'

/**
 * "Tables 11 / 60" next to an Add button. Neutral while there's room, amber from 80%,
 * red when full (the Add button is disabled then). Over the limit after a downgrade
 * shows the real count, such as 11 / 10.
 */
export function QuotaChip({ icon: Icon, label, used, limit }: { icon: LucideIcon; label: string; used: number; limit: number }) {
  const full = used >= limit
  const near = !full && used / limit >= 0.8
  const tone = full
    ? 'border-[color-mix(in_srgb,var(--danger)_35%,var(--bg-border))] bg-[color-mix(in_srgb,var(--danger)_8%,var(--bg-card))] text-(--danger)'
    : near
      ? 'border-[color-mix(in_srgb,var(--primary)_35%,var(--bg-border))] bg-(--primary-glow) text-(--primary)'
      : 'border-(--bg-border) bg-(--bg-card) text-(--text-secondary)'
  return <span className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 text-sm ${tone}`}>
    <Icon size={16} aria-hidden="true" />
    <span>{label}</span>
    <strong className="font-semibold tabular-nums">{used} / {limit}</strong>
  </span>
}
