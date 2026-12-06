/*
 * Every rate limit the super admin can change in /platform/rate-limits. Client-safe.
 *
 * The defaults here are used until the super admin saves a change (platform_rate_limits).
 * owner-website/lib/rate-limit.ts has the same guest keys and defaults: change both together.
 * min/max keep a setting from locking everyone out or switching protection off by accident.
 */
import type { Bilingual } from '@/lib/i18n'

export type RateLimitGroup = 'sign_in' | 'guest'
export type RateLimitRule = {
  key: string
  group: RateLimitGroup
  label: Bilingual
  /** What it stops, in one sentence. */
  detail: Bilingual
  defaultLimit: number
  defaultWindow: number // seconds
  min: number
  max: number
}

const MINUTE = 60
const HOUR = 3600

export const RATE_LIMIT_RULES: readonly RateLimitRule[] = [
  {
    key: 'login_email_device', group: 'sign_in', defaultLimit: 5, defaultWindow: 15 * MINUTE, min: 3, max: 50,
    label: { en: 'Same email, same device or network', km: 'អ៊ីមែលដដែល ឧបករណ៍ ឬបណ្តាញដដែល' },
    detail: { en: 'Wrong passwords for one account on one phone, computer or network. The only rule that can block someone on a device they’ve signed in on before, and only for their own mistakes.', km: 'ពាក្យសម្ងាត់ខុសសម្រាប់គណនីមួយនៅលើទូរស័ព្ទ កុំព្យូទ័រ ឬបណ្តាញមួយ។ ជាច្បាប់តែមួយគត់ដែលអាចរារាំងនរណាម្នាក់នៅលើឧបករណ៍ដែលពួកគេធ្លាប់ចូល ហើយមានតែកំហុសរបស់ពួកគេផ្ទាល់ប៉ុណ្ណោះ។' },
  },
  {
    key: 'login_email', group: 'sign_in', defaultLimit: 20, defaultWindow: HOUR, min: 5, max: 500,
    label: { en: 'Same email, anywhere', km: 'អ៊ីមែលដដែល ពីកន្លែងណាក៏ដោយ' },
    detail: { en: 'Stops many devices guessing one account’s password. Never blocks the owner on a phone, computer or network they’ve signed in on before.', km: 'រារាំងឧបករណ៍ច្រើនពីការទាយពាក្យសម្ងាត់គណនីមួយ។ មិនរារាំងម្ចាស់គណនីនៅលើទូរស័ព្ទ កុំព្យូទ័រ ឬបណ្តាញដែលពួកគេធ្លាប់ចូលទេ។' },
  },
  {
    key: 'login_network', group: 'sign_in', defaultLimit: 30, defaultWindow: 15 * MINUTE, min: 10, max: 1000,
    label: { en: 'Same network, any email', km: 'បណ្តាញដដែល អ៊ីមែលណាក៏ដោយ' },
    detail: { en: 'Stops one network trying many accounts. Never blocks staff on a phone or computer they’ve signed in on before, or on a Wi-Fi they’ve used before.', km: 'រារាំងបណ្តាញមួយពីការសាកល្បងគណនីច្រើន។ មិនរារាំងបុគ្គលិកនៅលើទូរស័ព្ទ ឬកុំព្យូទ័រដែលពួកគេធ្លាប់ចូល ឬនៅលើ Wi-Fi ដែលពួកគេធ្លាប់ប្រើទេ។' },
  },
  {
    key: 'guest_order_table', group: 'guest', defaultLimit: 6, defaultWindow: MINUTE, min: 2, max: 100,
    label: { en: 'Orders from one table', km: 'ការកម្មង់ពីតុមួយ' },
    detail: { en: 'Stops one table sending a flood of orders.', km: 'រារាំងតុមួយពីការផ្ញើការកម្មង់ច្រើនពេក។' },
  },
  {
    key: 'guest_order_network', group: 'guest', defaultLimit: 60, defaultWindow: MINUTE, min: 10, max: 1000,
    label: { en: 'Orders from one network', km: 'ការកម្មង់ពីបណ្តាញមួយ' },
    detail: { en: 'Every guest on the shop’s Wi-Fi counts together, so keep this high.', km: 'ភ្ញៀវទាំងអស់នៅលើ Wi-Fi របស់ហាងត្រូវបានរាប់រួមគ្នា ដូច្នេះសូមរក្សាវាឱ្យខ្ពស់។' },
  },
  {
    key: 'guest_waiter_order', group: 'guest', defaultLimit: 2, defaultWindow: MINUTE, min: 1, max: 20,
    label: { en: 'Waiter calls for one order', km: 'ការហៅអ្នករត់តុសម្រាប់ការកម្មង់មួយ' },
    detail: { en: 'Stops repeated “call waiter” taps from one order.', km: 'រារាំងការចុច “ហៅអ្នករត់តុ” ម្តងហើយម្តងទៀតពីការកម្មង់មួយ។' },
  },
  {
    key: 'guest_waiter_network', group: 'guest', defaultLimit: 40, defaultWindow: MINUTE, min: 10, max: 500,
    label: { en: 'Waiter calls from one network', km: 'ការហៅអ្នករត់តុពីបណ្តាញមួយ' },
    detail: { en: 'Every guest on the shop’s Wi-Fi counts together, so keep this high.', km: 'ភ្ញៀវទាំងអស់នៅលើ Wi-Fi របស់ហាងត្រូវបានរាប់រួមគ្នា ដូច្នេះសូមរក្សាវាឱ្យខ្ពស់។' },
  },
  {
    key: 'guest_table_check', group: 'guest', defaultLimit: 120, defaultWindow: MINUTE, min: 20, max: 1000,
    label: { en: 'Table QR & Wi-Fi checks', km: 'ការពិនិត្យ QR តុ និង Wi-Fi' },
    detail: { en: 'Stops guessing table codes or reading the Wi-Fi password. Counts every guest on one network together.', km: 'រារាំងការទាយលេខកូដតុ ឬការអានពាក្យសម្ងាត់ Wi-Fi។ រាប់ភ្ញៀវទាំងអស់នៅលើបណ្តាញមួយរួមគ្នា។' },
  },
  {
    key: 'guest_menu', group: 'guest', defaultLimit: 300, defaultWindow: MINUTE, min: 60, max: 5000,
    label: { en: 'Menu loads', km: 'ការផ្ទុកម៉ឺនុយ' },
    detail: { en: 'Stops bots copying the menu over and over. Counts every guest on one network together.', km: 'រារាំងបូតពីការចម្លងម៉ឺនុយម្តងហើយម្តងទៀត។ រាប់ភ្ញៀវទាំងអស់នៅលើបណ្តាញមួយរួមគ្នា។' },
  },
  {
    key: 'guest_tracking', group: 'guest', defaultLimit: 1200, defaultWindow: MINUTE, min: 240, max: 10000,
    label: { en: 'Order tracking checks', km: 'ការពិនិត្យតាមដានការកម្មង់' },
    detail: { en: 'Each guest’s tracking page checks about 12 times a minute, so 1,200 covers about 100 guests on one Wi-Fi.', km: 'ទំព័រតាមដានរបស់ភ្ញៀវម្នាក់ៗពិនិត្យប្រហែល 12 ដងក្នុងមួយនាទី ដូច្នេះ 1,200 គ្របដណ្តប់ភ្ញៀវប្រហែល 100 នាក់នៅលើ Wi-Fi មួយ។' },
  },
]

