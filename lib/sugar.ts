import { LocalizedError } from '@/lib/i18n'

export const SUGAR_LEVELS = [0, 25, 50, 75, 100] as const

export function isSugarSchemaUnavailable(error: { code?: string; message?: string; details?: string } | null | undefined) {
  if (!error || !['42703', 'PGRST204'].includes(error.code ?? '')) return false
  const description = `${error.message ?? ''} ${error.details ?? ''}`
  return description.includes('sugar_levels') || description.includes('default_sugar_level')
}

/** Coffee categories start with sugar selection switched on; any other item can switch it on itself. */
export function isCoffeeCategory(category: string) {
  const normalized = category.trim().toLowerCase()
  return normalized.includes('coffee') || normalized.includes('កាហ្វេ')
}

/** Any item may offer sugar levels: the owner decides per item with the "Allow sugar selection" switch. */
export function parseSugarSettings(form: FormData): { sugar_levels: number[]; default_sugar_level: number | null } {
  if (form.get('sugar_enabled') !== 'on') {
    return { sugar_levels: [] as number[], default_sugar_level: null }
  }
  const raw = form.getAll('sugar_levels')
  const sugar_levels = [...new Set(raw.map(value => Number(value)))].sort((a, b) => a - b)
  const defaultValue = form.get('default_sugar_level')
  const default_sugar_level = Number(defaultValue)
  if (!raw.length || raw.some(value => typeof value !== 'string' || !/^(0|25|50|75|100)$/.test(value)) ||
    typeof defaultValue !== 'string' || !/^(0|25|50|75|100)$/.test(defaultValue) || !sugar_levels.includes(default_sugar_level)) {
    throw new LocalizedError({ en: 'Choose at least one sugar level and a default from the allowed levels.', km: 'សូមជ្រើសរើសកម្រិតស្ករយ៉ាងហោចណាស់មួយ និងកម្រិតលំនាំដើមពីកម្រិតដែលបានអនុញ្ញាត។' })
  }
  return { sugar_levels, default_sugar_level }
}
