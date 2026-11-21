import { ErrorState } from '@/components/ui/states'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    title: 'Página não encontrada',
    message: 'O endereço pode estar incompleto. Confira o link que você recebeu.',
  },
  en: {
    title: 'Page not found',
    message: 'The address may be incomplete. Check the link you received.',
  },
})

export function NotFoundPage() {
  const t = useCopy(copy)
  return (
    <>
      <meta name="robots" content="noindex" />
      <ErrorState title={t.title} message={t.message} />
    </>
  )
}
