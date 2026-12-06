// Bakong KHQR plan payments: pure rules, no imports, so tests can load this file on its own.
// Server code: lib/bakong/*.ts. Database rules: database/BAKONG-PAYMENT-SETUP.sql.

type Text = { en: string; km: string }

/** A QR is valid for 10 minutes. */
export const QR_TTL_MS = 10 * 60_000
/** Bank apps check the expiry from their own clock; wait this long before calling a QR expired. */
export const EXPIRY_MARGIN_MS = 60_000
/** At most one Bakong call per payment in this window, however many tabs poll. */
export const CHECK_GAP_MS = 2_500
/** Bakong Open API base URL when BAKONG_API_URL is not set. */
export const DEFAULT_API_URL = 'https://api-bakong.nbc.gov.kh'

export type BakongConfig = {
  accountId: string
  merchantName: string
  merchantCity: string
  token: string
  apiUrl: string
  merchantId: string | null
  acquiringBank: string | null
}

const ascii = /^[\x20-\x7E]+$/

/** Checks the BAKONG_* values. Returns the config, or the names of the values that are missing or wrong. */
export function readBakongConfig(env: Record<string, string | undefined>): { config: BakongConfig } | { problems: string[] } {
  const value = (name: string) => (env[name] ?? '').trim()
  const problems: string[] = []
  const accountId = value('BAKONG_ACCOUNT_ID')
  const merchantName = value('BAKONG_MERCHANT_NAME')
  const merchantCity = value('BAKONG_MERCHANT_CITY') || 'Phnom Penh'
  const token = value('BAKONG_TOKEN')
  const apiUrl = (value('BAKONG_API_URL') || DEFAULT_API_URL).replace(/\/+$/, '')
  const merchantId = value('BAKONG_MERCHANT_ID') || null
  const acquiringBank = value('BAKONG_ACQUIRING_BANK') || null

  if (!/^[^\s@]+@[^\s@]+$/.test(accountId) || accountId.length > 32) problems.push('BAKONG_ACCOUNT_ID')
  if (!merchantName || merchantName.length > 25 || !ascii.test(merchantName)) problems.push('BAKONG_MERCHANT_NAME')
  if (merchantCity.length > 15 || !ascii.test(merchantCity)) problems.push('BAKONG_MERCHANT_CITY')
  if (token.split('.').length !== 3) problems.push('BAKONG_TOKEN')
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(apiUrl)) problems.push('BAKONG_API_URL')
  if (!!merchantId !== !!acquiringBank) problems.push(merchantId ? 'BAKONG_ACQUIRING_BANK' : 'BAKONG_MERCHANT_ID')
  if (merchantId && merchantId.length > 32) problems.push('BAKONG_MERCHANT_ID')
  if (acquiringBank && acquiringBank.length > 32) problems.push('BAKONG_ACQUIRING_BANK')
  if (problems.length) return { problems }
  return { config: { accountId, merchantName, merchantCity, token, apiUrl, merchantId, acquiringBank } }
}

/** Seconds until the token's "exp", or null when it can't be read. Never returns the token. */
export function tokenSecondsLeft(token: string, nowMs: number): number | null {
  try {
    const part = token.split('.')[1]
    const json = JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'))
    return typeof json.exp === 'number' ? Math.floor(json.exp - nowMs / 1000) : null
  } catch { return null }
}

/** Warn this many days before the Bakong token expires (it lasts about 90 days). */
export const TOKEN_WARN_DAYS = 14

/**
 * Whether the super admin should be told to renew the Bakong token. Days are whole days left,
 * rounded down. 'unknown' = the token has no readable expiry, so it can't be watched.
 */
export function tokenStatus(secondsLeft: number | null): { level: 'ok' | 'soon' | 'expired' | 'unknown'; days: number | null } {
  if (secondsLeft === null) return { level: 'unknown', days: null }
  if (secondsLeft <= 0) return { level: 'expired', days: 0 }
  const days = Math.floor(secondsLeft / 86_400)
  return { level: days < TOKEN_WARN_DAYS ? 'soon' : 'ok', days }
}

