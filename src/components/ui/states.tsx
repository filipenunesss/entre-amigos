import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from './button'

export function LoadingState() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center" role="status">
      <LoaderCircle className="size-8 animate-spin text-label-tertiary" aria-hidden />
      <span className="sr-only">Carregando</span>
    </div>
  )
}

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
}

export function ErrorState({ title = 'Não foi possível abrir', message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
      <h1 className="text-title-2 font-semibold">{title}</h1>
      <p className="max-w-sm text-body text-label-secondary">{message}</p>
      <div className="mt-3 flex gap-3">
        {onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Tentar de novo
          </Button>
        )}
        <Link to="/" className="inline-flex min-h-12 items-center rounded-button px-5 text-headline font-semibold text-accent hover:bg-accent-soft">
          Ir para o início
        </Link>
      </div>
    </div>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-field bg-danger-soft px-4 py-3 text-subhead text-danger">
      {message}
    </p>
  )
}
