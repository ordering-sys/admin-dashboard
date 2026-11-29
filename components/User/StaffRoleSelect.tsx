'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChefHat, ChevronDown, ShieldCheck, WalletCards } from 'lucide-react'
import { ROLE_LABELS, type Role } from '@/lib/roles'
import { useI18n } from '@/components/LanguageProvider'

export type StaffRole = Extract<Role, 'cashier' | 'chef' | 'admin'>

const roleOptions = [
  { value: 'cashier', label: ROLE_LABELS.cashier, detail: { en: 'Manage orders', km: 'គ្រប់គ្រងការកុម្ម៉ង់' }, icon: WalletCards },
  { value: 'chef', label: ROLE_LABELS.chef, detail: { en: 'Kitchen display', km: 'អេក្រង់ផ្ទះបាយ' }, icon: ChefHat },
  { value: 'admin', label: ROLE_LABELS.admin, detail: { en: 'Full workspace access', km: 'ចូលប្រើកន្លែងធ្វើការពេញលេញ' }, icon: ShieldCheck },
] as const

export function StaffRoleSelect({ value, onChange, includeAdmin = false, disabled = false, name, compact = false, label }: {
  value: StaffRole
  onChange: (role: StaffRole) => void
  includeAdmin?: boolean
  disabled?: boolean
  name?: string
  compact?: boolean
  label?: string
}) {
  const { lang, t } = useI18n()
  const ariaLabel = label ?? t('Workspace role', 'តួនាទីក្នុងកន្លែងធ្វើការ')
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [open, setOpen] = useState(false)
  const [openUp, setOpenUp] = useState(false)
  const options = includeAdmin ? roleOptions : roleOptions.slice(0, 2)
  const current = options.find(option => option.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function toggle() {
    if (disabled) return
    if (open) { setOpen(false); return }
    const trigger = triggerRef.current?.getBoundingClientRect()
    const dialog = rootRef.current?.closest('dialog')?.getBoundingClientRect()
    const lowerEdge = Math.min(window.innerHeight - 12, dialog?.bottom ?? window.innerHeight)
    // The menu's height in screen pixels (the dashboard may be zoomed on wide screens).
    const zoom = trigger && triggerRef.current?.offsetHeight ? trigger.height / triggerRef.current.offsetHeight : 1
    const menuHeight = (options.length * 62 + 24) * zoom
    setOpenUp(Boolean(trigger && lowerEdge - trigger.bottom < menuHeight && trigger.top > menuHeight))
    setOpen(true)
  }

  function choose(role: StaffRole) {
    onChange(role)
    setOpen(false)
    triggerRef.current?.focus()
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) toggle()
      const selectedIndex = options.findIndex(option => option.value === value)
      const next = event.key === 'ArrowDown' ? (selectedIndex + 1) % options.length : (selectedIndex - 1 + options.length) % options.length
      requestAnimationFrame(() => optionRefs.current[next]?.focus())
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  function onOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? (index + 1) % options.length : (index - 1 + options.length) % options.length
      optionRefs.current[next]?.focus()
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      optionRefs.current[event.key === 'Home' ? 0 : options.length - 1]?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  return <div ref={rootRef} className={`relative min-w-0 ${compact ? 'w-32' : 'w-full'}`}>
    {name && <input type="hidden" name={name} value={value} />}
    <button ref={triggerRef} type="button" disabled={disabled} role="combobox" aria-label={ariaLabel} aria-haspopup="listbox" aria-controls={open ? `${id}-options` : undefined} aria-expanded={open} onClick={toggle} onKeyDown={onTriggerKeyDown} className={`flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3.5 text-left text-(--text-primary) transition-colors hover:border-(--text-secondary) focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow) disabled:cursor-not-allowed disabled:opacity-60 ${compact ? 'text-xs' : 'text-sm'}`}>
      <span className="truncate">{compact ? t(current.label) : `${t(current.label)} — ${lang === 'en' ? current.detail.en.toLowerCase() : current.detail.km}`}</span><ChevronDown size={16} className={`shrink-0 text-(--text-secondary) transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
    {open && <div id={`${id}-options`} role="listbox" aria-label={ariaLabel} className={`absolute z-[70] overflow-hidden rounded-xl border border-(--bg-border) bg-(--bg-card) p-1 shadow-xl ${compact ? 'right-0 w-64' : 'inset-x-0'} ${openUp ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'}`}>
      {options.map((option, index) => {
        const Icon = option.icon
        const selected = value === option.value
        return <button key={option.value} ref={element => { optionRefs.current[index] = element }} type="button" role="option" aria-selected={selected} onClick={() => choose(option.value)} onKeyDown={event => onOptionKeyDown(event, index)} className={`flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-(--primary) ${selected ? 'bg-(--primary-glow)' : 'hover:bg-(--bg-elevated)'}`}>
          <Icon size={18} className="shrink-0 text-(--primary)" aria-hidden="true" /><span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-(--text-primary)">{t(option.label)}</span><span className="block text-xs text-(--text-secondary)">{t(option.detail)}</span></span>{selected && <Check size={16} className="shrink-0 text-(--primary)" aria-hidden="true" />}
        </button>
      })}
    </div>}
  </div>
}
