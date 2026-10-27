import { BarChart3, ChefHat, LayoutDashboard, QrCode, Users, Utensils } from 'lucide-react'

export const adminNavigation = [
  { href: '/dashboard', label: 'Overview', description: 'Your café at a glance', group: 'Workspace', icon: LayoutDashboard },
  { href: '/menu', label: 'Menu items', description: 'Dishes, prices & availability', group: 'Operations', icon: Utensils },
  { href: '/tables', label: 'Tables & QR', description: 'Table codes & locations', group: 'Operations', icon: QrCode },
  { href: '/kds', label: 'Kitchen display', description: 'Follow incoming orders', group: 'Operations', icon: ChefHat },
  { href: '/reports', label: 'Sales reports', description: 'Order value & performance', group: 'Management', icon: BarChart3 },
  { href: '/users', label: 'Team members', description: 'Staff accounts & permissions', group: 'Management', icon: Users },
]

export const adminNavigationGroups = ['Workspace', 'Operations', 'Management'] as const

export function isAdminRouteActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}
