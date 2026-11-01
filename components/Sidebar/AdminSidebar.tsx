'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { ChevronRight, Coffee, PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from 'lucide-react'
import { LogoutButton } from '@/components/LogoutButton'
import { navigationForRole, isAdminRouteActive } from '@/lib/admin-navigation'
import { canAccess, homeForRole, type Role } from '@/lib/roles'

type AdminSidebarProps = {
  role: Role
<<<<<<< HEAD
  accountRole: Role | 'super_admin'
=======
  restaurantName: string
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107
  pathname: string
  collapsed: boolean
  mobileOpen: boolean
  onClose: () => void
  onToggleCollapsed: () => void
}

<<<<<<< HEAD
export function AdminSidebar({ role, accountRole, pathname, collapsed, mobileOpen, onClose, onToggleCollapsed }: AdminSidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null)
  const visibleLinks = adminNavigation.filter(link => canAccess(role, link.href))
  const roleLabel = { super_admin: 'Super admin', admin: 'Admin', cashier: 'Cashier', chef: 'Chef' }[accountRole]
=======
export function AdminSidebar({ role, restaurantName, pathname, collapsed, mobileOpen, onClose, onToggleCollapsed }: AdminSidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null)
  const roleLabel = { super_admin: 'Super admin', admin: 'Admin', cashier: 'Cashier', chef: 'Chef' }[role]
  const visibleLinks = navigationForRole(role).filter(link => canAccess(role, link.href))
  const groups = [...new Set(visibleLinks.map(link => link.group))]
>>>>>>> d0a6943d1753b6095b83b32e20bbda646d18c107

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
    const desktop = window.matchMedia('(min-width: 768px)')
    const handleResize = () => { if (desktop.matches) onClose() }
    document.addEventListener('keydown', handleKey)
    desktop.addEventListener('change', handleResize)
    handleResize()
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKey)
      desktop.removeEventListener('change', handleResize)
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [mobileOpen, onClose])

  return <>
    {mobileOpen && <div className="admin-scrim" aria-hidden="true" onClick={onClose} />}
    <aside ref={sidebarRef} id="admin-navigation" className={`admin-sidebar ${mobileOpen ? 'is-open' : ''}`}
      role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen ? true : undefined} aria-label="Admin navigation">
      <div className="admin-brand-row">
        <Link href={homeForRole(role)} className="admin-brand" aria-label={role === 'super_admin' ? 'Platform home' : `${restaurantName} home`} title={role === 'super_admin' ? 'Platform home' : `${restaurantName} home`} onClick={onClose}>
          <span className="admin-brand-icon"><Coffee size={24} aria-hidden="true" /></span>
          <span className="admin-brand-copy"><strong>{role === 'super_admin' ? 'Ordering Platform' : restaurantName}</strong><small>{role === 'super_admin' ? 'SYSTEM OWNER' : 'RESTAURANT WORKSPACE'}</small></span>
        </Link>
        <button className="admin-drawer-close admin-icon-button" aria-label="Close navigation" onClick={onClose}><X size={20} /></button>
      </div>
      <div className="admin-sidebar-tools">
        <span>Your workspace</span>
        <button className="admin-sidebar-collapse admin-icon-button" onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}
          aria-controls="admin-navigation-links" title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <nav id="admin-navigation-links" className="admin-nav" aria-label="Main navigation">
        {groups.map(group => {
          const groupLinks = visibleLinks.filter(link => link.group === group)
          if (!groupLinks.length) return null
          return <div className="admin-nav-group" key={group}>
            <p className="admin-sidebar-label">{group}</p>
            {groupLinks.map(({ href, label, description, icon: Icon }) => {
              const active = isAdminRouteActive(pathname, href)
              return <Link key={href} href={href} onClick={onClose} aria-current={active ? 'page' : undefined} aria-label={label} title={label}
                className={`admin-nav-link ${active ? 'is-active' : ''}`}>
                <span className="admin-nav-icon"><Icon size={20} aria-hidden="true" /></span>
                <span className="admin-nav-copy"><strong>{label}</strong><small>{description}</small></span>
                {active && <ChevronRight size={16} className="admin-nav-chevron" aria-hidden="true" />}
              </Link>
            })}
          </div>
        })}
      </nav>
      <div className="admin-sidebar-bottom">
        <div className="admin-sidebar-role" title={`Signed in as ${roleLabel}`}>
          <ShieldCheck size={18} aria-hidden="true" />
          <span className="admin-sidebar-role-copy" aria-hidden="true"><small>Signed in as</small><strong>{roleLabel}</strong></span>
          <span className="sr-only">Signed in as {roleLabel}</span>
        </div>
        <LogoutButton />
      </div>
    </aside>
  </>
}
