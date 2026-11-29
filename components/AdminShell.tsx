'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { ADMIN_SIDEBAR_KEY, ADMIN_THEME_KEY } from '@/lib/admin-boot'
import { switchThemeSmoothly } from '@/lib/theme-transition'
import { CalendarClock, CalendarX2 } from 'lucide-react'
import { ToastViewport } from '@/components/Toast'
import { AdminNavbar } from '@/components/Navbar/AdminNavbar'
import { AdminSidebar } from '@/components/Sidebar/AdminSidebar'
import { navigationForRole, isAdminRouteActive } from '@/lib/admin-navigation'
import type { Role } from '@/lib/roles'
import { useI18n } from '@/components/LanguageProvider'
import { dayCount } from '@/lib/i18n'

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener('admin-theme-change', callback)
  window.addEventListener('admin-sidebar-change', callback)
  return () => { window.removeEventListener('storage', callback); window.removeEventListener('admin-theme-change', callback); window.removeEventListener('admin-sidebar-change', callback) }
}
function getTheme() {
  try { return localStorage.getItem(ADMIN_THEME_KEY) === 'light' ? 'light' : 'dark' } catch { return 'dark' }
}

function getSidebarCollapsed() {
  try { return localStorage.getItem(ADMIN_SIDEBAR_KEY) === 'collapsed' } catch { return false }
}

// Matches SUBSCRIPTION_GRACE_DAYS in lib/subscription.ts (server-only module).
const GRACE_DAYS = 3
const WARN_DAYS = 7

function SubscriptionBanner({ daysLeft }: { daysLeft: number | null | undefined }) {
  const { t } = useI18n()
  if (daysLeft == null || daysLeft > WARN_DAYS) return null
  const ended = daysLeft <= 0
  const accessDays = Math.max(GRACE_DAYS + daysLeft, 0)
  const message = ended
    ? (accessDays === 0
      ? t('Your plan has ended. Access stops after today. Contact us to renew.', 'គម្រោងរបស់អ្នកបានផុតកំណត់។ ការចូលប្រើនឹងបញ្ឈប់បន្ទាប់ពីថ្ងៃនេះ។ សូមទាក់ទងយើងដើម្បីបន្ត។')
      : t(`Your plan has ended. Access stops in ${dayCount('en', accessDays)}. Contact us to renew.`, `គម្រោងរបស់អ្នកបានផុតកំណត់។ ការចូលប្រើនឹងបញ្ឈប់ក្នុងរយៈពេល ${dayCount('km', accessDays)}។ សូមទាក់ទងយើងដើម្បីបន្ត។`))
    : t(`Your plan ends in ${dayCount('en', daysLeft)}. Contact us to renew and avoid interruption.`, `គម្រោងរបស់អ្នកនឹងផុតកំណត់ក្នុងរយៈពេល ${dayCount('km', daysLeft)}។ សូមទាក់ទងយើងដើម្បីបន្ត និងជៀសវាងការរំខាន។`)
  return <div role="status" className="admin-subscription-banner" data-tone={ended ? 'danger' : 'warning'}>
    {ended ? <CalendarX2 size={17} aria-hidden /> : <CalendarClock size={17} aria-hidden />}<span>{message}</span>
  </div>
}

export function AdminShell({ children, role, siteUrl, restaurantName = 'Restaurant', subscriptionDaysLeft }: { children: ReactNode; role: Role; siteUrl: string; restaurantName?: string; subscriptionDaysLeft?: number | null }) {
  const pathname = usePathname()
  const { t } = useI18n()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarOverride, setSidebarOverride] = useState<boolean | null>(null)
  const savedCollapsed = useSyncExternalStore(subscribe, getSidebarCollapsed, () => false)
  const collapsed = sidebarOverride ?? savedCollapsed
  const [overrideTheme, setOverrideTheme] = useState<'light' | 'dark' | null>(null)
  const savedTheme = useSyncExternalStore<'light' | 'dark'>(subscribe, getTheme, () => 'dark')
  const theme = overrideTheme ?? savedTheme
  const current = navigationForRole(role).find(link => isAdminRouteActive(pathname, link.href))
  const closeSidebar = useCallback(() => setMobileOpen(false), [])

  // The head script (lib/admin-boot.ts) painted the saved state on <html>; keep it in step with
  // the workspace from here on (toggles, other tabs).
  useEffect(() => {
    document.documentElement.setAttribute('data-admin-theme', theme)
    document.documentElement.setAttribute('data-admin-sidebar', collapsed ? 'collapsed' : 'expanded')
  }, [theme, collapsed])

  function toggleSidebar() {
    const next = !collapsed
    document.documentElement.setAttribute('data-admin-sidebar', next ? 'collapsed' : 'expanded')
    setSidebarOverride(next)
    try {
      localStorage.setItem(ADMIN_SIDEBAR_KEY, next ? 'collapsed' : 'expanded')
      window.dispatchEvent(new Event('admin-sidebar-change'))
    } catch { /* Keep the preference in memory if storage is unavailable. */ }
  }

  function toggleTheme(origin?: Element | null) {
    const next = theme === 'dark' ? 'light' : 'dark'
    switchThemeSmoothly(() => {
      // Change the page synchronously so the transition captures the new theme.
      document.documentElement.setAttribute('data-admin-theme', next)
      flushSync(() => setOverrideTheme(next))
    }, origin)
    try { localStorage.setItem(ADMIN_THEME_KEY, next); window.dispatchEvent(new Event('admin-theme-change')) } catch { /* Use the in-memory preference when storage is unavailable. */ }
  }
  return <div className="admin-workspace" data-theme={theme} data-sidebar={collapsed ? 'collapsed' : 'expanded'}>
    <ToastViewport />
    <a href="#admin-content" className="admin-skip">{t('Skip to content', 'រំលងទៅមាតិកា')}</a>
    <AdminSidebar role={role} restaurantName={restaurantName} pathname={pathname} collapsed={collapsed} onToggleCollapsed={toggleSidebar} mobileOpen={mobileOpen}
      onClose={closeSidebar} />
    <div className="admin-body" inert={mobileOpen}>
      <AdminNavbar title={current ? t(current.label) : t('Admin', 'អ្នកគ្រប់គ្រង')} siteUrl={siteUrl} platform={role === 'super_admin'} theme={theme}
        mobileOpen={mobileOpen} onOpenSidebar={() => setMobileOpen(true)} onToggleTheme={toggleTheme} />
      <SubscriptionBanner daysLeft={subscriptionDaysLeft} />
      <main id="admin-content" tabIndex={-1} className="admin-content">{children}</main>
      <footer className="admin-footer"><span>{role === 'super_admin' ? t('Ordering platform · System owner', 'ប្រព័ន្ធកុម្ម៉ង់ · ម្ចាស់ប្រព័ន្ធ') : t('Shop · Made for the everyday details.', 'ហាង · បង្កើតសម្រាប់ការងារប្រចាំថ្ងៃ។')}</span><span>{role === 'super_admin' ? t('Platform workspace', 'កន្លែងធ្វើការប្រព័ន្ធ') : t('Shop workspace', 'កន្លែងធ្វើការហាង')}</span></footer>
    </div>
  </div>
}
