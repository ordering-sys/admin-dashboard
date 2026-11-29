'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { ChevronRight, ShieldCheck, X } from 'lucide-react'
import { LogoutButton } from '@/components/LogoutButton'
import { navigationForRole, isAdminRouteActive } from '@/lib/admin-navigation'
import { canAccess, homeForRole, ROLE_LABELS, type Role } from '@/lib/roles'
import { useI18n } from '@/components/LanguageProvider'
import { layoutWidth } from '@/lib/page-scale'

type AdminSidebarProps = {
  role: Role
  restaurantName: string
  pathname: string
  collapsed: boolean
  onToggleCollapsed: () => void
  mobileOpen: boolean
  onClose: () => void
}

export function AdminSidebar({ role, restaurantName, pathname, collapsed, onToggleCollapsed, mobileOpen, onClose }: AdminSidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null)
  const { t } = useI18n()
  const roleLabel = t(ROLE_LABELS[role])
  const visibleLinks = navigationForRole(role).filter(link => canAccess(role, link.href))
  const groups = [...new Set(visibleLinks.map(link => link.group))]
  const homeLabel = role === 'super_admin' ? t('Platform home', 'ទំព័រដើមប្រព័ន្ធ') : t(`${restaurantName} home`, `ទំព័រដើម ${restaurantName}`)
  const toggleLabel = collapsed ? t('Expand sidebar', 'ពង្រីករបារចំហៀង') : t('Collapse sidebar', 'បង្រួមរបារចំហៀង')
  const signedIn = t(`Signed in as ${roleLabel}`, `បានចូលជា ${roleLabel}`)

  useEffect(() => {
    if (!mobileOpen) return
    const sidebar = sidebarRef.current
    if (!sidebar) return
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    const focusable = () => Array.from(sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]'))
      .filter(element => element.getClientRects().length > 0)
    focusable()[0]?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); onClose() }
      if (event.key !== 'Tab') return
      const elements = focusable()
      const first = elements[0], last = elements[elements.length - 1]
      if (!first) return
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    // The page's own width (it may be zoomed; see lib/page-scale.ts), matching the 768px breakpoint.
    const handleResize = () => { if (layoutWidth() >= 768) onClose() }
    document.addEventListener('keydown', handleKey)
    window.addEventListener('resize', handleResize)
    handleResize()
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKey)
      window.removeEventListener('resize', handleResize)
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [mobileOpen, onClose])

  return <>
    {mobileOpen && <div className="admin-scrim" aria-hidden="true" onClick={onClose} />}
    <aside ref={sidebarRef} id="admin-navigation" className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`}
      role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen ? true : undefined} aria-label={t('Admin navigation', 'ការរុករកអ្នកគ្រប់គ្រង')}>
      <div className="admin-brand-row">
        <Link href={homeForRole(role)} className="admin-brand" aria-label={homeLabel} title={homeLabel} onClick={onClose}>
          
          <span className="admin-brand-copy"><strong>{role === 'super_admin' ? t('Ordering Platform', 'ប្រព័ន្ធកុម្ម៉ង់') : restaurantName}</strong>{role === 'admin' && <small>{t('SHOP NAME', 'ឈ្មោះហាង')}</small>}</span>
        </Link>
        <button className="admin-icon-button admin-brand-toggle" onClick={onToggleCollapsed} aria-label={toggleLabel} aria-expanded={!collapsed} aria-controls="admin-navigation-links" title={toggleLabel}><span className={`admin-toggle-arrow ${collapsed ? 'is-collapsed' : ''}`} aria-hidden="true" /></button>
        <button className="admin-drawer-close admin-icon-button" aria-label={t('Close navigation', 'បិទការរុករក')} onClick={onClose}><X size={20} /></button>
      </div>
      <nav id="admin-navigation-links" className="admin-nav" aria-label={t('Main navigation', 'ការរុករកចម្បង')}>
        {groups.map(group => {
          const groupLinks = visibleLinks.filter(link => link.group === group)
          if (!groupLinks.length) return null
          return <div className="admin-nav-group" key={group.en}>
            <p className="admin-sidebar-label">{t(group)}</p>
            {groupLinks.map(({ href, label: text, icon: Icon }) => {
              const label = t(text)
              const active = isAdminRouteActive(pathname, href)
              return <Link key={href} href={href} onClick={onClose} aria-current={active ? 'page' : undefined} aria-label={label} title={label}
                className={`admin-nav-link ${active ? 'is-active' : ''}`}>
                <span className="admin-nav-icon"><Icon size={20} aria-hidden="true" /></span>
                <span className="admin-nav-copy"><strong>{label}</strong></span>
                {active && <ChevronRight size={16} className="admin-nav-chevron" aria-hidden="true" />}
              </Link>
            })}
          </div>
        })}
      </nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-account-panel">
        <div className="admin-sidebar-role" title={signedIn}>
          <ShieldCheck size={18} aria-hidden="true" />
          <span className="admin-sidebar-role-copy" aria-hidden="true"><small>{t('Signed in as', 'បានចូលជា')}</small><strong>{roleLabel}</strong></span>
          <span className="sr-only">{signedIn}</span>
        </div>
        <LogoutButton />
        </div>
      </div>
    </aside>
  </>
}







