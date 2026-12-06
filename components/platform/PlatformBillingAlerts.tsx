import Link from 'next/link'
import { AlertTriangle, KeyRound } from 'lucide-react'
import { createAdminClient } from '@/lib/supabase/admin'
import { getT } from '@/lib/i18n-server'
import { bakongTokenStatus } from '@/lib/bakong/server'

/**
 * Shown above every super admin page, only when something needs doing: KHQR payments waiting
 * for a person, and a Bakong token that is about to expire (payments stop confirming then).
 * Quiet when the payments table doesn't exist yet or Bakong isn't set up.
 */
export async function PlatformBillingAlerts() {
  const t = await getT()
  const token = bakongTokenStatus()
  const { count, error } = await createAdminClient().from('platform_payments').select('id', { count: 'exact', head: true })
    .is('resolved_at', null).or('status.eq.failed,and(status.eq.paid,note.not.is.null)')
  const waiting = error ? 0 : count ?? 0
  const tokenAlert = token && (token.level === 'soon' || token.level === 'expired' || token.level === 'unknown')
  if (!waiting && !tokenAlert) return null

  const box = 'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border p-4 text-sm'
  return <div className="mb-6 grid gap-3">
    {waiting > 0 && <div role="status" className={`${box} border-(--danger)/40 bg-(--danger)/5`}>
      <AlertTriangle size={18} className="shrink-0 text-(--danger)" aria-hidden />
      <p className="min-w-0 flex-1 font-semibold">{waiting === 1
        ? t('1 KHQR payment needs your attention.', 'ការបង់ប្រាក់ KHQR ១ ត្រូវការការយកចិត្តទុកដាក់របស់អ្នក។')
        : t(`${waiting} KHQR payments need your attention.`, `ការបង់ប្រាក់ KHQR ${waiting} ត្រូវការការយកចិត្តទុកដាក់របស់អ្នក។`)}</p>
      <Link href="/platform/payments" className="inline-flex min-h-10 items-center rounded-lg bg-(--primary) px-4 text-xs font-semibold text-(--text-invert)">{t('Review payments', 'ពិនិត្យការបង់ប្រាក់')}</Link>
    </div>}
    {tokenAlert && <div role="status" className={`${box} ${token.level === 'soon' ? 'border-(--primary)/40 bg-(--primary-glow)' : 'border-(--danger)/40 bg-(--danger)/5'}`}>
      <KeyRound size={18} className={`shrink-0 ${token.level === 'soon' ? 'text-(--primary)' : 'text-(--danger)'}`} aria-hidden />
      <p className="min-w-0 flex-1 leading-6">
        <strong className="font-semibold">{token.level === 'expired'
          ? t('The Bakong token has expired: KHQR payments can’t be confirmed.', 'Bakong token បានផុតកំណត់៖ មិនអាចបញ្ជាក់ការបង់ប្រាក់ KHQR បានទេ។')
          : token.level === 'unknown'
            ? t('The Bakong token has no expiry date we can read.', 'Bakong token គ្មានកាលបរិច្ឆេទផុតកំណត់ដែលយើងអាចអានបានទេ។')
            : token.days === 0
              ? t('The Bakong token expires today.', 'Bakong token ផុតកំណត់ថ្ងៃនេះ។')
              : t(`The Bakong token expires in ${token.days} day${token.days === 1 ? '' : 's'}.`, `Bakong token ផុតកំណត់ក្នុងរយៈពេល ${token.days} ថ្ងៃ។`)}</strong>{' '}
        {t('Get a new token at api-bakong.nbc.gov.kh, set it as BAKONG_TOKEN on the server, and restart the app.', 'សូមយក token ថ្មីនៅ api-bakong.nbc.gov.kh កំណត់វាជា BAKONG_TOKEN នៅលើម៉ាស៊ីនមេ ហើយចាប់ផ្តើមកម្មវិធីឡើងវិញ។')}
      </p>
    </div>}
  </div>
}
