// Legal pages (Terms & Conditions, Privacy Policy) stored as versions in platform_legal_documents.
// Pure, no imports: safe for client and server, and loadable by the tests on its own.
// The same file lives in admin-dashboard/lib/legal-doc.ts and public-website/lib/legal-doc.ts:
// change both together, so the editor accepts exactly what the website can show.

export type LegalKind = 'terms' | 'privacy'
export type LegalText = { en: string; km: string }
export type LegalSectionContent = { id: string; title: LegalText; body: LegalText[]; list?: LegalText[] }
/** What one stored version holds. The "Last updated" line is made from its date and number. */
export type LegalContentData = { eyebrow: LegalText; title: LegalText; intro: LegalText; sections: LegalSectionContent[] }

export const LEGAL_KINDS: readonly LegalKind[] = ['terms', 'privacy']
export const LEGAL_LIMITS = { short: 200, intro: 2000, paragraph: 4000, item: 1000, sections: 40, paragraphs: 20, items: 40 }
export const SECTION_ID = /^[a-z0-9][a-z0-9-]{0,59}$/

type Problem = { en: string; km: string }
export type LegalParseResult = { ok: true; value: LegalContentData } | { ok: false; error: Problem }

// Control characters other than line breaks never belong in page text.
const clean = (value: string) => value.replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g, ' ').replace(/\r\n?/g, '\n').trim()

type Checked = { ok: true; value: LegalText } | { ok: false; error: Problem }

/** One English + Khmer pair: both filled in, within the length limit. */
function text(value: unknown, max: number, where: Problem): Checked {
  const pair = value as Partial<Record<'en' | 'km', unknown>> | null
  const en = pair && typeof pair === 'object' && typeof pair.en === 'string' ? clean(pair.en) : ''
  const km = pair && typeof pair === 'object' && typeof pair.km === 'string' ? clean(pair.km) : ''
  if (!en || !km) return { ok: false, error: { en: `${where.en}: fill in both English and Khmer.`, km: `${where.km}៖ សូមបំពេញទាំងភាសាអង់គ្លេស និងខ្មែរ។` } }
  if (en.length > max || km.length > max) return { ok: false, error: { en: `${where.en}: keep it under ${max} characters.`, km: `${where.km}៖ សូមសរសេរតិចជាង ${max} តួអក្សរ។` } }
  return { ok: true, value: { en, km } }
}

