import { useState } from 'react'
import { FileDown, LogOut, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { useAutoRefresh } from '@/hooks/use-auto-refresh'
import { useResource } from '@/hooks/use-resource'
import { adminClient, getAdminStats } from '@/lib/admin'
import { GroupsCard } from './groups-card'
import { Overview } from './overview'
import { IconButton, Segmented } from './ui'
import { exportPdf } from './print'

const ranges = [7, 30, 90]

export function Dashboard({ email }: { email: string }) {
  const { toast } = useFeedback()
  const [days, setDays] = useState(30)
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const stats = useResource(
    () =>
      getAdminStats(days).then((result) => {
        setUpdatedAt(new Date())
        return result
      }),
    String(days),
  )
  const data = stats.status === 'ready' ? stats.data : null

  useAutoRefresh(stats.reload, 60_000)

  const signOut = () => void adminClient.auth.signOut()

  async function refresh() {
    setRefreshing(true)
    const ok = await stats.reload()
    setRefreshing(false)
    toast(ok ? 'Dados atualizados' : 'Não foi possível atualizar. Mostrando os últimos dados.')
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
      <section data-section className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-3 lg:items-center">
          <div className="min-w-0">
            <h1 className="font-display text-large-title font-bold sm:text-hero">Painel</h1>
            <p className="mt-1 truncate text-subhead text-label-secondary">
              {updatedAt ? `Atualizado às ${updatedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Carregando'} · {email}
            </p>
          </div>
          <div data-print-hide className="-mr-1 flex shrink-0 items-center">
            <div className="mr-3 hidden lg:block">
              <Segmented
              label="Período"
              options={ranges.map((value) => ({ value: String(value), label: `${value} dias` }))}
              value={String(days)}
              onChange={(value) => setDays(Number(value))}
            />
            </div>
            <IconButton icon={RefreshCw} label="Atualizar" onClick={() => void refresh()} disabled={refreshing} spinning={refreshing} />
            <IconButton icon={FileDown} label="Exportar o painel em PDF" onClick={() => exportPdf(`painel ${days} dias`)} disabled={!data} />
            <IconButton icon={LogOut} label="Sair" onClick={signOut} />
          </div>
        </div>
        <div data-print-hide className="lg:hidden">
          <Segmented
            label="Período"
            options={ranges.map((value) => ({ value: String(value), label: `${value} dias` }))}
            value={String(days)}
            onChange={(value) => setDays(Number(value))}
          />
        </div>
        <p className="hidden text-subhead text-label-secondary print:block">Últimos {days} dias</p>
      </section>

      {!data ? <LoadingState /> : <Overview stats={data} days={days} onCleanup={() => void stats.reload()} />}

      <GroupsCard refresh={data} onChange={() => void stats.reload()} />
    </div>
  )
}
