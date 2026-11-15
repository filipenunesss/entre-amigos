import { createContext } from 'react'

export type Locale = 'pt' | 'en'

export const LOCALE_KEY = 'entre-amigos:locale'

export const htmlLang: Record<Locale, string> = { pt: 'pt-BR', en: 'en' }

export const intlLocale: Record<Locale, string> = { pt: 'pt-BR', en: 'en-US' }

export interface Copy<T> {
  pt: T
  en: NoInfer<T>
}

export function defineCopy<T>(copy: Copy<T>) {
  return copy
}

export function readLocale(): Locale {
  return document.documentElement.lang === htmlLang.en ? 'en' : 'pt'
}

export interface LocaleContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
}

export const LocaleContext = createContext<LocaleContextValue | null>(null)
