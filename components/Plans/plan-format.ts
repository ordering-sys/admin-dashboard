import type { Lang } from '@/lib/i18n'

export type Plan = {
  id: string
  name: string
  offering_type: 'system' | 'addon'
  billing_interval: 'monthly' | 'yearly' | 'one_time'
  price: number
  staff_limit: number
  table_limit: number
  features: string
  status: 'active' | 'archived'
  card_style: CardStyle
  accent: Accent
  /** Shops on this plan may set their own guest website colours. */
  custom_colors: boolean
  /** Seasonal template keys shops on this plan may switch on. */
  seasonal_templates: string[]
  /** Subscription records (current or past) that use this plan. */
  subscriptions: number
}

export type CardStyle = 'standard' | 'popular' | 'premium'
/** A card colour as lowercase hex, e.g. '#1e90ff' (stored as-is in platform_plans.accent). */
export type Accent = string

export const CARD_STYLES: { value: CardStyle; en: string; km: string; hint: { en: string; km: string } }[] = [
  { value: 'standard', en: 'Standard', km: 'ធម្មតា', hint: { en: 'Clean, simple card', km: 'កាតសាមញ្ញ ស្អាត' } },
  { value: 'popular', en: 'Most popular', km: 'ពេញនិយមបំផុត', hint: { en: 'Highlighted with a badge', km: 'លេចធ្លោ មានស្លាក' } },
  { value: 'premium', en: 'Premium', km: 'ពិសេស', hint: { en: 'Dark, top-tier look', km: 'ពណ៌ងងឹត កម្រិតខ្ពស់' } },
]

/*
 * Card colours offered in the plan form. To add a colour, add one line here (lowercase hex) —
 * no database change needed: platform_plans.accent stores the hex itself (PLAN-ACCENT-HEX-SETUP.sql).
 */
export const ACCENTS: { value: Accent; en: string; km: string }[] = [
  { value: '#d98a2b', en: 'Amber', km: 'លឿងទុំ' },
  { value: '#119c88', en: 'Teal', km: 'បៃតងខៀវ' },
  { value: '#2f8fdc', en: 'Sky', km: 'ខៀវមេឃ' },
  { value: '#7b5cf0', en: 'Violet', km: 'ស្វាយ' },
  { value: '#de4f78', en: 'Rose', km: 'ផ្កាឈូក' },
  { value: '#5b6675', en: 'Slate', km: 'ប្រផេះ' },
]
export const DEFAULT_ACCENT = ACCENTS[0].value

/** Colours saved before PLAN-ACCENT-HEX-SETUP.sql were names; map them to their hex. */
const LEGACY_ACCENTS: Record<string, string> = { amber: '#d98a2b', teal: '#119c88', sky: '#2f8fdc', violet: '#7b5cf0', rose: '#de4f78', slate: '#5b6675' }

export const isAccent = (value: unknown): value is Accent => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value)
/** Any stored value (hex or legacy name) → a safe hex colour. */
export const toAccent = (value: unknown): Accent => isAccent(value) ? value : (typeof value === 'string' && LEGACY_ACCENTS[value]) || DEFAULT_ACCENT
export const accentHex = (accent: string) => toAccent(accent)
export const isCardStyle = (value: unknown): value is CardStyle => CARD_STYLES.some(entry => entry.value === value)

/*
 * Everything the ordering system offers, for the plan form's checklist. `en` is the exact line saved
 * in platform_plans.features and shown on the public Plans page, so it must match existing plans
 * (database/RECOMMENDED-PLANS.sql) for their boxes to appear ticked. `km` is the admin's label.
 */
