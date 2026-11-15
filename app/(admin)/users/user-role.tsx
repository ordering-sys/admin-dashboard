'use client'

import { useState } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import type { Role } from '@/lib/roles'
import { StaffRoleSelect, type StaffRole } from '@/components/User/StaffRoleSelect'

export function UserRole({ id, role }: { id: string; role: Role }) {
  const router = useRouter()
  const [value, setValue] = useState<StaffRole>(role === 'chef' ? 'chef' : 'cashier')
  const [busy, setBusy] = useState(false)

  async function update(nextRole: StaffRole) {
    if (nextRole === value) return
    setBusy(true)
    try {
      const response = await fetch('/api/users/role', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, role: nextRole }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not update role')
      setValue(nextRole)
      notify('success', 'Role updated.')
      router.refresh()
    } catch (error) {
      notify('error', error instanceof Error ? error.message : 'Could not update role')
    } finally { setBusy(false) }
  }

  return <StaffRoleSelect value={value} disabled={busy} onChange={nextRole => { if (nextRole !== 'admin') void update(nextRole) }} compact label="Change role" />
}

