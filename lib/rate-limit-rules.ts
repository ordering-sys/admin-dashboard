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
    label: { en: 'One account on one device', km: 'គណនីមួយ លើឧបករណ៍មួយ' },
    detail: { en: 'Wrong passwords for one account from one phone, computer or Wi-Fi. A person can only be blocked by their own mistakes.', km: 'ពាក្យសម្ងាត់ខុសសម្រាប់គណនីមួយ ពីទូរស័ព្ទ កុំព្យូទ័រ ឬ Wi-Fi មួយ។ មនុស្សម្នាក់អាចត្រូវរារាំងដោយសារកំហុសខ្លួនឯងប៉ុណ្ណោះ។' },
  },
  {
    key: 'login_email', group: 'sign_in', defaultLimit: 20, defaultWindow: HOUR, min: 5, max: 500,
    label: { en: 'One account, all devices', km: 'គណនីមួយ គ្រប់ឧបករណ៍' },
    detail: { en: 'Stops many devices guessing one password. The real owner can still sign in on a device they’ve used before.', km: 'រារាំងឧបករណ៍ច្រើនពីការទាយពាក្យសម្ងាត់មួយ។ ម្ចាស់ពិតនៅតែអាចចូលបាន លើឧបករណ៍ដែលធ្លាប់ប្រើ។' },
  },
  {
    key: 'login_network', group: 'sign_in', defaultLimit: 30, defaultWindow: 15 * MINUTE, min: 10, max: 1000,
    label: { en: 'One network, all accounts', km: 'បណ្តាញមួយ គ្រប់គណនី' },
    detail: { en: 'Stops one network trying many accounts. Staff on a device or Wi-Fi they’ve used before are never blocked.', km: 'រារាំងបណ្តាញមួយពីការសាកគណនីច្រើន។ បុគ្គលិកលើឧបករណ៍ ឬ Wi-Fi ដែលធ្លាប់ប្រើ មិនដែលត្រូវរារាំងទេ។' },
  },
  {
    key: 'guest_order_table', group: 'guest', defaultLimit: 6, defaultWindow: MINUTE, min: 2, max: 100,
    label: { en: 'Orders from one table', km: 'ការកុម្ម៉ង់ពីតុមួយ' },
    detail: { en: 'Stops one table sending too many orders.', km: 'រារាំងតុមួយពីការផ្ញើការកុម្ម៉ង់ច្រើនពេក។' },
  },
  {
    key: 'guest_order_network', group: 'guest', defaultLimit: 60, defaultWindow: MINUTE, min: 10, max: 1000,
    label: { en: 'Orders from one Wi-Fi', km: 'ការកុម្ម៉ង់ពី Wi-Fi មួយ' },
    detail: { en: 'All guests on the shop’s Wi-Fi count together, so keep it high.', km: 'ភ្ញៀវទាំងអស់លើ Wi-Fi ហាងរាប់រួមគ្នា ដូច្នេះទុកវាឱ្យខ្ពស់។' },
  },
  {
    key: 'guest_waiter_order', group: 'guest', defaultLimit: 2, defaultWindow: MINUTE, min: 1, max: 20,
    label: { en: 'Waiter calls from one order', km: 'ការហៅបុគ្គលិកពីការកុម្ម៉ង់មួយ' },
    detail: { en: 'Stops repeated “Call waiter” taps.', km: 'រារាំងការចុច “ហៅបុគ្គលិក” ម្តងហើយម្តងទៀត។' },
  },
  {
    key: 'guest_waiter_network', group: 'guest', defaultLimit: 40, defaultWindow: MINUTE, min: 10, max: 500,
    label: { en: 'Waiter calls from one Wi-Fi', km: 'ការហៅបុគ្គលិកពី Wi-Fi មួយ' },
    detail: { en: 'All guests on the shop’s Wi-Fi count together, so keep it high.', km: 'ភ្ញៀវទាំងអស់លើ Wi-Fi ហាងរាប់រួមគ្នា ដូច្នេះទុកវាឱ្យខ្ពស់។' },
  },
  {
    key: 'guest_table_check', group: 'guest', defaultLimit: 120, defaultWindow: MINUTE, min: 20, max: 1000,
    label: { en: 'Table QR scans', km: 'ការស្កេន QR តុ' },
    detail: { en: 'Stops guessing table codes. All guests on one Wi-Fi count together.', km: 'រារាំងការទាយលេខកូដតុ។ ភ្ញៀវទាំងអស់លើ Wi-Fi មួយរាប់រួមគ្នា។' },
  },
  {
    key: 'guest_menu', group: 'guest', defaultLimit: 300, defaultWindow: MINUTE, min: 60, max: 5000,
    label: { en: 'Menu loads', km: 'ការបើកម៉ឺនុយ' },
    detail: { en: 'Stops bots copying the menu. All guests on one Wi-Fi count together.', km: 'រារាំងបូតពីការចម្លងម៉ឺនុយ។ ភ្ញៀវទាំងអស់លើ Wi-Fi មួយរាប់រួមគ្នា។' },
  },
  {
    key: 'guest_tracking', group: 'guest', defaultLimit: 1200, defaultWindow: MINUTE, min: 240, max: 10000,
    label: { en: 'Order tracking', km: 'ការតាមដានការកុម្ម៉ង់' },
    detail: { en: 'Each tracking page checks about 12 times a minute, so 1,200 is enough for about 100 guests on one Wi-Fi.', km: 'ទំព័រតាមដាននីមួយៗពិនិត្យប្រហែល 12 ដងក្នុងមួយនាទី ដូច្នេះ 1,200 គ្រប់គ្រាន់សម្រាប់ភ្ញៀវប្រហែល 100 នាក់លើ Wi-Fi មួយ។' },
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
