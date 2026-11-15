import { useContext } from 'react'
import { LocaleContext, type Copy } from './locale'
import { translateError } from './errors'

export function useLocale() {
  const context = useContext(LocaleContext)
  if (!context) throw new Error('useLocale must be used inside LocaleProvider')
  return context
}

export function useCopy<T>(copy: Copy<T>): T {
  return copy[useLocale().locale]
}

export function useErrorText() {
  const { locale } = useLocale()
  return (message: string) => translateError(message, locale)
}
