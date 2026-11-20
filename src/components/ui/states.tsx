import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from './button'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useErrorText } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: { loading: 'Carregando', errorTitle: 'Não foi possível abrir', retry: 'Tentar de novo', home: 'Ir para o início' },
  en: { loading: 'Loading', errorTitle: 'Could not open', retry: 'Try again', home: 'Go to home' },
})

export function LoadingState() {
  const t = useCopy(copy)
  return (
    <div className="flex min-h-[60dvh] items-center justify-center" role="status">
      <LoaderCircle className="size-8 animate-spin text-label-tertiary" aria-hidden />
      <span className="sr-only">{t.loading}</span>
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
}

export function ErrorState({ title, message, onRetry }: ErrorStateProps) {
  const t = useCopy(copy)
  const errorText = useErrorText()
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-title-2 font-semibold">{title ?? t.errorTitle}</h1>
      <p className="max-w-sm text-body text-label-secondary">{errorText(message)}</p>
      <div className="mt-3 flex gap-3">
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            {t.retry}
          </Button>
        )}
        <Link to="/" className="inline-flex min-h-12 items-center rounded-button px-5 text-headline font-semibold text-accent hover:bg-accent-soft">
          {t.home}
        </Link>
      </div>
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  const errorText = useErrorText()
  if (!message) return null
  return (
    <p role="alert" className="animate-reveal rounded-field bg-danger-soft px-4 py-3 text-subhead text-danger">
      {errorText(message)}
    </p>
  )
}
