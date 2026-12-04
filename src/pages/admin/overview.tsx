import { useEffect, useRef, useState } from 'react'
import { CalendarClock, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Emoji } from '@/components/ui/emoji'
import { useFeedback } from '@/hooks/use-feedback'
import { useResource } from '@/hooks/use-resource'
import { gameKeys, getAdminFeedback, runCleanup, type AdminGame, type AdminStats, type DayStats, type Metric, type UpcomingGroup } from '@/lib/admin'
import { formatBudget } from '@/lib/format'
import { BarChart } from './bar-chart'
import { DeletionsCard } from './deletions-card'
import { DevicesCard } from './devices-card'
import { FeedbackCard } from './feedback-card'
import { GamesCard } from './games-card'
import { Highlights } from './highlights'
import { FunnelCard, SummaryCard } from './summary'
import { Meter, Section, Segmented, Stat, StatGrid } from './ui'
import { WheelCard } from './wheel-card'
import { formatDateTime, formatDay, games, metrics, number, relativeDays, tones } from './utils'

export function Overview({ stats, days, onCleanup }: { stats: AdminStats; days: number; onCleanup: () => void }) {
  const feedback = useResource(() => getAdminFeedback(days, 'all'), String(days))
  const reloadFeedback = feedback.reload
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    void reloadFeedback()
  }, [stats, reloadFeedback])

  const feedbackData = feedback.status === 'ready' ? feedback.data : null
  const { active } = stats

  return (
    <>
      <Highlights stats={stats} days={days} feedback={feedbackData} />

      <div className="grid gap-4 lg:grid-cols-2">
        <SummaryCard stats={stats} days={days} feedback={feedbackData} />
        <FunnelCard stats={stats} days={days} />
      </div>

      <ActivityCard stats={stats} days={days} />

      {stats.games.length > 0 && <GamesCard stats={stats.games} days={days} since={stats.game_since} />}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Section title="Engajamento" description="Grupos que existem hoje no sistema.">
          <ul>
            <Meter label="Grupos já sorteados" value={active.drawn} total={active.groups} color={tones.purple.color} />
            <Meter label="Já viram o resultado" value={active.revealed} total={active.drawn_participants} color={tones.green.color} hint="de quem está em grupo sorteado" />
            <Meter label="Com lista de desejos" value={active.wishlists} total={active.secret_participants || active.participants} color={tones.warm.color} hint="no amigo secreto" />
            <Meter label="Grupos com data da troca" value={active.with_date} total={active.groups} color={tones.blue.color} />
            <Meter label="Pessoas com PIN" value={active.with_pin} total={active.participants} color={tones.gray.color} />
          </ul>
        </Section>
        <UpcomingCard groups={stats.upcoming} />
        <div className="grid lg:col-span-2 xl:col-span-1">
          <DevicesCard devices={stats.devices} days={days} />
        </div>
      </div>

      <FeedbackCard days={days} refresh={stats} />

      {stats.wheel && stats.wheel.groups + (stats.games.find((game) => game.game === 'wheel')?.total.groups_created ?? 0) > 0 && (
        <WheelCard wheel={stats.wheel} stats={stats.games} days={days} />
      )}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <DeletionsCard days={days} created={stats.totals.groups_created} refresh={stats} />
        <Section
          title="Desde o início"
          description={
            stats.totals.since
              ? `Contagem desde ${formatDay(stats.totals.since, { day: 'numeric', month: 'long', year: 'numeric' })}. Grupos apagados continuam contando.`
              : 'Grupos apagados continuam contando.'
          }
        >
          <StatGrid>
            <Stat label="Grupos" value={number.format(stats.totals.groups_created)} />
            <Stat label="Participantes" value={number.format(stats.totals.participants_joined)} />
            <Stat label="Sorteios" value={number.format(stats.totals.draws)} />
            <Stat label="Resultados vistos" value={number.format(stats.totals.reveals)} />
            <Stat label="Links recuperados" value={number.format(stats.totals.recoveries)} hint="com PIN" />
            <Stat label="Orçamento médio" value={active.avg_budget_cents ? (formatBudget(active.avg_budget_cents) ?? '—') : '—'} hint="grupos ativos" />
          </StatGrid>
        </Section>
        <MaintenanceCard cleanup={stats.cleanup} expiring={active.expiring} onDone={onCleanup} className="lg:col-span-2 xl:col-span-1" />
      </div>
    </>
  )
}

