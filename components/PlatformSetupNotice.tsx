import { getT } from '@/lib/i18n-server'

export async function PlatformSetupNotice() {
  const t = await getT()
  return <div role="alert" className="rounded-xl border border-(--danger) bg-(--bg-card) p-5 text-sm">
    <p className="font-semibold">{t('Platform data is unavailable', 'ទិន្នន័យប្រព័ន្ធមិនអាចប្រើបានទេ')}</p>
    <p className="mt-2 text-(--text-secondary)">{t('Apply database/PLATFORM-SETUP.sql in Supabase and verify the server database configuration. Existing restaurant operations are unchanged.', 'សូមអនុវត្ត database/PLATFORM-SETUP.sql នៅក្នុង Supabase ហើយផ្ទៀងផ្ទាត់ការកំណត់មូលដ្ឋានទិន្នន័យម៉ាស៊ីនមេ។ ប្រតិបត្តិការភោជនីយដ្ឋានដែលមានស្រាប់មិនផ្លាស់ប្តូរទេ។')}</p>
  </div>
}