export const FEATURE_GROUPS = [
  { key: 'ordering', en: 'Ordering', km: 'ការកុម្ម៉ង់', items: [
    { en: 'QR table ordering with live order tracking', km: 'ការកុម្ម៉ង់តាម QR តុ ជាមួយការតាមដានផ្ទាល់' },
    { en: 'Menu management (photos, options, sugar level)', km: 'គ្រប់គ្រងមុខម្ហូប (រូបភាព ជម្រើស កម្រិតស្ករ)' },
    { en: 'GPS check stops fake orders from outside the shop', km: 'ការពិនិត្យ GPS ការពារការកុម្ម៉ង់ក្លែងក្លាយពីក្រៅហាង' },
    { en: 'Khmer and English', km: 'ភាសាខ្មែរ និងអង់គ្លេស' },
  ] },
  { key: 'operations', en: 'Kitchen & staff', km: 'ផ្ទះបាយ និងបុគ្គលិក', items: [
    { en: 'Kitchen display screen', km: 'អេក្រង់បង្ហាញផ្ទះបាយ' },
    { en: 'Telegram order alerts', km: 'ការជូនដំណឹងការកុម្ម៉ង់តាម Telegram' },
    { en: 'Staff accounts with roles (admin, cashier, chef)', km: 'គណនីបុគ្គលិកតាមតួនាទី (អ្នកគ្រប់គ្រង អ្នកគិតលុយ ចុងភៅ)' },
    { en: 'Sales reports', km: 'របាយការណ៍លក់' },
  ] },
  { key: 'shop', en: 'Shop & website', km: 'ហាង និងគេហទំព័រ', items: [
    { en: 'Your payment QR (e.g. KHQR) printed on receipts', km: 'QR ទូទាត់របស់អ្នក (ឧ. KHQR) បោះពុម្ពលើវិក្កយបត្រ' },
    { en: 'Guest Wi-Fi via QR', km: 'Wi-Fi ភ្ញៀវតាម QR' },
    { en: 'Shop page with about, map, hours and contact', km: 'ទំព័រហាង មានអំពី ផែនទី ម៉ោង និងទំនាក់ទំនង' },
    { en: 'Website themes for festivals and events (Khmer New Year, Water Festival and more)', km: 'រចនាប័ទ្មគេហទំព័រសម្រាប់បុណ្យ និងព្រឹត្តិការណ៍ (ចូលឆ្នាំខ្មែរ បុណ្យអុំទូក និងច្រើនទៀត)' },
  ] },
  { key: 'service', en: 'Done for you', km: 'យើងធ្វើជូន', items: [
    { en: '1 menu update done by us every month', km: 'យើងកែមុខម្ហូបជូន 1 ដងក្នុងមួយខែ' },
    { en: 'Unlimited menu updates done by us', km: 'យើងកែមុខម្ហូបជូនមិនកំណត់' },
    { en: 'Online staff training', km: 'បណ្តុះបណ្តាលបុគ្គលិកតាមអនឡាញ' },
    { en: 'On-site staff training', km: 'បណ្តុះបណ្តាលបុគ្គលិកនៅហាង' },
  ] },
  { key: 'support', en: 'Support', km: 'ជំនួយ', items: [
    { en: 'Telegram support, reply within 24 hours', km: 'ជំនួយតាម Telegram ឆ្លើយក្នុង 24 ម៉ោង' },
    { en: 'Telegram support, same-day reply', km: 'ជំនួយតាម Telegram ឆ្លើយក្នុងថ្ងៃតែមួយ' },
    { en: 'Priority support by Telegram and phone', km: 'ជំនួយអាទិភាពតាម Telegram និងទូរស័ព្ទ' },
    { en: 'On-site help when needed', km: 'ជំនួយនៅហាងពេលត្រូវការ' },
  ] },
] as const

export const CATALOG_FEATURES: readonly string[] = FEATURE_GROUPS.flatMap(group => group.items.map(item => item.en))

const KHMER_FEATURES = new Map<string, string>(FEATURE_GROUPS.flatMap(group => group.items.map(item => [item.en, item.km] as const)))

/** Admin display text for a saved line: Khmer for catalog features when reading in Khmer. */
export const featureLabel = (line: string, lang: Lang) => (lang === 'km' && KHMER_FEATURES.get(line)) || line

/** Older wording of catalog features → current wording, so renamed features stay ticked. */
const RENAMED_FEATURES: Record<string, string> = {
  'Seasonal website themes (Khmer New Year, Water Festival and more)': 'Website themes for festivals and events (Khmer New Year, Water Festival and more)',
}

/** Saved text → lines (trimmed, blanks dropped, renamed features updated). */
export const featureLines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean).map(line => RENAMED_FEATURES[line] ?? line)

/** { amount: "$15", per: "/ month" } — whole dollars without ".00". */
export function priceParts(price: number, interval: string, lang: Lang) {
  const amount = `$${price.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(price) ? 0 : 2, maximumFractionDigits: 2 })}`
  const per = interval === 'monthly' ? (lang === 'km' ? '/ ខែ' : '/ month')
    : interval === 'yearly' ? (lang === 'km' ? '/ ឆ្នាំ' : '/ year')
    : (lang === 'km' ? 'ម្តង' : 'once')
  return { amount, per }
}

/** "$15 / month", "$120 / year", "$50 once". */
export function formatPlanPrice(price: number, interval: string, lang: Lang) {
  const { amount, per } = priceParts(price, interval, lang)
  return `${amount} ${per}`
}

/** Public line for festival themes. On system plans it follows the Themes permissions instead of being ticked by hand. */
export const THEMES_FEATURE = 'Website themes for festivals and events (Khmer New Year, Water Festival and more)'

/** Feature text with one catalog line forced on or off; custom lines first, then catalog order (as FeaturePicker saves). */
export function setFeatureLine(text: string, feature: string, on: boolean) {
  const lines = featureLines(text).filter(line => line !== feature)
  const custom = lines.filter(line => !CATALOG_FEATURES.includes(line))
  const catalog = new Set(lines.filter(line => CATALOG_FEATURES.includes(line)))
  if (on) catalog.add(feature)
  return [...custom, ...CATALOG_FEATURES.filter(line => catalog.has(line))].join('\n')
}
