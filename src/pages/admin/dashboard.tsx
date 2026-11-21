import { useState } from 'react'
import { LogOut, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { useAutoRefresh } from '@/hooks/use-auto-refresh'
import { useResource } from '@/hooks/use-resource'
import { adminClient, getAdminStats } from '@/lib/admin'
import { GroupsCard } from './groups-card'
import { Overview } from './overview'
import { Segmented } from './ui'
import { pill } from '@/components/ui/pill'

const ranges = [7, 30, 90]

export function Dashboard({ email }: { email: string }) {
  const { toast } = useFeedback()
  const [days, setDays] = useState(30)
  const [refreshing, setRefreshing] = useState(false)
  const [version, setVersion] = useState(0)
  const stats = useResource(() => getAdminStats(days), String(days))

  useAutoRefresh(stats.reload, 60_000)

  const signOut = () => void adminClient.auth.signOut()

  async function refresh() {
    setRefreshing(true)
    await stats.reload()
    setVersion((value) => value + 1)
    setRefreshing(false)
    toast('Dados atualizados')
  }

  if (stats.status === 'error') {
    if (stats.error === 'Acesso restrito') {
      return (
        <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
          <h1 className="text-title-2 font-semibold">Sem acesso</h1>
          <p className="max-w-sm text-body text-label-secondary">
            O e-mail <span className="font-medium text-label">{email}</span> não tem permissão para ver o painel geral.
          </p>
          <Button variant="secondary" onClick={signOut} className="mt-3">
            Sair
          </Button>
        </div>
      )
    }
    return <ErrorState message={stats.error} onRetry={stats.reload} />
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-subhead font-medium text-label-secondary">Painel geral</p>
            <h1 className="mt-1 font-display text-large-title font-bold">
              entr<span className="text-[#ff5c5c]">a</span>migos em números
            </h1>
            <p className="mt-1 truncate text-footnote text-label-tertiary">Conectado como {email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sair"
            title="Sair"
            className="group -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-label-secondary transition hover:text-label"
          >
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-fill-strong transition group-hover:brightness-95 dark:group-hover:brightness-125">
              <LogOut className="size-4" aria-hidden />
            </span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Período"
            options={ranges.map((value) => ({ value: String(value), label: `${value} dias` }))}
            value={String(days)}
            onChange={(value) => setDays(Number(value))}
          />
          <button type="button" onClick={() => void refresh()} disabled={refreshing} className={`${pill} sm:ml-auto`}>
            <RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
            Atualizar
          </button>
        </div>
      </section>

      {stats.status === 'loading' ? (
        <LoadingState />
      ) : (
        <Overview stats={stats.data} days={days} onCleanup={() => void stats.reload()} />
      )}

      <GroupsCard key={version} onChange={() => void stats.reload()} />
    </div>
  )
}