/** Short reference printed in the QR and shown to the owner, e.g. PLN-3F9A1C07B2. */
export function billNumberFrom(randomHex: string): string {
  const clean = randomHex.replace(/[^0-9a-f]/gi, '').toUpperCase().slice(0, 10)
  if (clean.length < 10) throw new Error('Not enough random data for a bill number')
  return `PLN-${clean}`
}

/** Money as whole cents, so 30 and "30.00" compare equal. NaN when it isn't a valid amount. */
export function toCents(value: unknown): number {
  const text = typeof value === 'number' ? value.toFixed(2) : String(value ?? '').trim()
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(text)) return NaN
  const [whole, fraction = ''] = text.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export function formatUsd(value: unknown): string {
  const cents = toCents(value)
  if (!Number.isFinite(cents)) return '$0.00'
  return `$${Math.floor(cents / 100).toLocaleString('en-US')}.${String(cents % 100).padStart(2, '0')}`
}

export type BakongCheck =
  | { state: 'paid'; hash: string; fromAccountId: string; toAccountId: string; amount: number; currency: string }
  | { state: 'not_found' }
  | { state: 'failed' }
  | { state: 'error'; reason: 'token' | 'rate_limited' | 'blocked' | 'unavailable' | 'bad_response'; httpStatus: number; code: number | null }

/** Reads a check_transaction_by_* answer (Bakong Open API v1.0.2, sections 5–7). */
export function parseCheckResponse(httpStatus: number, body: unknown): BakongCheck {
  const json = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const code = typeof json.errorCode === 'number' ? json.errorCode : null
  if (httpStatus === 401 || code === 6) return { state: 'error', reason: 'token', httpStatus, code }
  if (httpStatus === 429) return { state: 'error', reason: 'rate_limited', httpStatus, code }
  if (httpStatus === 403) return { state: 'error', reason: 'blocked', httpStatus, code }
  if (httpStatus >= 500 || code === 9) return { state: 'error', reason: 'unavailable', httpStatus, code }
  if (httpStatus !== 200) return { state: 'error', reason: 'bad_response', httpStatus, code }
  if (json.responseCode === 1 && code === 1) return { state: 'not_found' }
  if (json.responseCode === 1 && code === 3) return { state: 'failed' }
  const data = (json.data && typeof json.data === 'object' ? json.data : null) as Record<string, unknown> | null
  if (json.responseCode === 0 && data) {
    const amount = Number(data.amount)
    const hash = String(data.hash ?? '').toLowerCase()
    if (/^[0-9a-f]{64}$/.test(hash) && Number.isFinite(amount) && typeof data.toAccountId === 'string' && typeof data.currency === 'string') {
      return { state: 'paid', hash, fromAccountId: String(data.fromAccountId ?? ''), toAccountId: data.toAccountId, amount, currency: data.currency.toUpperCase() }
    }
  }
  return { state: 'error', reason: 'bad_response', httpStatus, code }
}

