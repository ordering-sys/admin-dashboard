'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown } from 'lucide-react'

/*
 * Styled dropdown for the admin workspace (same look and behaviour as StaffRoleSelect), for any
 * list of options. A button + listbox: flips upward when there is no room below, scrolls the chosen
 * option into view, and supports Arrow/Home/End/Escape keys and type-ahead.
 */

export type SelectOption<V extends string | number> = { value: V; label: string; detail?: string }

export function Select<V extends string | number>({ value, options, onChange, label, placeholder = '—', disabled = false, align = 'left', name }: {
  value: V | null
  options: readonly SelectOption<V>[]
  onChange: (value: V) => void
  /** Accessible name (the visible label is rendered by the caller). */
  label: string
  placeholder?: string
  disabled?: boolean
  /** Which edge the menu lines up with; use 'right' for a select at the right of a row. */
  align?: 'left' | 'right'
  /** Form field name: submits the chosen value with the surrounding form, like a native select. */
  name?: string
}) {
  const id = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([])
  const listRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [openUp, setOpenUp] = useState(false)
  const selectedIndex = options.findIndex(option => option.value === value)
  const current = selectedIndex >= 0 ? options[selectedIndex] : null

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    // Start at the chosen option so long lists open where the user is. Scroll only the list itself:
    // scrollIntoView would also scroll the page, making it jump when the menu opens.
    const list = listRef.current
    const option = optionRefs.current[Math.max(0, selectedIndex)]
    if (list && option) list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2
    return () => document.removeEventListener('pointerdown', outside)
  }, [open, selectedIndex])

  function openMenu(focusIndex?: number) {
    const trigger = triggerRef.current?.getBoundingClientRect()
    const dialog = rootRef.current?.closest('dialog')?.getBoundingClientRect()
    const lowerEdge = Math.min(window.innerHeight - 12, dialog?.bottom ?? window.innerHeight)
    // Menu height in screen pixels (the dashboard may be zoomed on wide screens).
    const zoom = trigger && triggerRef.current?.offsetHeight ? trigger.height / triggerRef.current.offsetHeight : 1
    const menuHeight = Math.min(options.length * 44 + 8, 264) * zoom
    setOpenUp(Boolean(trigger && lowerEdge - trigger.bottom < menuHeight && trigger.top > menuHeight))
    setOpen(true)
    if (focusIndex !== undefined) requestAnimationFrame(() => optionRefs.current[focusIndex]?.focus({ preventScroll: true }))
  }

  function choose(next: V) {
    onChange(next)
    setOpen(false)
    triggerRef.current?.focus()
  }

  function focusOption(index: number) {
    // preventScroll: keyboard moves inside the list must not scroll the page either.
    const option = optionRefs.current[(index + options.length) % options.length]
    option?.focus({ preventScroll: true })
    option?.scrollIntoView({ block: 'nearest' })
  }

  function typeAhead(key: string, from: number) {
    if (key.length !== 1) return false
    const needle = key.toLowerCase()
    for (let step = 1; step <= options.length; step++) {
      const index = (from + step) % options.length
      if (options[index].label.toLowerCase().startsWith(needle)) { focusOption(index); return true }
    }
    return false
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const start = Math.max(0, selectedIndex)
      openMenu(event.key === 'ArrowDown' ? start : (start - 1 + options.length) % options.length)
    } else if (event.key === 'Escape') setOpen(false)
  }

  function onOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); focusOption(index + (event.key === 'ArrowDown' ? 1 : -1)) }
    else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); focusOption(event.key === 'Home' ? 0 : options.length - 1) }
    else if (event.key === 'Escape') { event.preventDefault(); setOpen(false); triggerRef.current?.focus() }
    else if (event.key === 'Tab') setOpen(false)
    else if (typeAhead(event.key, index)) event.preventDefault()
  }

  return <div ref={rootRef} className="relative min-w-0">
    {name && <input type="hidden" name={name} value={value ?? ''} />}
    <button ref={triggerRef} type="button" disabled={disabled} role="combobox" aria-label={label} aria-haspopup="listbox"
      aria-controls={open ? `${id}-options` : undefined} aria-expanded={open} onClick={() => (open ? setOpen(false) : openMenu())} onKeyDown={onTriggerKeyDown}
      className="flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-3 text-left text-sm text-(--text-primary) transition-colors hover:border-(--text-secondary) focus:border-(--primary) focus:outline-none focus:ring-2 focus:ring-(--primary-glow) disabled:cursor-not-allowed disabled:opacity-50">
      <span className="min-w-0 truncate">
        {current ? <><span className="font-semibold">{current.label}</span>{current.detail && <span className="ml-1.5 text-xs text-(--text-secondary)">{current.detail}</span>}</> : <span className="text-(--text-secondary)">{placeholder}</span>}
      </span>
      <ChevronDown size={16} className={`shrink-0 text-(--text-secondary) transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
    {open && <div ref={listRef} id={`${id}-options`} role="listbox" aria-label={label}
      className={`absolute z-70 max-h-66 w-max min-w-full max-w-[min(18rem,calc(100*var(--vw)-32px))] overflow-y-auto overscroll-contain rounded-xl border border-(--bg-border) bg-(--bg-card) p-1 shadow-xl ${align === 'right' ? 'right-0' : 'left-0'} ${openUp ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'}`}>
      {options.map((option, index) => {
        const selected = option.value === value
        return <button key={String(option.value)} ref={element => { optionRefs.current[index] = element }} type="button" role="option" aria-selected={selected}
          onClick={() => choose(option.value)} onKeyDown={event => onOptionKeyDown(event, index)}
          className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left text-sm focus:outline-none focus:ring-2 focus:ring-inset focus:ring-(--primary) ${selected ? 'bg-(--primary-glow) text-(--primary)' : 'text-(--text-primary) hover:bg-(--bg-hover)'}`}>
          <span className="flex-1 whitespace-nowrap font-semibold">{option.label}</span>
          {option.detail && <span className={`whitespace-nowrap text-xs tabular-nums ${selected ? 'text-(--primary)' : 'text-(--text-secondary)'}`}>{option.detail}</span>}
          <Check size={15} className={`shrink-0 ${selected ? 'text-(--primary)' : 'invisible'}`} aria-hidden="true" />
        </button>
      })}
    </div>}
  </div>
}
