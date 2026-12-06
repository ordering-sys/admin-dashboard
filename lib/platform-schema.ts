// Shared form descriptions contain no database credentials or server dependencies.
import type { Bilingual } from '@/lib/i18n'

export type FormField = { name: string; label: Bilingual; type?: 'text' | 'email' | 'number' | 'date' | 'textarea' | 'select' | 'password'; options?: string[]; required?: boolean; min?: number; max?: number
  /** One line of help under the field. */ hint?: Bilingual
  /** Example text inside an empty field. */ placeholder?: Bilingual
  /** Unit shown at the end of the field, e.g. "days". */ suffix?: Bilingual }
export type FormState = { error?: string; success?: string }

/** Display names for the stored option values (statuses, plan types, priorities). */
const OPTION_LABELS: Record<string, Bilingual> = {
  pending: { en: 'Pending', km: 'កំពុងរង់ចាំ' },
  active: { en: 'Active', km: 'សកម្ម' },
  suspended: { en: 'Suspended', km: 'បានផ្អាក' },
  system: { en: 'System', km: 'ប្រព័ន្ធ' },
  addon: { en: 'Add-on', km: 'សេវាបន្ថែម' },
  one_time: { en: 'One time', km: 'ម្តង' },
  monthly: { en: 'Monthly', km: 'ប្រចាំខែ' },
  yearly: { en: 'Yearly', km: 'ប្រចាំឆ្នាំ' },
  archived: { en: 'Archived', km: 'បានទុកក្នុងបណ្ណសារ' },
  trial: { en: 'Trial', km: 'សាកល្បង' },
  past_due: { en: 'Past due', km: 'ហួសកំណត់' },
  cancelled: { en: 'Cancelled', km: 'បានបោះបង់' },
  normal: { en: 'Normal', km: 'ធម្មតា' },
  high: { en: 'High', km: 'ខ្ពស់' },
  urgent: { en: 'Urgent', km: 'បន្ទាន់' },
  open: { en: 'Open', km: 'បើក' },
  in_progress: { en: 'In progress', km: 'កំពុងដំណើរការ' },
  resolved: { en: 'Resolved', km: 'បានដោះស្រាយ' },
  paused: { en: 'Paused', km: 'បានផ្អាក' },
  enabled: { en: 'Enabled', km: 'បានបើក' },
  disabled: { en: 'Disabled', km: 'បានបិទ' },
}

export function optionLabel(value: string): Bilingual {
  const plain = value.replaceAll('_', ' ')
  return OPTION_LABELS[value] ?? { en: plain, km: plain }
}
