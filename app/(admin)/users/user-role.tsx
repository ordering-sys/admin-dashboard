'use client'

import { useState } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import type { Role } from '@/lib/roles'

export function UserRole({ id, role }: { id: string; role: Role }) {
  const router = useRouter()
  const [value, setValue] = useState(role)
  const [busy, setBusy] = useState(false)

  async function update(nextRole: Role) {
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

  return <div className="flex items-center gap-2"><label className="sr-only" htmlFor={`role-${id}`}>Change role</label><select id={`role-${id}`} value={value} disabled={busy} onChange={event => update(event.target.value as Role)} className="max-w-28 rounded-lg border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-2 py-2 text-xs text-[var(--text-primary)]"><option value="cashier">Cashier</option><option value="chef">Chef</option></select></div>
}