function ActivityCard({ stats, days }: { stats: AdminStats; days: number }) {
  const [metric, setMetric] = useState<Metric>('groups_created')
  const [chartGame, setChartGame] = useState<'all' | AdminGame>('all')
  const current = metrics.find((item) => item.key === metric) ?? metrics[0]!
  const perGame = metric !== 'recoveries' && metric !== 'link_resets'
  const filtered = chartGame !== 'all' && perGame
  const chartData: DayStats[] = filtered
    ? stats.days.map((day) => {
        const value = day.by_game[chartGame]
        return { ...day, groups_created: value?.groups_created ?? 0, participants_joined: value?.participants_joined ?? 0, draws: value?.draws ?? 0, reveals: value?.reveals ?? 0, spins: value?.spins ?? 0 }
      })
    : stats.days

  return (
    <Section title="Atividade por dia" description={`Últimos ${days} dias, no horário de Brasília${filtered ? ` · ${games[chartGame].label}` : ''}.`}>
      <div className="mb-6 flex flex-col gap-2" data-print-hide>
        <Segmented label="Métrica" options={metrics.map(({ key, label }) => ({ value: key, label }))} value={metric} onChange={(value) => setMetric(value as Metric)} />
        {perGame && (
          <Segmented
            label="Jogo"
            options={[{ value: 'all', label: 'Todos' }, ...gameKeys.map((game) => ({ value: game, label: games[game].short }))]}
            value={chartGame}
            onChange={(value) => setChartGame(value as 'all' | AdminGame)}
            stretch
          />
        )}
      </div>
      <BarChart data={chartData} metric={metric} label={current.title} color={filtered ? games[chartGame].color : tones[current.tone].color} />
    </Section>
  )
}

function UpcomingCard({ groups }: { groups: UpcomingGroup[] }) {
  return (
    <Section id="trocas" title="Próximas trocas" description="Grupos com a data da troca mais perto.">
      {groups.length === 0 ? (
        <p className="flex items-center gap-2 py-6 text-subhead text-label-secondary">
          <CalendarClock className="size-4 text-label-tertiary" aria-hidden />
          Nenhuma troca marcada por enquanto.
        </p>
      ) : (
        <ul>
          {groups.map((group) => {
            const [, month, day] = group.event_date.split('-').map(Number)
            const monthName = new Date(2000, (month ?? 1) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
            const drawn = group.status === 'drawn'
            return (
              <li key={group.id} className="flex items-center gap-3 border-separator/60 py-3 first:pt-0 last:pb-0 not-first:border-t">
                <span aria-hidden className="flex w-11 shrink-0 flex-col items-center leading-none">
                  <span className="text-footnote font-semibold text-[#ff5c5c] uppercase">{monthName}</span>
                  <span className="mt-0.5 font-display text-title-2 font-semibold tabular-nums">{day}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-subhead font-semibold">
                    <Emoji name={games[group.game].emoji} className="text-[0.95rem]" />
                    <span className="truncate">{group.name}</span>
                  </p>
                  <p className="text-footnote text-label-secondary">
                    {relativeDays(group.event_date)} · {group.participants} {group.participants === 1 ? 'pessoa' : 'pessoas'}
                  </p>
                </div>
                <span className={`shrink-0 text-right text-footnote tabular-nums ${drawn ? 'text-success' : 'text-label-tertiary'}`}>
                  {drawn ? (
                    <>
                      <span className="block text-subhead font-semibold">
                        {group.revealed}/{group.participants}
                      </span>
                      viram
                    </>
                  ) : group.game === 'wheel' ? (
                    'Roleta'
                  ) : (
                    'Sem sorteio'
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}

function MaintenanceCard({ cleanup, expiring, onDone, className }: { cleanup: AdminStats['cleanup']; expiring: number; onDone: () => void; className?: string }) {
  const { toast, confirm } = useFeedback()
  const [running, setRunning] = useState(false)
  const ok = cleanup.last_status === 'succeeded'

  async function handleRun() {
    const confirmed = await confirm({
      title: 'Executar a limpeza agora?',
      message: 'Os grupos que já passaram do prazo são apagados para sempre, como acontece todo dia às 3h. Os totais do painel continuam contando.',
      confirmLabel: 'Executar limpeza',
      tone: 'danger',
    })
    if (!confirmed) return
    setRunning(true)
    try {
      const result = await runCleanup()
      toast(result.groups ? `${result.groups} ${result.groups === 1 ? 'grupo apagado' : 'grupos apagados'}` : 'Nenhum grupo para apagar')
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível executar a limpeza.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <Section title="Manutenção" description="A limpeza automática roda todo dia às 3h (Brasília)." className={`flex flex-col ${className ?? ''}`}>
      <StatGrid>
        <Stat
          label="Última limpeza"
          value={cleanup.last_run ? formatDateTime(cleanup.last_run) : 'Nunca'}
          hint={cleanup.last_run ? <span className={ok ? 'text-success' : 'text-danger'}>{ok ? 'Concluída' : 'Com falha'}</span> : undefined}
        />
        <Stat label="Apagam em 14 dias" value={number.format(expiring)} unit={expiring === 1 ? 'grupo' : 'grupos'} />
      </StatGrid>
      <div className="mt-auto pt-6" data-print-hide>
        <Button variant="secondary" block onClick={() => void handleRun()} loading={running} icon={<Sparkles className="size-5" aria-hidden />}>
          Executar limpeza agora
        </Button>
      </div>
    </Section>
  )
}
