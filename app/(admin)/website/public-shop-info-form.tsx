'use client'

import { useActionState, useEffect } from 'react'
import { Save } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updatePublicShopInfo } from './actions'
import { useI18n } from '@/components/LanguageProvider'

type PublicInfo = {
  public_description: string | null
  public_about_quote: string | null
  public_address: string | null
  public_phone: string | null
  public_email: string | null
  public_hours: string | null
}

const fields = [
  { name: 'public_description', label: { en: 'About description', km: 'ការពិពណ៌នាអំពីយើង' }, hint: { en: 'Your shop story shown on the About page.', km: 'រឿងរ៉ាវហាងរបស់អ្នក ដែលបង្ហាញនៅទំព័រអំពីយើង។' }, max: 2000, rows: 4 },
  { name: 'public_about_quote', label: { en: 'About feature quote', km: 'សម្រង់អំពីយើង' }, hint: { en: 'Short message in the About feature panel.', km: 'សារខ្លីនៅក្នុងផ្ទាំងពិសេសអំពីយើង។' }, max: 300, rows: 2 },
  { name: 'public_address', label: { en: 'Public address', km: 'អាសយដ្ឋានសាធារណៈ' }, hint: { en: 'Shown on Contact, Map and in the footer.', km: 'បង្ហាញនៅទំព័រទំនាក់ទំនង ផែនទី និងផ្នែកខាងក្រោម។' }, max: 500, rows: 2 },
  { name: 'public_phone', label: { en: 'Public phone', km: 'លេខទូរស័ព្ទសាធារណៈ' }, hint: { en: 'Guests can tap to call this number.', km: 'ភ្ញៀវអាចចុចដើម្បីហៅលេខនេះ។' }, max: 50, type: 'tel' },
  { name: 'public_email', label: { en: 'Public email', km: 'អ៊ីមែលសាធារណៈ' }, hint: { en: 'Guests can tap to email this address.', km: 'ភ្ញៀវអាចចុចដើម្បីផ្ញើអ៊ីមែលទៅអាសយដ្ឋាននេះ។' }, max: 254, type: 'email' },
  { name: 'public_hours', label: { en: 'Opening hours', km: 'ម៉ោងបើក' }, hint: { en: 'Shown on Contact and in the footer.', km: 'បង្ហាញនៅទំព័រទំនាក់ទំនង និងផ្នែកខាងក្រោម។' }, max: 500, rows: 3 },
] as const

export function PublicShopInfoForm({ info }: { info: PublicInfo }) {
  const { t } = useI18n()
  const [state, action, pending] = useActionState(updatePublicShopInfo, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  return <form action={action} className="profile-form grid gap-6">
    {fields.map(field => <div key={field.name}>
      <label htmlFor={field.name} className="block text-sm font-semibold">{t(field.label)}</label>
      <p id={`${field.name}-hint`} className="mt-1 text-xs leading-5 text-(--text-secondary)">{t(field.hint)}</p>
      {'rows' in field ? <textarea id={field.name} name={field.name} defaultValue={info[field.name] ?? ''} maxLength={field.max} rows={field.rows} aria-describedby={`${field.name}-hint`} className="mt-2 w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) px-4 py-3 text-sm text-(--text-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)" />
        : <input id={field.name} name={field.name} type={field.type} defaultValue={info[field.name] ?? ''} maxLength={field.max} aria-describedby={`${field.name}-hint`} className="mt-2 w-full rounded-xl border border-(--bg-border) bg-(--bg-surface) px-4 py-3 text-sm text-(--text-primary) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary)" />}
    </div>)}
    <div className="border-t border-(--bg-border) pt-5"><button type="submit" disabled={pending} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) hover:opacity-90 disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? t('Saving...', 'កំពុងរក្សាទុក...') : t('Save public information', 'រក្សាទុកព័ត៌មានសាធារណៈ')}</button></div>
  </form>
}
