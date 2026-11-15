import { ErrorState } from '@/components/ui/states'

export function NotFoundPage() {
  return <ErrorState title="Página não encontrada" message="O endereço pode estar incompleto. Confira o link que você recebeu." />
}
