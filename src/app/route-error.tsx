import { useEffect, useState } from 'react'
import { useRouteError } from 'react-router'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/ui/states'
import { canReloadNow, isChunkError, reloadForNewVersion } from '@/lib/reload'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    updateTitle: 'Tem uma versão nova do entramigos',
    updateText: 'Recarregue a página para continuar de onde parou.',
    errorTitle: 'Algo deu errado',
    errorText: 'Recarregue a página e tente de novo.',
    reload: 'Recarregar',
  },
  en: {
    updateTitle: "There's a new version of entramigos",
    updateText: 'Reload the page to continue where you left off.',
    errorTitle: 'Something went wrong',
    errorText: 'Reload the page and try again.',
    reload: 'Reload',
  },
})

export function RouteError() {
  const error = useRouteError()
  const t = useCopy(copy)
  const outdated = isChunkError(error)
  const [reloading] = useState(() => outdated && canReloadNow())

  useEffect(() => {
    if (reloading) reloadForNewVersion()
  }, [reloading])

  if (reloading) return <LoadingState />

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-5 text-center">
      <h1 className="text-title-2 font-semibold">{outdated ? t.updateTitle : t.errorTitle}</h1>
      <p className="max-w-sm text-body text-label-secondary">{outdated ? t.updateText : t.errorText}</p>
      <Button onClick={() => window.location.reload()} icon={<RefreshCw className="size-5" aria-hidden />} className="mt-3">
        {t.reload}
      </Button>
    </main>
  )
}
