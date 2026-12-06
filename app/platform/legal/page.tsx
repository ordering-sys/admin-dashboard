import Link from 'next/link'
import { ExternalLink, FileText } from 'lucide-react'
import { requirePlatformStaff } from '@/lib/platform'
import { createAdminClient } from '@/lib/supabase/admin'
import { getLang, getT } from '@/lib/i18n-server'
import { formatCambodiaDateTime } from '@/lib/calendar'
import { legalUrls } from '@/lib/legal-links'
import { parseLegalContent, type LegalKind } from '@/lib/legal-doc'
import { LegalEditor, type LegalHistoryRow } from '@/components/platform/LegalEditor'

/**
 * Super admin: edit the Terms & Conditions and the Privacy Policy shown on the public website.
 * Each publish is a new numbered version; older versions stay in the history and can be restored.
 */
export default async function PlatformLegalPage({ searchParams }: { searchParams: Promise<{ doc?: string }> }) {
  await requirePlatformStaff()
  const [t, lang, params] = await Promise.all([getT(), getLang(), searchParams])
  const kind: LegalKind = params.doc === 'privacy' ? 'privacy' : 'terms'
  const { data, error } = await createAdminClient().from('platform_legal_documents')
    .select('id, version, content, change_note, published_at, published_by_email')
    .eq('doc', kind).order('version', { ascending: false }).limit(50)
  const rows = data ?? []
  const latest = rows[0]
  const parsed = latest ? parseLegalContent(latest.content) : null
  const history: LegalHistoryRow[] = rows.map(row => ({
    id: String(row.id), version: Number(row.version), note: String(row.change_note ?? ''),
    publishedAt: formatCambodiaDateTime(String(row.published_at), lang), by: row.published_by_email ? String(row.published_by_email) : null,
  }))
  const urls = legalUrls(process.env.NEXT_PUBLIC_SITE_URL)
  const liveUrl = urls ? urls[kind] : null
  const tabs: { kind: LegalKind; label: string }[] = [
    { kind: 'terms', label: t('Terms & Conditions', 'លក្ខខណ្ឌប្រើប្រាស់') },
    { kind: 'privacy', label: t('Privacy Policy', 'គោលការណ៍ឯកជនភាព') },
  ]

  return <div className="mx-auto grid w-full min-w-0 max-w-5xl grid-cols-[minmax(0,1fr)] gap-6 text-(--text-primary)">
    <header>
      <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight"><FileText size={26} className="text-(--primary)" aria-hidden />{t('Legal pages', 'ទំព័រច្បាប់')}</h1>
      <p className="mt-2 text-sm text-(--text-secondary)">{t('Edit the Terms & Conditions and the Privacy Policy on the public website. Each publish becomes a new version with its date; older versions stay in the history.', 'កែលក្ខខណ្ឌប្រើប្រាស់ និងគោលការណ៍ឯកជនភាព នៅលើគេហទំព័រសាធារណៈ។ ការផ្សព្វផ្សាយនីមួយៗក្លាយជាកំណែថ្មី ដោយមានកាលបរិច្ឆេទ ហើយកំណែចាស់ៗនៅតែមានក្នុងប្រវត្តិ។')}</p>
    </header>

    <nav aria-label={t('Legal pages', 'ទំព័រច្បាប់')} className="flex flex-wrap items-center gap-3">
      <div className="grid w-full grid-cols-2 rounded-xl border border-(--bg-border) bg-(--bg-card) p-1 sm:inline-grid sm:w-auto">
        {tabs.map(tab => <Link key={tab.kind} href={`/platform/legal?doc=${tab.kind}`} aria-current={tab.kind === kind ? 'page' : undefined}
          className={`inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-center text-sm sm:px-4 font-semibold transition-colors ${tab.kind === kind ? 'bg-(--primary) text-(--text-invert) shadow-sm' : 'text-(--text-secondary) hover:text-(--text-primary)'}`}>{tab.label}</Link>)}
      </div>
      {liveUrl && <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 sm:ml-auto items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-(--primary) hover:bg-(--bg-hover)">{t('View on website', 'មើលនៅលើគេហទំព័រ')}<ExternalLink size={15} aria-hidden /><span className="sr-only">{t(' (opens in a new tab)', ' (បើកក្នុងផ្ទាំងថ្មី)')}</span></a>}
    </nav>

    {error ? <p role="alert" className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 text-sm leading-6">{t('Apply database/LEGAL-PAGES-SETUP.sql in Supabase to edit these pages. Until then the website shows its built-in text.', 'សូមអនុវត្ត database/LEGAL-PAGES-SETUP.sql នៅក្នុង Supabase ដើម្បីកែទំព័រទាំងនេះ។ រហូតដល់ពេលនោះ គេហទំព័របង្ហាញអត្ថបទដែលមានស្រាប់។')}</p>
      : !latest || !parsed?.ok ? <p role="alert" className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 text-sm leading-6">{t('No version of this page was found. Run database/LEGAL-PAGES-SETUP.sql again: it adds version 1 from the website text.', 'រកមិនឃើញកំណែនៃទំព័រនេះទេ។ សូមដំណើរការ database/LEGAL-PAGES-SETUP.sql ម្តងទៀត៖ វាបន្ថែមកំណែទី ១ ពីអត្ថបទគេហទំព័រ។')}</p>
      : <LegalEditor key={`${kind}-${latest.version}`} kind={kind} version={Number(latest.version)} initial={parsed.value} history={history} />}
  </div>
}
