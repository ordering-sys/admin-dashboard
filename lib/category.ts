/*
 * Menu categories are typed by the shop owner: `category` is the English name, `category_km` the
 * optional Khmer name. These helpers keep one spelling per category, so "coffee", "Coffee" and
 * "COFFEE " are the same tab, shown as "Coffee" in English and its Khmer name in Khmer.
 * Keep in sync with owner-website/lib/category.ts.
 */

type Categorised = { category: string; category_km?: string | null }

/** Comparison key: trimmed, single-spaced, case-insensitive. */
export const categoryKey = (value: string) => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en')

/** Display form: trimmed, single-spaced, and each all-lowercase word capitalised ("iced tea" → "Iced Tea").
 *  Words the owner already capitalised (e.g. "KHQR") and Khmer text are left as typed. */
export function formatCategory(value: string) {
  return value.trim().replace(/\s+/g, ' ').split(' ')
    .map(word => word === word.toLocaleLowerCase('en') ? word.charAt(0).toLocaleUpperCase('en') + word.slice(1) : word)
    .join(' ')
}

const cleanKhmer = (value: string | null | undefined) => value?.trim().replace(/\s+/g, ' ') || null

/** The category name for the reader's language; English when no Khmer name is set. */
export const categoryLabel = (item: Categorised, lang: string) => (lang === 'km' && cleanKhmer(item.category_km)) || item.category

/**
 * The names to save. An existing category that matches the English name (ignoring case) or the Khmer
 * name is reused, so the shop keeps one tab; its Khmer name is kept unless the owner typed a new one.
 */
export function canonicalCategory(english: string, khmer: string | null | undefined, existing: readonly Categorised[]) {
  const key = categoryKey(english)
  const km = cleanKhmer(khmer)
  const match = existing.find(other => categoryKey(other.category) === key)
    ?? (km ? existing.find(other => cleanKhmer(other.category_km) === km || other.category.trim() === km) : undefined)
  if (!match) return { category: formatCategory(english), category_km: km }
  return { category: formatCategory(match.category), category_km: km ?? cleanKhmer(match.category_km) }
}

/** Gives every item of the same category one spelling: the first item's English name, formatted,
 *  and the first Khmer name found in the group. */
export function unifyCategories<T extends Categorised>(items: readonly T[]): T[] {
  const names = new Map<string, { category: string; category_km: string | null }>()
  for (const item of items) {
    const key = categoryKey(item.category)
    const current = names.get(key)
    if (!current) names.set(key, { category: formatCategory(item.category), category_km: cleanKhmer(item.category_km) })
    else if (!current.category_km) current.category_km = cleanKhmer(item.category_km)
  }
  return items.map(item => ({ ...item, ...names.get(categoryKey(item.category)) }))
}

/** Distinct categories, English A–Z. Use on items already passed through unifyCategories. */
export function categoryList(items: readonly Categorised[]) {
  const seen = new Map<string, { category: string; category_km: string | null }>()
  for (const item of items) if (!seen.has(item.category)) seen.set(item.category, { category: item.category, category_km: cleanKhmer(item.category_km) })
  return [...seen.values()].sort((a, b) => a.category.localeCompare(b.category))
}
