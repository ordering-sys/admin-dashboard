'use client'

import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ContactRound, Palette, QrCode, Sparkles, Store, UserRound } from 'lucide-react'

const tabs = [
  { id: 'personal', label: 'Personal', icon: UserRound },
  { id: 'shop', label: 'Shop', icon: Store },
  { id: 'about', label: 'About & Contact', icon: ContactRound },
  { id: 'colors', label: 'Website colors', icon: Palette },
  { id: 'seasonal', label: 'Seasonal themes', icon: Sparkles },
  { id: 'receipt', label: 'Receipt QR', icon: QrCode },
] as const

type TabId = (typeof tabs)[number]['id']
type Panels = Record<TabId, ReactNode>

export function ProfileTabs({ panels }: { panels: Panels }) {
  const [active, setActive] = useState<TabId>('personal')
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
    <div role="tablist" aria-label="Profile settings" className="grid grid-cols-2 gap-2 rounded-2xl border border-[var(--bg-border)] bg-[var(--bg-card)] p-2 sm:grid-cols-3 lg:grid-cols-6">
      {tabs.map((tab, index) => {
        const Icon = tab.icon
        const selected = active === tab.id
        return <button
          key={tab.id}
          ref={element => { buttons.current[index] = element }}
          type="button"
          role="tab"
          id={`profile-tab-${tab.id}`}
          aria-controls={`profile-panel-${tab.id}`}
          aria-selected={selected}
          tabIndex={selected ? 0 : -1}
          onClick={() => setActive(tab.id)}
          onKeyDown={event => onTabKeyDown(event, index)}
          className={`inline-flex min-h-12 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 text-center text-xs font-semibold leading-5 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] sm:text-sm ${selected ? 'border-[var(--primary)] bg-[var(--primary-glow)] text-[var(--primary)]' : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--bg-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'}`}
        ><Icon size={17} className="shrink-0" aria-hidden="true" /><span>{tab.label}</span></button>
      })}
    </div>
    {tabs.map(tab => <div key={tab.id} id={`profile-panel-${tab.id}`} role="tabpanel" aria-labelledby={`profile-tab-${tab.id}`} tabIndex={0} hidden={active !== tab.id} className="min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]">{panels[tab.id]}</div>)}
  </div>
}
