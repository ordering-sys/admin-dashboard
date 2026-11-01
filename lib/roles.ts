export type Role = 'super_admin' | 'admin' | 'cashier' | 'chef'

export function normalizeRole(value: unknown): Role | null {
  return isRole(value) ? value : null
}

export function isRole(value: unknown): value is Role {
  return value === 'super_admin' || value === 'admin' || value === 'cashier' || value === 'chef'
}

export function isAdmin(role: Role): boolean {
  return role === 'super_admin' || role === 'admin'
}

export function canAccess(role: Role, path: string): boolean {
  if (path === '/reports' || path.startsWith('/reports/')) return isAdmin(role)
  if (isAdmin(role)) return true
  if (role === 'chef') return path === '/kds' || path.startsWith('/kds/')
  return path === '/dashboard' || path.startsWith('/dashboard/') || path === '/tables' || path.startsWith('/tables/')
}

export function homeForRole(role: Role): string {
  return role === 'chef' ? '/kds' : '/dashboard'
}
