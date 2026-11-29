'use client'

import { useActionState, useEffect, useState } from 'react'
import { ExternalLink, Globe, Link2, Save, Trash2 } from 'lucide-react'
import { notify } from '@/components/Toast'
import { updateCustomDomain } from './actions'
import { useI18n } from '@/components/LanguageProvider'

const CNAME_TARGET = 'cname.vercel-dns.com'
const APEX_IP = '76.76.21.21'

type Mode = 'subdomain' | 'custom'

const inputClass = 'min-h-11 rounded-xl border border-(--bg-border) bg-(--bg-elevated) px-4 py-2 text-sm outline-none focus-visible:border-(--primary)'

export function CustomDomainForm({ domain, subdomain, root }: { domain: string | null; subdomain: string | null; root: string | null }) {
  const { t } = useI18n()
  const [mode, setMode] = useState<Mode>(domain || !root ? 'custom' : 'subdomain')
  const [subValue, setSubValue] = useState(subdomain ?? '')
  const [value, setValue] = useState(domain ?? '')
  const [state, action, pending] = useActionState(updateCustomDomain, { message: '', success: false })
  useEffect(() => { if (state.message) notify(state.success ? 'success' : 'error', state.message) }, [state])
  const isApex = !!domain && domain.split('.').length === 2
  const host = domain ? (isApex ? '@' : domain.split('.')[0]) : ''
  const liveAddress = domain ?? (subdomain && root ? `${subdomain}.${root}` : null)
  const saved = mode === 'subdomain' ? subdomain : domain

  const option = (key: Mode, icon: React.ReactNode, title: string, detail: string) => <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${mode === key ? 'border-(--primary) bg-(--primary-glow)' : 'border-(--bg-border) hover:bg-(--bg-elevated)'}`}>
    <input type="radio" name="mode" value={key} checked={mode === key} onChange={() => setMode(key)} className="mt-1 accent-(--primary)" />
    <span className="grid gap-1"><span className="flex items-center gap-2 text-sm font-semibold">{icon}{title}</span><span className="text-xs text-(--text-secondary)">{detail}</span></span>
  </label>

  return <form action={action} className="grid gap-6">
    {liveAddress && <p className="flex flex-wrap items-center gap-2 text-sm">{t('Your website is live at', 'គេហទំព័ររបស់អ្នកដំណើរការនៅ')}
      <a href={`https://${liveAddress}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono font-semibold text-(--primary) hover:underline">{liveAddress}<ExternalLink size={14} aria-hidden="true" /></a></p>}

    <fieldset className="grid gap-3 sm:grid-cols-2">
      <legend className="mb-2 text-sm font-medium">{t('Address type', 'ប្រភេទអាសយដ្ឋាន')}</legend>
      {root && option('subdomain', <Globe size={16} aria-hidden="true" />, t('Free shop address', 'អាសយដ្ឋានហាងឥតគិតថ្លៃ'), t(`Ready instantly, like kopihouse.${root}. No DNS setup.`, `ប្រើបានភ្លាមៗ ដូចជា kopihouse.${root}។ មិនចាំបាច់រៀបចំ DNS។`))}
      {option('custom', <Link2 size={16} aria-hidden="true" />, t('Your own domain', 'ដែនផ្ទាល់ខ្លួន'), t('Use a domain bought from any registrar, like kopihouse.com.', 'ប្រើដែនដែលទិញពីអ្នកលក់ដែនណាមួយ ដូចជា kopihouse.com។'))}
    </fieldset>

    {mode === 'subdomain' && root ? <label className="grid gap-2">
      <span className="text-sm font-medium">{t('Shop name', 'ឈ្មោះហាង')}</span>
      <div className="flex items-stretch">
        <input name="public_subdomain" value={subValue} onChange={event => setSubValue(event.target.value.toLowerCase())} placeholder="kopihouse" autoComplete="off" spellCheck={false} maxLength={63}
          className={`${inputClass} min-w-0 flex-1 rounded-r-none`} />
        <span className="flex items-center rounded-r-xl border border-l-0 border-(--bg-border) px-3 font-mono text-sm text-(--text-secondary)">.{root}</span>
      </div>
      <span className="text-xs text-(--text-secondary)">{t('Letters, numbers and hyphens only. Saving this replaces any custom domain.', 'អក្សរ លេខ និងសញ្ញា - ប៉ុណ្ណោះ។ ការរក្សាទុកនេះនឹងជំនួសដែនផ្ទាល់ខ្លួន។')}</span>
    </label> : <>
      <label className="grid gap-2">
        <span className="text-sm font-medium">{t('Domain', 'ដែន')}</span>
        <input name="public_custom_domain" value={value} onChange={event => setValue(event.target.value)} placeholder="kopihouse.com" autoComplete="off" spellCheck={false} maxLength={253} className={inputClass} />
        <span className="text-xs text-(--text-secondary)">{t('Buy the domain from any registrar, then enter it here without https://.', 'ទិញដែនពីអ្នកលក់ដែនណាមួយ បន្ទាប់មកបញ្ចូលវានៅទីនេះ ដោយគ្មាន https://។')}</span>
      </label>

      {domain && <div className="grid gap-3 rounded-xl border border-(--bg-border) p-4">
        <p className="text-sm font-medium">{t('Add this DNS record at your registrar', 'បន្ថែមកំណត់ត្រា DNS នេះនៅអ្នកលក់ដែនរបស់អ្នក')}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-(--text-secondary)"><tr><th className="py-1 pr-4">{t('Type', 'ប្រភេទ')}</th><th className="py-1 pr-4">{t('Name', 'ឈ្មោះ')}</th><th className="py-1">{t('Value', 'តម្លៃ')}</th></tr></thead>
            <tbody className="font-mono"><tr><td className="py-1 pr-4">{isApex ? 'A' : 'CNAME'}</td><td className="py-1 pr-4">{host}</td><td className="py-1 select-all">{isApex ? APEX_IP : CNAME_TARGET}</td></tr></tbody>
          </table>
        </div>
        <p className="text-xs text-(--text-secondary)">{t('DNS changes can take up to 48 hours. Your guest website stays available at its usual address meanwhile.', 'ការផ្លាស់ប្តូរ DNS អាចចំណាយពេលរហូតដល់ ៤៨ ម៉ោង។ គេហទំព័រភ្ញៀវរបស់អ្នកនៅតែអាចចូលបាននៅអាសយដ្ឋានធម្មតា។')}</p>
      </div>}
    </>}

    <div className="flex flex-wrap items-center gap-3 border-t border-(--bg-border) pt-5">
      <button type="submit" disabled={pending} className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-(--primary) px-5 py-3 text-sm font-semibold text-(--text-invert) hover:opacity-90 disabled:opacity-60"><Save size={16} aria-hidden="true" />{pending ? t('Saving...', 'កំពុងរក្សាទុក...') : t('Save address', 'រក្សាទុកអាសយដ្ឋាន')}</button>
      {saved && <button type="submit" name="remove" value="1" disabled={pending} onClick={() => mode === 'subdomain' ? setSubValue('') : setValue('')} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-(--bg-border) px-4 py-3 text-sm font-medium text-(--text-secondary) hover:bg-(--bg-elevated)"><Trash2 size={16} aria-hidden="true" />{t('Remove', 'ដកចេញ')}</button>}
    </div>
  </form>
}
