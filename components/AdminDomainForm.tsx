'use client'

import { useActionState, useState } from 'react'
import { ExternalLink, Globe, Link2, Save, Trash2 } from 'lucide-react'
import { setAdminDomain } from '@/app/platform/actions'
import { useI18n } from '@/components/LanguageProvider'

const inputClass = 'min-h-11 rounded-lg border border-(--bg-border) bg-(--bg-surface) px-3 py-2 text-sm outline-none focus-visible:border-(--primary)'

/** Super admin form: give one restaurant its own admin dashboard address. */
export function AdminDomainForm({ restaurantId, domain, root, mainDomain }: { restaurantId: string; domain: string | null; root: string | null; mainDomain: string | null }) {
  const { t } = useI18n()
  const isFree = !!domain && !!root && domain.endsWith(`.${root}`)
  const [mode, setMode] = useState<'subdomain' | 'custom'>(domain && !isFree ? 'custom' : root ? 'subdomain' : 'custom')
  const [state, submit, pending] = useActionState(setAdminDomain.bind(null, restaurantId), {})
  const labels = domain ? domain.split('.') : []
  const isApex = labels.length === 2
  const dnsName = isApex ? '@' : labels.slice(0, labels.length - 2).join('.')

  const option = (key: 'subdomain' | 'custom', icon: React.ReactNode, title: string, detail: string) => <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${mode === key ? 'border-(--primary) bg-(--primary-glow)' : 'border-(--bg-border)'}`}>
    <input type="radio" name="mode" value={key} checked={mode === key} onChange={() => setMode(key)} className="mt-1 accent-(--primary)" />
    <span className="grid gap-1"><span className="flex items-center gap-2 text-sm font-semibold">{icon}{title}</span><span className="text-xs text-(--text-secondary)">{detail}</span></span>
  </label>

  return <form action={submit} className="grid gap-4">
    <p className="text-sm text-(--text-secondary)">{t(`Only this restaurant's staff can sign in at its admin address. Super admins keep using ${mainDomain ?? 'the main admin domain'}.`, `មានតែបុគ្គលិកភោជនីយដ្ឋាននេះប៉ុណ្ណោះដែលអាចចូលនៅអាសយដ្ឋាននេះ។ អ្នកគ្រប់គ្រងកំពូលនៅតែប្រើ ${mainDomain ?? 'ដែនអ្នកគ្រប់គ្រងមេ'}។`)}</p>
    {domain && <p className="flex flex-wrap items-center gap-2 text-sm">{t('Current address', 'អាសយដ្ឋានបច្ចុប្បន្ន')}:
      <a href={`https://${domain}/auth/login`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono font-semibold text-(--primary) hover:underline">{domain}<ExternalLink size={14} aria-hidden="true" /></a></p>}

    <fieldset className="grid gap-2" disabled={pending}>
      {root && option('subdomain', <Globe size={16} aria-hidden="true" />, t('Free admin address', 'អាសយដ្ឋានឥតគិតថ្លៃ'), t(`Like kopihouse.${root}. Works instantly.`, `ដូចជា kopihouse.${root}។ ប្រើបានភ្លាមៗ។`))}
      {option('custom', <Link2 size={16} aria-hidden="true" />, t("Restaurant's own domain", 'ដែនផ្ទាល់របស់ភោជនីយដ្ឋាន'), t('Like admin.kopihouse.com, bought from any registrar.', 'ដូចជា admin.kopihouse.com ទិញពីអ្នកលក់ដែនណាមួយ។'))}
    </fieldset>

    {mode === 'subdomain' && root ? <label className="grid gap-1.5 text-xs font-semibold">{t('Name', 'ឈ្មោះ')}
      <div className="flex">
        <input name="admin_subdomain" defaultValue={isFree ? domain!.slice(0, -root.length - 1) : ''} placeholder="kopihouse" autoComplete="off" spellCheck={false} maxLength={63} className={`${inputClass} min-w-0 flex-1 rounded-r-none`} />
        <span className="flex items-center rounded-r-lg border border-l-0 border-(--bg-border) px-3 font-mono text-xs text-(--text-secondary)">.{root}</span>
      </div>
    </label> : <label className="grid gap-1.5 text-xs font-semibold">{t('Domain', 'ដែន')}
      <input name="admin_custom_domain" defaultValue={domain && !isFree ? domain : ''} placeholder="admin.kopihouse.com" autoComplete="off" spellCheck={false} maxLength={253} className={inputClass} />
    </label>}

    {domain && !isFree && mode === 'custom' && <div className="grid gap-2 rounded-xl border border-(--bg-border) p-3 text-sm">
      <p className="font-medium">{t('The restaurant adds this DNS record at its registrar', 'ភោជនីយដ្ឋានបន្ថែមកំណត់ត្រា DNS នេះនៅអ្នកលក់ដែន')}</p>
      <table className="w-full text-left font-mono text-xs"><thead className="text-(--text-secondary)"><tr><th className="pr-3">{t('Type', 'ប្រភេទ')}</th><th className="pr-3">{t('Name', 'ឈ្មោះ')}</th><th>{t('Value', 'តម្លៃ')}</th></tr></thead>
        <tbody><tr><td className="pr-3">{isApex ? 'A' : 'CNAME'}</td><td className="pr-3">{dnsName}</td><td className="select-all">{isApex ? '76.76.21.21' : 'cname.vercel-dns.com'}</td></tr></tbody></table>
    </div>}

    {state.error && <p role="alert" className="text-sm text-(--danger,#dc2626)">{state.error}</p>}
    {state.success && <p role="status" className="text-sm text-(--success,#16a34a)">{state.success}</p>}

    <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={pending} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-(--primary) px-4 text-sm font-semibold text-(--text-invert) disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? t('Saving...', 'កំពុងរក្សាទុក...') : t('Save address', 'រក្សាទុកអាសយដ្ឋាន')}</button>
      {domain && <button type="submit" name="remove" value="1" disabled={pending} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-(--bg-border) px-4 text-sm text-(--text-secondary)"><Trash2 size={16} aria-hidden="true" />{t('Remove', 'ដកចេញ')}</button>}
    </div>
  </form>
}
