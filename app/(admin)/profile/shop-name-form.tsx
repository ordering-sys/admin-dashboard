'use client'

import { useActionState, useEffect } from 'react'
import { Building2, Save } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateShopName } from './actions'
import { useI18n } from '@/components/LanguageProvider'

export function ShopNameForm({ name }: { name: string }) {
  const { t } = useI18n()
  const [state, action, pending] = useActionState(updateShopName, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  return <form action={action} className="profile-form space-y-5">
    <div><label htmlFor="shopName" className="block text-sm font-semibold">{t('Shop name', 'ឈ្មោះហាង')}</label><p id="shop-name-hint" className="mt-1 text-xs leading-5 text-(--text-secondary)">{t('This name appears in your workspace and on your shop website.', 'ឈ្មោះនេះបង្ហាញក្នុងកន្លែងធ្វើការ និងនៅលើគេហទំព័រហាងរបស់អ្នក។')}</p><div className="relative mt-2.5"><Building2 size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-(--text-secondary)" /><input id="shopName" name="shopName" defaultValue={name} required maxLength={200} aria-describedby="shop-name-hint" className="w-full text-sm" /></div></div>
    <div className="border-t border-(--bg-border) pt-5"><button type="submit" disabled={pending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) hover:opacity-90 disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? t('Saving...', 'កំពុងរក្សាទុក...') : t('Save shop name', 'រក្សាទុកឈ្មោះហាង')}</button></div>
  </form>
}
