'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useTransition, type ReactNode } from 'react'
import { setLanguage } from '@/app/actions/language'
import { createT, localeFor, type Lang, type Translate } from '@/lib/i18n'

type I18nValue = {
  lang: Lang
  locale: string
  t: Translate
  setLang: (lang: Lang) => void
  switching: boolean
}

const I18nContext = createContext<I18nValue | null>(null)

export function LanguageProvider({ initialLang, children }: { initialLang: Lang; children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const [switching, startTransition] = useTransition()

  // The server can change the language too (another tab saved a new cookie, then this page refreshed).
  const [lastInitial, setLastInitial] = useState(initialLang)
  if (initialLang !== lastInitial) {
    setLastInitial(initialLang)
    setLangState(initialLang)
  }

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    // Client text switches at once; server-rendered text follows when the action re-renders the page.
    startTransition(async () => { await setLanguage(next) })
  }, [])

  const value = useMemo<I18nValue>(() => ({ lang, locale: localeFor(lang), t: createT(lang), setLang, switching }), [lang, setLang, switching])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n must be used inside <LanguageProvider>')
  return value
}
