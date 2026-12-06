/** How restaurant owners reach the platform owner. Any of the three may be missing. */
export type SupportContact = { email: string | null; phone: string | null; telegram: string | null }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^\+?[0-9 ()-]{6,20}$/
const TELEGRAM = /^[A-Za-z0-9_]{5,32}$/

/** Accepts "@name", "name" or a t.me link; returns the bare username, '' for empty, or null if invalid. */
export function normalizeTelegram(input: string): string | null {
  const value = input.trim().replace(/^https?:\/\/(www\.)?t(elegram)?\.me\//i, '').replace(/^@/, '').replace(/\/+$/, '')
  if (!value) return ''
  return TELEGRAM.test(value) ? value : null
}

/** Trims a phone number; returns '' for empty, or null if it isn't a phone number. */
export function normalizePhone(input: string): string | null {
  const value = input.trim().replace(/\s+/g, ' ')
  if (!value) return ''
  return PHONE.test(value) ? value : null
}

/** Builds a contact from a settings row, dropping anything malformed. Works before the phone/Telegram columns exist. */
export function contactFromSettings(row: Record<string, unknown> | null | undefined): SupportContact {
  const email = String(row?.support_email ?? '').trim()
  const phone = normalizePhone(String(row?.support_phone ?? ''))
  const telegram = normalizeTelegram(String(row?.support_telegram ?? ''))
  return { email: EMAIL.test(email) ? email : null, phone: phone || null, telegram: telegram || null }
}

export const hasContact = (contact: SupportContact | null | undefined) => !!contact && !!(contact.email || contact.phone || contact.telegram)
export const telegramHref = (username: string) => `https://t.me/${encodeURIComponent(username)}`
export const phoneHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`
export const emailHref = (email: string, subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`

/** Subject prefix of owner plan requests on the Support page ("Plan request: Standard"). */
export const PLAN_REQUEST_PREFIX = 'Plan request: '

/** Subject prefix of general owner messages ("Help · Problem: QR not scanning"). */
export const HELP_PREFIX = 'Help · '
export const HELP_TOPICS = ['question', 'problem', 'billing', 'other'] as const
export type HelpTopic = typeof HELP_TOPICS[number]
