/*
 * The one list of guest-website seasonal templates. The Guest website form, its save action and the
 * plan form (which templates a plan unlocks) all read from here, so a new template is added once.
 *
 * Adding a template also needs: its design in owner-website (components/site/seasonal/registry.ts)
 * and its artwork in app/(admin)/website/seasonal-template-form.tsx. No database change: the
 * database accepts any template name (SEASONAL-TEMPLATE-OPEN-SETUP.sql). Then tick it on plans.
 */
export const SEASONAL_TEMPLATES = [
  { key: 'christmas', label: { en: 'Christmas', km: 'បុណ្យណូអែល' }, detail: { en: 'Gentle snowfall, pine and berry baubles', km: 'ព្រិលធ្លាក់ស្រាលៗ ស្រល់ និងគ្រឿងតុបតែងផ្លែបឺរី' }, accent: '#d7474e', secondary: '#316c59' },
  { key: 'khmer_new_year', label: { en: 'Khmer New Year', km: 'បុណ្យចូលឆ្នាំខ្មែរ' }, detail: { en: 'Angkor sunrise, rumduol, krama and the chhoung game', km: 'ថ្ងៃរះអង្គរ ផ្ការំដួល ក្រមា និងល្បែងបោះឈូង' }, accent: '#e8ad37', secondary: '#4e9b79' },
  { key: 'chinese_new_year', label: { en: 'Chinese New Year', km: 'បុណ្យចូលឆ្នាំចិន' }, detail: { en: 'Red lanterns, plum blossom and the lion dance', km: 'គោមក្រហម ផ្កាផ្លែព្រូន និងរបាំតោ' }, accent: '#d83c37', secondary: '#a9822e' },
  { key: 'new_year', label: { en: 'New Year', km: 'ឆ្នាំថ្មីសកល' }, detail: { en: 'Midnight gala, gold deco and fireworks', km: 'ពិធីពាក់កណ្តាលអធ្រាត្រ គ្រឿងតុបតែងមាស និងកាំជ្រួច' }, accent: '#7d73d8', secondary: '#427ca8' },
  { key: 'water_festival', label: { en: 'Khmer Water Festival', km: 'ព្រះរាជពិធីបុណ្យអុំទូក' }, detail: { en: 'Dragon boats, floating lights and the full moon', km: 'ទូកង ប្រទីបអណ្តែតទឹក និងព្រះចន្ទពេញវង់' }, accent: '#319ec4', secondary: '#386baa' },
  { key: 'pchum_ben', label: { en: 'Pchum Ben', km: 'បុណ្យភ្ជុំបិណ្ឌ' }, detail: { en: 'Lotus flowers, candle light and the pagoda at dusk', km: 'ផ្កាឈូក ពន្លឺទៀន និងវត្តអារាមពេលល្ងាច' }, accent: '#c9a04e', secondary: '#6e1f2b' },
  { key: 'angkor_wat', label: { en: 'Angkor Wat', km: 'ប្រាសាទអង្គរវត្ត' }, detail: { en: "The timeless beauty of Angkor Wat, golden sunlight and Cambodia's ancient heritage", km: 'សម្រស់ដ៏អមតៈនៃប្រាសាទអង្គរវត្ត ពន្លឺព្រះអាទិត្យពណ៌មាស និងមរតកវប្បធម៌ខ្មែរដ៏បុរាណ' }, accent: '#c9a24e', secondary: '#4a3324' },
  { key: 'glass_3d', label: { en: 'Glass 3D', km: 'កញ្ចក់ 3D' }, detail: { en: 'Frosted glass, floating 3D crystal shapes and soft aurora light', km: 'កញ្ចក់ស្រអាប់ រូបរាងគ្រីស្តាល់ 3D អណ្តែត និងពន្លឺពណ៌ទន់ៗ' }, accent: '#6a5ae0', secondary: '#2fb5d6' },
  { key: 'wonder_cartoon', label: { en: 'Wonderful Cartoon', km: 'ពិភពតុក្កតាដ៏អស្ចារ្យ' }, detail: { en: 'A storybook world of puffy clouds, cozy cottages, round trees and glowing mushrooms', km: 'ពិភពរឿងនិទានដែលមានពពកទន់ៗ ផ្ទះតូចកក់ក្តៅ ដើមឈើមូលៗ និងផ្សិតភ្លឺចែងចាំង' }, accent: '#c94a3a', secondary: '#3fb59a' },
  { key: 'valentine', label: { en: "Valentine's Day", km: 'ទិវាបុណ្យនៃក្តីស្រឡាញ់' }, detail: { en: 'Hearts, roses, love letters and heart balloons', km: 'បេះដូង ផ្កាកុលាប សំបុត្រស្នេហា និងប៉េងប៉ោងបេះដូង' }, accent: '#d9466f', secondary: '#7a2341' },
] as const

export type SeasonalTemplateKey = (typeof SEASONAL_TEMPLATES)[number]['key']
export const SEASONAL_TEMPLATE_KEYS: readonly string[] = SEASONAL_TEMPLATES.map(template => template.key)
export const isSeasonalTemplateKey = (value: unknown): value is SeasonalTemplateKey => typeof value === 'string' && SEASONAL_TEMPLATE_KEYS.includes(value)
