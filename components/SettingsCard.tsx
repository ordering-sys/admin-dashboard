import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

/** A titled settings section used by the Profile and Guest website pages. */
export function SettingsCard({ id, title, description, overflowVisible = false, children }: { id: string; title: string; description: string; overflowVisible?: boolean; children: ReactNode }) {
  return <section aria-labelledby={id} className={`${overflowVisible ? 'overflow-visible' : 'overflow-hidden'} rounded-2xl border border-(--bg-border) bg-(--bg-card)`}>
    <div className="border-b border-(--bg-border) px-5 py-5 sm:px-8">
      <h2 id={id} className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-(--text-secondary)">{description}</p>
    </div>
    <div className="px-5 py-6 sm:px-8 sm:py-7">{children}</div>
  </section>
}

/** The page header shared by the settings pages. */
export function SettingsHeader({ icon: Icon, overline, title, description }: { icon: LucideIcon; overline: string; title: string; description: string }) {
  return <header className="rounded-2xl border border-(--bg-border) bg-(--bg-card) px-5 py-6 sm:px-8">
    <span className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-(--primary)"><Icon size={14} aria-hidden="true" /> {overline}</span>
    <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
    <p className="mt-2 text-sm leading-6 text-(--text-secondary)">{description}</p>
  </header>
}
