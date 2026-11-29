import { requirePlatformOwner } from '@/lib/platform'
import { getFeatureStatuses } from '@/lib/feature-status'
import { getT } from '@/lib/i18n-server'
import { SEASONAL_TEMPLATES } from '@/lib/seasonal-templates'
import { PERK_CUSTOM_COLORS, templatePerk } from '@/lib/perks'
import { FeatureStatusBoard } from '@/components/FeatureStatusBoard'

/** Super admin: switch custom colours and each theme available / maintenance / coming soon / hidden. */
export default async function PlatformThemesPage() {
  await requirePlatformOwner()
  const t = await getT()
  const statuses = await getFeatureStatuses()
  const features = [
    { key: PERK_CUSTOM_COLORS, kind: 'colors' as const, label: { en: 'Custom colours', km: 'ពណ៌ផ្ទាល់ខ្លួន' }, detail: { en: 'The Colors tab on each shop’s Guest website page.', km: 'ផ្ទាំងពណ៌នៅលើទំព័រគេហទំព័រភ្ញៀវរបស់ហាងនីមួយៗ។' }, colors: ['#d98a2b', '#119c88', '#7b5cf0'] },
    ...SEASONAL_TEMPLATES.map(template => ({ key: templatePerk(template.key), kind: 'theme' as const, label: template.label, detail: template.detail, colors: [template.accent, template.secondary] })),
  ].map(feature => ({ ...feature, status: statuses.get(feature.key) }))

  return <div className="grid gap-7">
    <header>
      <span className="admin-eyebrow">{t('SYSTEM OWNER', 'ម្ចាស់ប្រព័ន្ធ')}</span>
      <h1 className="mt-3 text-3xl font-semibold">{t('Themes & features', 'រចនាប័ទ្ម និងមុខងារ')}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-(--text-secondary)">{t('Turn guest website features on or off for every shop at once. This works on top of plans: plans decide who may use a feature, this decides whether it is open at all.', 'បើក ឬបិទមុខងារគេហទំព័រភ្ញៀវសម្រាប់ហាងទាំងអស់ក្នុងពេលតែមួយ។ វាដំណើរការលើសពីគម្រោង៖ គម្រោងកំណត់ថាអ្នកណាអាចប្រើមុខងារ ហើយនេះកំណត់ថាវាបើកឬអត់។')}</p>
    </header>
    {!statuses.ready && <p role="alert" className="rounded-2xl border border-(--bg-border) bg-(--bg-card) p-5 text-sm leading-6">{t('Apply database/FEATURE-STATUS-SETUP.sql in Supabase to use this page. Until then every feature is available.', 'សូមអនុវត្ត database/FEATURE-STATUS-SETUP.sql នៅក្នុង Supabase ដើម្បីប្រើទំព័រនេះ។ រហូតដល់ពេលនោះ មុខងារទាំងអស់អាចប្រើបាន។')}</p>}
    <FeatureStatusBoard features={features} disabled={!statuses.ready} />
  </div>
}
