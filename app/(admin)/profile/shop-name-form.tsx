'use client'

import { useActionState, useEffect } from 'react'
import { Building2, Save } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateShopName } from './actions'

export function ShopNameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(updateShopName, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  return <form action={action} className="profile-form space-y-5">
    <div><label htmlFor="shopName" className="block text-sm font-semibold">Shop name</label><p id="shop-name-hint" className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">This name appears in your workspace and on your shop website.</p><div className="relative mt-2.5"><Building2 size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" /><input id="shopName" name="shopName" defaultValue={name} required maxLength={200} aria-describedby="shop-name-hint" className="w-full text-sm" /></div></div>
    <div className="border-t border-[var(--bg-border)] pt-5"><button type="submit" disabled={pending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] hover:opacity-90 disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? 'Saving...' : 'Save shop name'}</button></div>
  </form>
}
