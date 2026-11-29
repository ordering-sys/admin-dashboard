'use client'

import { useState } from 'react'
import { notify } from '@/components/Toast'
import { useRouter } from 'next/navigation'
import type { Role } from '@/lib/roles'
import { StaffRoleSelect, type StaffRole } from '@/components/User/StaffRoleSelect'
import { useI18n } from '@/components/LanguageProvider'

export function UserRole({ id, role }: { id: string; role: Role }) {
  const router = useRouter()
  const { t } = useI18n()
  const failed = t('Could not update role', 'មិនអាចធ្វើបច្ចុប្បន្នភាពតួនាទីបានទេ')
  const [value, setValue] = useState<StaffRole>(role === 'chef' ? 'chef' : 'cashier')
  const [busy, setBusy] = useState(false)

  async function update(nextRole: StaffRole) {
    if (nextRole === value) return
    setBusy(true)
    try {
      const response = await fetch('/api/users/role', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, role: nextRole }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || failed)
      setValue(nextRole)
      notify('success', t('Role updated.', 'បានធ្វើបច្ចុប្បន្នភាពតួនាទី។'))
      router.refresh()
    } catch (error) {
      notify('error', error instanceof Error ? error.message : failed)
    } finally { setBusy(false) }
  }

  return <StaffRoleSelect value={value} disabled={busy} onChange={nextRole => { if (nextRole !== 'admin') void update(nextRole) }} compact label={t('Change role', 'ប្តូរតួនាទី')} />
}

