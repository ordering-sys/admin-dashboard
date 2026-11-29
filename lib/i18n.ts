// Shared language helpers for the admin dashboard (safe for server and client code).
//
// Every piece of text people read is written in both languages, side by side:
//   t('Save changes', 'រក្សាទុកការផ្លាស់ប្តូរ')
// or, for data kept in lib files (navigation, option lists):
//   const label: Bilingual = { en: 'Orders', km: 'ការកុម្ម៉ង់' }
//   t(label)
// Server code gets `t` from `getT()` in lib/i18n-server.ts; client code from `useI18n()`.

export type Lang = 'en' | 'km'
export type Bilingual = { en: string; km: string }
export type Translate = {
  (en: string, km: string): string
  (text: Bilingual): string
}

export const LANG_COOKIE = 'admin-lang'
export const DEFAULT_LANG: Lang = 'en'
export const LANGS: readonly Lang[] = ['en', 'km']

export function isLang(value: unknown): value is Lang {
  return value === 'en' || value === 'km'
}

export function normalizeLang(value: unknown): Lang {
  return isLang(value) ? value : DEFAULT_LANG
}

export function createT(lang: Lang): Translate {
  return ((en: string | Bilingual, km?: string) => {
    if (typeof en === 'object') return en[lang]
    return lang === 'km' ? (km ?? en) : en
  }) as Translate
}

/** BCP 47 locale for dates and numbers. Khmer dates use Khmer month names; digits stay Latin. */
export function localeFor(lang: Lang) {
  return lang === 'km' ? 'km-KH' : 'en-US'
}

/**
 * An error whose message is safe to show people, in both languages.
 * Throw it from lib code; Server Actions show `t(cause.text)` and log anything else.
 */
export class LocalizedError extends Error {
  readonly text: Bilingual
  constructor(text: Bilingual) {
    super(text.en)
    this.name = 'LocalizedError'
    this.text = text
  }
}

export function localizedText(cause: unknown): Bilingual | null {
  return cause instanceof LocalizedError ? cause.text : null
}

/** "1 day" / "3 days" in English; Khmer has no plural form. */
export function dayCount(lang: Lang, n: number) {
  return lang === 'km' ? `${n} ថ្ងៃ` : `${n} day${n === 1 ? '' : 's'}`
}
