import { useMemo, useState, type ReactNode } from 'react'
import { htmlLang, LOCALE_KEY, LocaleContext, readLocale, type Locale } from './locale'

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readLocale)

  const value = useMemo(
    () => ({
      locale,
      setLocale: (next: Locale) => {
        setLocaleState(next)
        document.documentElement.lang = htmlLang[next]
        try {
          localStorage.setItem(LOCALE_KEY, next)
        } catch {
          return
        }
      },
    }),
    [locale],
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}
