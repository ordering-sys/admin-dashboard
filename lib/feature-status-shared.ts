/*
 * Platform-wide status of a guest website feature (custom colours, each theme), set by the super
 * admin in /platform/themes. Keys are the same names plans use (lib/perks.ts). Client-safe.
 */
import type { Bilingual } from '@/lib/i18n'

export const FEATURE_STATUSES = ['available', 'maintenance', 'development', 'hidden'] as const
export type FeatureStatus = (typeof FEATURE_STATUSES)[number]
export const isFeatureStatus = (value: unknown): value is FeatureStatus => typeof value === 'string' && (FEATURE_STATUSES as readonly string[]).includes(value)

/** What each status means, for the super admin. */
export const STATUS_LABELS: Record<FeatureStatus, { label: Bilingual; hint: Bilingual }> = {
  available: { label: { en: 'Available', km: 'អាចប្រើបាន' }, hint: { en: 'Works normally for shops whose plan includes it.', km: 'ដំណើរការធម្មតាសម្រាប់ហាងដែលគម្រោងរួមបញ្ចូលវា។' } },
  maintenance: { label: { en: 'Maintenance', km: 'កំពុងថែទាំ' }, hint: { en: 'Shown with “Under maintenance”; nobody can use it.', km: 'បង្ហាញជា “កំពុងថែទាំ” គ្មាននរណាអាចប្រើបានទេ។' } },
  development: { label: { en: 'Coming soon', km: 'ឆាប់ៗនេះ' }, hint: { en: 'Shown with “Coming soon”; not usable yet.', km: 'បង្ហាញជា “ឆាប់ៗនេះ” មិនទាន់អាចប្រើបានទេ។' } },
  hidden: { label: { en: 'Hidden', km: 'លាក់' }, hint: { en: 'Shops don’t see it at all.', km: 'ហាងមិនឃើញវាទាល់តែសោះ។' } },
}

/** The label a shop sees on a feature that is not available. */
export const SHOP_STATUS_BADGE: Record<Exclude<FeatureStatus, 'available' | 'hidden'>, Bilingual> = {
  maintenance: { en: 'Under maintenance', km: 'កំពុងថែទាំ' },
  development: { en: 'Coming soon', km: 'ឆាប់ៗនេះ' },
}