/** Owner-facing message for an error raised by the payment database functions. */
export function paymentErrorText(message: string): Text {
  if (message.includes('PLAN_NOT_PAYABLE')) return { en: 'This plan can’t be paid online. Refresh and try again, or contact us.', km: 'គម្រោងនេះមិនអាចបង់តាមអនឡាញបានទេ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត ឬទាក់ទងយើង។' }
  if (message.includes('NO_SUBSCRIPTION')) return { en: 'Your shop has no subscription yet. Please contact us to start one.', km: 'ហាងរបស់អ្នកមិនទាន់មានការជាវទេ។ សូមទាក់ទងយើងដើម្បីចាប់ផ្តើម។' }
  if (message.includes('CHANGE_SCHEDULED')) return { en: 'A plan change is already booked. Pay for that plan, or keep your current plan first to choose another.', km: 'ការប្តូរគម្រោងត្រូវបានកក់រួចហើយ។ សូមបង់សម្រាប់គម្រោងនោះ ឬរក្សាគម្រោងបច្ចុប្បន្នជាមុន ដើម្បីជ្រើសគម្រោងផ្សេង។' }
  if (message.includes('BOOK_INSTEAD')) return { en: 'This plan is cheaper, so it starts when your current period ends. Book it instead: nothing to pay now.', km: 'គម្រោងនេះថោកជាង ដូច្នេះវាចាប់ផ្តើមពេលរយៈពេលបច្ចុប្បន្នរបស់អ្នកផុត។ សូមកក់វាជំនួសវិញ៖ មិនចាំបាច់បង់ឥឡូវទេ។' }
  if (message.includes('NOT_A_DOWNGRADE')) return { en: 'This plan starts today, so it is paid now instead of booked. Refresh and try again.', km: 'គម្រោងនេះចាប់ផ្តើមថ្ងៃនេះ ដូច្នេះត្រូវបង់ឥឡូវ មិនមែនកក់ទេ។ សូមផ្ទុកឡើងវិញ ហើយព្យាយាមម្តងទៀត។' }
  if (message.includes('ALREADY_PAID')) return { en: 'You already paid for the booked plan, so it can’t be undone here. Contact us and we’ll sort it out.', km: 'អ្នកបានបង់សម្រាប់គម្រោងដែលបានកក់រួចហើយ ដូច្នេះមិនអាចបោះបង់នៅទីនេះបានទេ។ សូមទាក់ទងយើង យើងនឹងដោះស្រាយ។' }
  if (message.includes('NO_SCHEDULE')) return { en: 'There is no booked plan change any more. Refresh the page.', km: 'លែងមានការប្តូរគម្រោងដែលបានកក់ទៀតហើយ។ សូមផ្ទុកទំព័រឡើងវិញ។' }
  if (message.includes('CREDIT_EXCEEDS_PRICE')) return { en: 'Your remaining time is worth more than this plan. Please contact us to switch.', km: 'រយៈពេលនៅសល់របស់អ្នកមានតម្លៃលើសគម្រោងនេះ។ សូមទាក់ទងយើងដើម្បីប្តូរ។' }
  if (message.includes('QUOTE_CHANGED')) return { en: 'The price just changed. Please try again.', km: 'តម្លៃទើបតែផ្លាស់ប្តូរ។ សូមព្យាយាមម្តងទៀត។' }
  if (message.includes('NOT_ALLOWED')) return { en: 'Only the shop owner can pay for the plan.', km: 'មានតែម្ចាស់ហាងទេ ដែលអាចបង់ថ្លៃគម្រោងបាន។' }
  return { en: 'Could not start the payment. Please try again.', km: 'មិនអាចចាប់ផ្តើមការទូទាត់បានទេ។ សូមព្យាយាមម្តងទៀត។' }
}

export type PaymentKind = 'renew' | 'upgrade' | 'downgrade' | 'new'

/** One line explaining what the owner is paying for. Dates are YYYY-MM-DD. */
export function kindText(kind: PaymentKind, startsOn: string, endsOn: string): Text {
  switch (kind) {
    case 'renew': return { en: `Renews your plan from ${startsOn} to ${endsOn}.`, km: `បន្តគម្រោងរបស់អ្នកពី ${startsOn} ដល់ ${endsOn}។` }
    case 'upgrade': return { en: `Upgrade starts now and runs to ${endsOn}. Unused days of your current plan are taken off.`, km: `ការដំឡើងចាប់ផ្តើមឥឡូវ រហូតដល់ ${endsOn}។ ថ្ងៃដែលមិនទាន់ប្រើនៃគម្រោងបច្ចុប្បន្នត្រូវបានកាត់ចេញ។` }
    case 'downgrade': return { en: `You keep your current plan until it ends. The new plan runs from ${startsOn} to ${endsOn}.`, km: `អ្នកនៅប្រើគម្រោងបច្ចុប្បន្នរហូតដល់វាផុត។ គម្រោងថ្មីចាប់ពី ${startsOn} ដល់ ${endsOn}។` }
    case 'new': return { en: `Starts today and runs to ${endsOn}.`, km: `ចាប់ផ្តើមថ្ងៃនេះ រហូតដល់ ${endsOn}។` }
  }
}
