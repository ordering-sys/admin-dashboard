import 'server-only'
import { cookies, headers } from 'next/headers'
import { createT, DEFAULT_LANG, isLang, LANG_COOKIE, type Lang } from '@/lib/i18n'

/**
 * Best supported language from an Accept-Language header, e.g. "km-KH,km;q=0.9,en;q=0.8".
 * Languages are tried in the order of preference the browser (or device) sends.
 */
export function langFromAcceptLanguage(header: string | null | undefined): Lang | null {
  if (!header) return null
  const ranked = header.split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';')
      const q = params.map(p => p.trim()).find(p => p.startsWith('q='))
      const quality = q ? Number(q.slice(2)) : 1
      return { base: tag.trim().toLowerCase().split('-')[0], quality: Number.isFinite(quality) ? quality : 0, index }
    })
    .filter(entry => entry.base && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index)
  return ranked.map(entry => entry.base).find(isLang) ?? null
}

/**
 * Language for Server Components, Server Actions and Route Handlers:
 * the language the person chose (cookie), otherwise the best match for their browser.
 */
export async function getLang(): Promise<Lang> {
  try {
    const chosen = (await cookies()).get(LANG_COOKIE)?.value
    if (isLang(chosen)) return chosen
    return langFromAcceptLanguage((await headers()).get('accept-language')) ?? DEFAULT_LANG
  } catch {
    // Outside a request (build, scripts) there are no cookies or headers.
    return DEFAULT_LANG
  }
}

export async function getT() {
  return createT(await getLang())
}