/** Turns a URL-safe anchor from an English title, e.g. "Plans and payment" -> "plans-and-payment". */
export function sectionIdFrom(title: string, taken: ReadonlySet<string>): string {
  const base = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'section'
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

/**
 * Checks a stored or submitted document and returns a clean copy. Strict on purpose: both the
 * editor (before saving) and the website (before showing) use it, so a bad version is never shown.
 */
export function parseLegalContent(input: unknown): LegalParseResult {
  const fail = (error: Problem): LegalParseResult => ({ ok: false, error })
  const doc = input as Record<string, unknown> | null
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return fail({ en: 'The page content is missing.', km: 'ខ្វះមាតិកាទំព័រ។' })
  const head: LegalText[] = []
  for (const [key, max, label] of [['eyebrow', LEGAL_LIMITS.short, { en: 'Small line above the title', km: 'បន្ទាត់តូចខាងលើចំណងជើង' }], ['title', LEGAL_LIMITS.short, { en: 'Page title', km: 'ចំណងជើងទំព័រ' }], ['intro', LEGAL_LIMITS.intro, { en: 'Introduction', km: 'សេចក្តីផ្តើម' }]] as const) {
    const checked = text(doc[key], max, label)
    if (!checked.ok) return fail(checked.error)
    head.push(checked.value)
  }
  const rawSections = doc.sections
  if (!Array.isArray(rawSections) || rawSections.length === 0) return fail({ en: 'Add at least one section.', km: 'សូមបន្ថែមផ្នែកយ៉ាងហោចណាស់មួយ។' })
  if (rawSections.length > LEGAL_LIMITS.sections) return fail({ en: `Use at most ${LEGAL_LIMITS.sections} sections.`, km: `សូមប្រើមិនលើសពី ${LEGAL_LIMITS.sections} ផ្នែក។` })
  const ids = new Set<string>()
  const sections: LegalSectionContent[] = []
  for (const [index, raw] of rawSections.entries()) {
    const n = index + 1
    const section = raw as Record<string, unknown> | null
    if (!section || typeof section !== 'object') return fail({ en: `Section ${n} is empty.`, km: `ផ្នែកទី ${n} ទទេ។` })
    const titleLabel = { en: `Section ${n} title`, km: `ចំណងជើងផ្នែកទី ${n}` }
    const checkedTitle = text(section.title, LEGAL_LIMITS.short, titleLabel)
    if (!checkedTitle.ok) return fail(checkedTitle.error)
    const title = checkedTitle.value
    const id = typeof section.id === 'string' && SECTION_ID.test(section.id) ? section.id : sectionIdFrom(title.en, ids)
    if (ids.has(id)) return fail({ en: `Section ${n} has the same link name as another section.`, km: `ផ្នែកទី ${n} មានឈ្មោះតំណដូចផ្នែកផ្សេង។` })
    ids.add(id)
    const rawBody = Array.isArray(section.body) ? section.body : []
    const rawList = Array.isArray(section.list) ? section.list : []
    if (rawBody.length === 0 && rawList.length === 0) return fail({ en: `Section ${n} needs a paragraph or a list item.`, km: `ផ្នែកទី ${n} ត្រូវការកថាខណ្ឌ ឬធាតុបញ្ជីមួយ។` })
    if (rawBody.length > LEGAL_LIMITS.paragraphs || rawList.length > LEGAL_LIMITS.items) return fail({ en: `Section ${n} is too long. Split it into two sections.`, km: `ផ្នែកទី ${n} វែងពេក។ សូមបំបែកជាពីរផ្នែក។` })
    const body: LegalText[] = []
    for (const [i, paragraph] of rawBody.entries()) {
      const label = { en: `Section ${n}, paragraph ${i + 1}`, km: `ផ្នែកទី ${n} កថាខណ្ឌទី ${i + 1}` }
      const checked = text(paragraph, LEGAL_LIMITS.paragraph, label)
      if (!checked.ok) return fail(checked.error)
      body.push(checked.value)
    }
    const list: LegalText[] = []
    for (const [i, item] of rawList.entries()) {
      const label = { en: `Section ${n}, list item ${i + 1}`, km: `ផ្នែកទី ${n} ធាតុបញ្ជីទី ${i + 1}` }
      const checked = text(item, LEGAL_LIMITS.item, label)
      if (!checked.ok) return fail(checked.error)
      list.push(checked.value)
    }
    sections.push(list.length ? { id, title, body, list } : { id, title, body })
  }
  return { ok: true, value: { eyebrow: head[0], title: head[1], intro: head[2], sections } }
}

const KM_DIGITS = '០១២៣៤៥៦៧៨៩'
const KM_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ']
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const khmerDigits = (value: number | string) => String(value).replace(/[0-9]/g, digit => KM_DIGITS[Number(digit)])

/** "Version 3 · Last updated: 4 December 2026", dated in Cambodia time. */
export function legalUpdatedLine(publishedAt: string, version: number): LegalText {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(publishedAt))
  const part = (type: string) => Number(parts.find(item => item.type === type)?.value)
  const [day, month, year] = [part('day'), part('month'), part('year')]
  return {
    en: `Version ${version} · Last updated: ${day} ${EN_MONTHS[month - 1]} ${year}`,
    km: `កំណែទី ${khmerDigits(version)} · កែប្រែចុងក្រោយ៖ ${khmerDigits(day)} ${KM_MONTHS[month - 1]} ${khmerDigits(year)}`,
  }
}
