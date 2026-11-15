import { createContext, useContext } from 'react'

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel: string
  tone?: 'default' | 'danger'
}

export interface FeedbackContextValue {
  toast: (message: string) => void
  confirm: (options: ConfirmOptions) => Promise<boolean>
}

export const FeedbackContext = createContext<FeedbackContextValue | null>(null)

export function useFeedback() {
  const context = useContext(FeedbackContext)
  if (!context) throw new Error('useFeedback precisa estar dentro de FeedbackProvider')
  return context
}
