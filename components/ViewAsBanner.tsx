import { Eye, LogOut } from 'lucide-react'
import { getT } from '@/lib/i18n-server'
import { stopViewAsShop } from '@/app/platform/session-actions'

/** Shown across the shop admin while the super admin is viewing it (lib/view-as.ts). */
export async function ViewAsBanner({ shopName }: { shopName: string }) {
  const t = await getT()
  return <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-(--primary)/40 bg-(--primary-glow) px-4 py-3 text-sm">
    <Eye size={18} aria-hidden className="shrink-0 text-(--primary)" />
    <p className="min-w-0 flex-1"><strong>{t(`Viewing ${shopName} as its owner`, `កំពុងមើល ${shopName} ជាម្ចាស់ហាង`)}</strong>{' · '}{t('Read-only: changes are refused. Ends after one hour.', 'មើលតែប៉ុណ្ណោះ៖ ការផ្លាស់ប្តូរត្រូវបានបដិសេធ។ បញ្ចប់បន្ទាប់ពីមួយម៉ោង។')}</p>
    <form action={stopViewAsShop}><button type="submit" className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-(--primary) px-3 font-semibold text-white"><LogOut size={15} aria-hidden />{t('Exit to platform', 'ត្រឡប់ទៅវេទិកា')}</button></form>
  </div>
}
