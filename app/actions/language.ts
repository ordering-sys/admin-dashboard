'use server'

import { cookies } from 'next/headers'
import { isLang, LANG_COOKIE } from '@/lib/i18n'

/** Saves the admin language. Setting a cookie in a Server Function re-renders the current page in it. */
export async function setLanguage(lang: string) {
  if (!isLang(lang)) return
  const store = await cookies()
  store.set(LANG_COOKIE, lang, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  })
}
