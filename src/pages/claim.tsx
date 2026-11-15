import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ErrorState, LoadingState } from '@/components/ui/states'
import { paths } from '@/lib/routes'
import { api } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: { errorTitle: 'Não foi possível abrir' },
  en: { errorTitle: "Couldn't open this link" },
})

const pending = new Map<string, Promise<{ participant_token: string }>>()

function claimOnce(token: string) {
  let request = pending.get(token)
  if (!request) {
    request = api.claimParticipant(token)
    pending.set(token, request)
  }
  return request
}

export function ClaimPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const t = useCopy(copy)

  useEffect(() => {
    let active = true
    claimOnce(token).then(
      (result) => {
        if (active)
          navigate(paths.participant(result.participant_token), {
            replace: true,
            state: { justJoined: true },
          })
      },
      (err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Algo deu errado')
      },
    )
    return () => {
      active = false
    }
  }, [token, navigate])

  if (error) return <ErrorState title={t.errorTitle} message={error} />
  return <LoadingState />
}
