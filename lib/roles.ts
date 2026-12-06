import type { Bilingual } from '@/lib/i18n'

export type Role = 'super_admin' | 'admin' | 'cashier' | 'chef'

export const ROLE_LABELS: Record<Role, Bilingual> = {
  super_admin: { en: 'Super admin', km: 'អ្នកគ្រប់គ្រងប្រព័ន្ធ' },
  admin: { en: 'Admin', km: 'អ្នកគ្រប់គ្រង' },
  cashier: { en: 'Cashier', km: 'អ្នកគិតលុយ' },
  chef: { en: 'Chef', km: 'ចុងភៅ' },
}

export function normalizeRole(value: unknown): Role | null {
  return isRole(value) ? value : null
}

export function isRole(value: unknown): value is Role {
  return value === 'super_admin' || value === 'admin' || value === 'cashier' || value === 'chef'
}

export function isAdmin(role: Role): boolean {
  return role === 'admin'
}

export function canAccess(role: Role, path: string): boolean {
  if (path === '/platform' || path.startsWith('/platform/')) return role === 'super_admin'
  if (role === 'super_admin') return false
  if (isAdmin(role)) return ['/dashboard', '/menu', '/tables', '/kds', '/reports', '/users', '/notifications', '/profile', '/website', '/help'].some(route => path === route || path.startsWith(`${route}/`))
  if (role === 'chef') return path === '/kds' || path.startsWith('/kds/')
  return ['/dashboard', '/tables', '/kds'].some(route => path === route || path.startsWith(route + '/'))
}

export function homeForRole(role: Role): string {
  return role === 'super_admin' ? '/platform' : role === 'chef' ? '/kds' : '/dashboard'
}