export const RATE_LIMIT_KEYS: readonly string[] = RATE_LIMIT_RULES.map(rule => rule.key)
export const rateLimitRule = (key: string) => RATE_LIMIT_RULES.find(rule => rule.key === key)

/** The windows the super admin can choose, in seconds. */
export const WINDOW_CHOICES: readonly number[] = [MINUTE, 5 * MINUTE, 10 * MINUTE, 15 * MINUTE, 30 * MINUTE, HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR]

/** "1 minute", "15 minutes", "1 hour", "24 hours". */
export function windowLabel(seconds: number): Bilingual {
  if (seconds % HOUR === 0) {
    const hours = seconds / HOUR
    return { en: hours === 1 ? '1 hour' : `${hours} hours`, km: `${hours} ម៉ោង` }
  }
  const minutes = Math.round(seconds / MINUTE)
  return { en: minutes === 1 ? '1 minute' : `${minutes} minutes`, km: `${minutes} នាទី` }
}

export type RateLimitValue = { limit: number; windowSeconds: number; enabled: boolean }

/** Problems with a value, or null when it can be saved. */
export function rateLimitProblem(rule: RateLimitRule, value: RateLimitValue): Bilingual | null {
  if (!Number.isInteger(value.limit) || value.limit < rule.min || value.limit > rule.max) {
    return { en: `Enter a number from ${rule.min} to ${rule.max}.`, km: `សូមបញ្ចូលលេខពី ${rule.min} ដល់ ${rule.max}។` }
  }
  if (!WINDOW_CHOICES.includes(value.windowSeconds)) return { en: 'Choose a time window.', km: 'សូមជ្រើសរើសរយៈពេល។' }
  return null
}
