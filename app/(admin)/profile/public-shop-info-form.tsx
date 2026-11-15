'use client'

import { useActionState, useEffect } from 'react'
import { Save } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updatePublicShopInfo } from './actions'

type PublicInfo = {
  public_description: string | null
  public_about_quote: string | null
  public_address: string | null
  public_phone: string | null
  public_email: string | null
  public_hours: string | null
}

const fields = [
  { name: 'public_description', label: 'About description', hint: 'Your shop story shown on the About page.', max: 2000, rows: 4 },
  { name: 'public_about_quote', label: 'About feature quote', hint: 'Short message in the About feature panel.', max: 300, rows: 2 },
  { name: 'public_address', label: 'Public address', hint: 'Shown on Contact, Map and in the footer.', max: 500, rows: 2 },
  { name: 'public_phone', label: 'Public phone', hint: 'Guests can tap to call this number.', max: 50, type: 'tel' },
  { name: 'public_email', label: 'Public email', hint: 'Guests can tap to email this address.', max: 254, type: 'email' },
  { name: 'public_hours', label: 'Opening hours', hint: 'Shown on Contact and in the footer.', max: 500, rows: 3 },
] as const

export function PublicShopInfoForm({ info }: { info: PublicInfo }) {
  const [state, action, pending] = useActionState(updatePublicShopInfo, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  return <form action={action} className="profile-form grid gap-6">
    {fields.map(field => <div key={field.name}>
      <label htmlFor={field.name} className="block text-sm font-semibold">{field.label}</label>
      <p id={`${field.name}-hint`} className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{field.hint}</p>
      {'rows' in field ? <textarea id={field.name} name={field.name} defaultValue={info[field.name] ?? ''} maxLength={field.max} rows={field.rows} aria-describedby={`${field.name}-hint`} className="mt-2 w-full rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]" />
        : <input id={field.name} name={field.name} type={field.type} defaultValue={info[field.name] ?? ''} maxLength={field.max} aria-describedby={`${field.name}-hint`} className="mt-2 w-full rounded-xl border border-[var(--bg-border)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]" />}
    </div>)}
    <div className="border-t border-[var(--bg-border)] pt-5"><button type="submit" disabled={pending} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--text-invert)] hover:opacity-90 disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? 'Saving...' : 'Save public information'}</button></div>
  </form>
}
