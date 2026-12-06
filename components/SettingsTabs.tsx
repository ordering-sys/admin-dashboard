'use client'

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ContactRound, Globe, ImageIcon, Palette, ReceiptText, Sparkles, Store, UserRound, type LucideIcon } from 'lucide-react'
import { useI18n } from '@/components/LanguageProvider'
import type { Bilingual } from '@/lib/i18n'

type Tab = { id: string; label: Bilingual; icon: LucideIcon }

// Tab sets live here (not in the server pages) because icons are components and cannot be
// passed from a Server Component to a Client Component.
const tabSets = {
  profile: [
    { id: 'personal', label: { en: 'Personal', km: 'ផ្ទាល់ខ្លួន' }, icon: UserRound },
    { id: 'shop', label: { en: 'Shop', km: 'ហាង' }, icon: Store },
    { id: 'receipt', label: { en: 'Receipt', km: 'វិក្កយបត្រ' }, icon: ReceiptText },
  ],
  website: [
    { id: 'info', label: { en: 'Info', km: 'ព័ត៌មាន' }, icon: ContactRound },
    { id: 'images', label: { en: 'Images', km: 'រូបភាព' }, icon: ImageIcon },
    { id: 'colors', label: { en: 'Colors', km: 'ពណ៌' }, icon: Palette },
    { id: 'seasonal', label: { en: 'Themes', km: 'រចនាប័ទ្ម' }, icon: Sparkles },
    { id: 'domain', label: { en: 'Domain', km: 'ដែន' }, icon: Globe },
  ],
} as const satisfies Record<string, readonly Tab[]>

type TabSet = keyof typeof tabSets
type Panels<S extends TabSet> = Record<(typeof tabSets)[S][number]['id'], ReactNode>

/**
 * A compact segmented tab bar: short one-line labels, sized to its content, scrolling sideways
 * on very narrow screens instead of wrapping. Arrow keys, Home and End move between tabs.
 */
export function SettingsTabs<S extends TabSet>({ set, label, panels }: { set: S; label: string; panels: Panels<S> }) {
  const { t } = useI18n()
  const tabs: readonly Tab[] = tabSets[set]
  const [active, setActive] = useState(tabs[0].id)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = tabs.length - 1
    else return
    event.preventDefault()
    setActive(tabs[next].id)
    buttons.current[next]?.focus()
  }

  return <div className="grid gap-5">
    <div className="max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div role="tablist" aria-label={label} className="inline-flex min-w-full gap-1 rounded-2xl border border-(--bg-border) bg-(--bg-card) p-1.5 sm:min-w-0">
        {tabs.map((tab, index) => {
          const Icon = tab.icon
          const selected = active === tab.id
          return <button
            key={tab.id}
            ref={element => { buttons.current[index] = element }}
            type="button"
            role="tab"
            id={`${set}-tab-${tab.id}`}
            aria-controls={`${set}-panel-${tab.id}`}
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => setActive(tab.id)}
            onKeyDown={event => onTabKeyDown(event, index)}
            className={`inline-flex min-h-11 flex-1 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) sm:flex-none sm:px-5 ${selected ? 'bg-(--primary-glow) font-semibold text-(--primary) shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--primary)_35%,transparent)]' : 'text-(--text-secondary) hover:bg-(--bg-elevated) hover:text-(--text-primary)'}`}
          ><Icon size={17} strokeWidth={selected ? 2.25 : 1.75} className="shrink-0" aria-hidden="true" />{t(tab.label)}</button>
        })}
      </div>
    </div>
    {tabs.map(tab => <div key={tab.id} id={`${set}-panel-${tab.id}`} role="tabpanel" aria-labelledby={`${set}-tab-${tab.id}`} tabIndex={0} hidden={active !== tab.id} className="min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)">{panels[tab.id as keyof Panels<S>]}</div>)}
  </div>
}
