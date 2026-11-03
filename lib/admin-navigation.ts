import { Bell, ChartNoAxesCombined, ClipboardList, LayoutDashboard, QrCode, Users, Utensils, Building2, CreditCard, Layers, LifeBuoy, ScrollText, Settings, UserRound } from 'lucide-react'
import type { Role } from '@/lib/roles'

export const platformNavigation = [
  { href: '/platform', label: 'Platform overview', description: 'Clients, subscriptions & activity', group: 'Platform', icon: LayoutDashboard },
  { href: '/platform/clients', label: 'Clients & restaurants', description: 'Client accounts & access', group: 'Platform', icon: Building2 },
  { href: '/platform/subscriptions', label: 'Subscriptions & billing', description: 'Plans, trials & billing records', group: 'Business', icon: CreditCard },
  { href: '/platform/plans', label: 'Plans & services', description: 'System builds, pricing & add-ons', group: 'Business', icon: Layers },
  { href: '/platform/support', label: 'Support', description: 'Client requests & resolutions', group: 'Management', icon: LifeBuoy },
  { href: '/platform/audit', label: 'Audit logs', description: 'Platform changes & actors', group: 'Management', icon: ScrollText },
  { href: '/platform/settings', label: 'System settings', description: 'Platform identity & defaults', group: 'Management', icon: Settings },
]

export function navigationForRole(role: Role) {
  return role === 'super_admin' ? platformNavigation : adminNavigation
}

export const adminNavigation = [
  { href: '/dashboard', label: 'Overview', description: 'Your café at a glance', group: 'Workspace', icon: LayoutDashboard },
  { href: '/menu', label: 'Menu items', description: 'Dishes, prices & availability', group: 'Operations', icon: Utensils },
  { href: '/tables', label: 'Tables & QR', description: 'Table codes & locations', group: 'Operations', icon: QrCode },
  { href: '/kds', label: 'Orders', description: 'Follow incoming orders', group: 'Operations', icon: ClipboardList },
  { href: '/users', label: 'Staff members', description: 'Staff accounts & permissions', group: 'Management', icon: Users },
  { href: '/reports', label: 'Reports', description: 'Sales trends & order insights', group: 'Management', icon: ChartNoAxesCombined },
  { href: '/profile', label: 'My profile', description: 'Your account details', group: 'Management', icon: UserRound },
  { href: '/notifications', label: 'Telegram alerts', description: 'Connect your staff chat', group: 'Management', icon: Bell },
]

export const adminNavigationGroups = ['Workspace', 'Operations', 'Management'] as const

export function isAdminRouteActive(pathname: string, href: string) {
  if (href === '/platform') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

