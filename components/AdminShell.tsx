'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useState, useSyncExternalStore, type ReactNode } from 'react'
import { CalendarClock, CalendarX2 } from 'lucide-react'
import { ToastViewport } from '@/components/Toast'
import { AdminNavbar } from '@/components/Navbar/AdminNavbar'
import { AdminSidebar } from '@/components/Sidebar/AdminSidebar'
import { navigationForRole, isAdminRouteActive } from '@/lib/admin-navigation'
import type { Role } from '@/lib/roles'

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener('admin-theme-change', callback)
  window.addEventListener('admin-sidebar-change', callback)
  return () => { window.removeEventListener('storage', callback); window.removeEventListener('admin-theme-change', callback); window.removeEventListener('admin-sidebar-change', callback) }
}
function getTheme() {
  try { return localStorage.getItem('cafe-admin-theme') === 'light' ? 'light' : 'dark' } catch { return 'dark' }
}

function getSidebarCollapsed() {
  try { return localStorage.getItem('cafe-admin-sidebar') === 'collapsed' } catch { return false }
}

// Matches SUBSCRIPTION_GRACE_DAYS in lib/subscription.ts (server-only module).
const GRACE_DAYS = 3
const WARN_DAYS = 7

function SubscriptionBanner({ daysLeft }: { daysLeft: number | null | undefined }) {
  if (daysLeft == null || daysLeft > WARN_DAYS) return null
  const ended = daysLeft <= 0
  const plural = (n: number) => `${n} day${n === 1 ? '' : 's'}`
  const accessDays = Math.max(GRACE_DAYS + daysLeft, 0)
  const message = ended
    ? `Your plan has ended. Access stops ${accessDays === 0 ? 'after today' : `in ${plural(accessDays)}`}. Contact us to renew.`
    : `Your plan ends in ${plural(daysLeft)}. Contact us to renew and avoid interruption.`
  return <div role="status" className="admin-subscription-banner" data-tone={ended ? 'danger' : 'warning'}>
    {ended ? <CalendarX2 size={17} aria-hidden /> : <CalendarClock size={17} aria-hidden />}<span>{message}</span>
  </div>
}

export function AdminShell({ children, role, siteUrl, restaurantName = 'Restaurant', subscriptionDaysLeft }: { children: ReactNode; role: Role; siteUrl: string; restaurantName?: string; subscriptionDaysLeft?: number | null }) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarOverride, setSidebarOverride] = useState<boolean | null>(null)
  const savedCollapsed = useSyncExternalStore(subscribe, getSidebarCollapsed, () => false)
  const collapsed = sidebarOverride ?? savedCollapsed
  const [overrideTheme, setOverrideTheme] = useState<'light' | 'dark' | null>(null)
  const savedTheme = useSyncExternalStore<'light' | 'dark'>(subscribe, getTheme, () => 'dark')
  const theme = overrideTheme ?? savedTheme
  const current = navigationForRole(role).find(link => isAdminRouteActive(pathname, link.href))
  const closeSidebar = useCallback(() => setMobileOpen(false), [])

  function toggleSidebar() {
    const next = !collapsed
    setSidebarOverride(next)
    try {
      localStorage.setItem('cafe-admin-sidebar', next ? 'collapsed' : 'expanded')
      window.dispatchEvent(new Event('admin-sidebar-change'))
    } catch { /* Keep the preference in memory if storage is unavailable. */ }
  }

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setOverrideTheme(next)
    try { localStorage.setItem('cafe-admin-theme', next); window.dispatchEvent(new Event('admin-theme-change')) } catch { /* Use the in-memory preference when storage is unavailable. */ }
  }
  return <div className="admin-workspace" data-theme={theme} data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
    <ToastViewport />
    <a href="#admin-content" className="admin-skip">Skip to content</a>
    <AdminSidebar role={role} restaurantName={restaurantName} pathname={pathname} collapsed={collapsed} onToggleCollapsed={toggleSidebar} mobileOpen={mobileOpen}
      onClose={closeSidebar} />
    <div className="admin-body" inert={mobileOpen}>
      <AdminNavbar title={current?.label ?? 'Admin'} siteUrl={siteUrl} platform={role === 'super_admin'} theme={theme}
        mobileOpen={mobileOpen} onOpenSidebar={() => setMobileOpen(true)} onToggleTheme={toggleTheme} />
      <SubscriptionBanner daysLeft={subscriptionDaysLeft} />
      <main id="admin-content" tabIndex={-1} className="admin-content">{children}</main>
      <footer className="admin-footer"><span>{role === 'super_admin' ? 'Ordering platform · System owner' : 'Shop · Made for the everyday details.'}</span><span>{role === 'super_admin' ? 'Platform workspace' : 'Shop workspace'}</span></footer>
    </div>
  </div>
}
