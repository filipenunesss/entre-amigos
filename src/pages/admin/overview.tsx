import { useState } from 'react'
import { CalendarCheck, CalendarClock, Eye, Gift, Hourglass, KeyRound, Shuffle, Sparkles, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useFeedback } from '@/hooks/use-feedback'
import { gameKeys, runCleanup, type AdminGame, type AdminStats, type DayStats, type Metric, type UpcomingGroup } from '@/lib/admin'
import { Emoji } from '@/components/ui/emoji'
import { formatBudget } from '@/lib/format'
import { BarChart } from './bar-chart'
import { DeletionsCard } from './deletions-card'
import { FeedbackCard } from './feedback-card'
import { DevicesCard } from './devices-card'
import { GamesCard } from './games-card'
import { WheelCard } from './wheel-card'
import { IconTile, ProgressRow, Segmented } from './ui'
import { number, decimal, formatDay, type Tone, metrics, relativeDays, formatDateTime, games } from './utils'

export function Overview({ stats, days, onCleanup }: { stats: AdminStats; days: number; onCleanup: () => void }) {
  const [metric, setMetric] = useState<Metric>('groups_created')
  const [chartGame, setChartGame] = useState<'all' | AdminGame>('all')
  const current = metrics.find((item) => item.key === metric) ?? metrics[0]!
  const perGame = metric !== 'recoveries' && metric !== 'link_resets'
  const chartData: DayStats[] =
    chartGame === 'all' || !perGame
      ? stats.days
      : stats.days.map((day) => {
          const value = day.by_game[chartGame]
          return { ...day, groups_created: value?.groups_created ?? 0, participants_joined: value?.participants_joined ?? 0, draws: value?.draws ?? 0, reveals: value?.reveals ?? 0, spins: value?.spins ?? 0 }
        })
  const sumInRange = (key: Metric) => stats.days.reduce((total, day) => total + day[key], 0)
  const { active } = stats
  const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            icon: CalendarCheck,
            tone: 'warm' as Tone,
            label: 'Grupos criados',
            value: stats.totals.groups_created,
            detail: `+${number.format(sumInRange('groups_created'))} em ${days} dias`,
          },
          {
            icon: Sparkles,
            tone: 'blue' as Tone,
            label: 'Grupos ativos',
            value: active.groups,
            detail: `${number.format(active.open)} ${active.open === 1 ? 'aberto' : 'abertos'} · ${number.format(active.drawn)} ${active.drawn === 1 ? 'sorteado' : 'sorteados'}`,
          },
          {
            icon: Users,
            tone: 'green' as Tone,
            label: 'Participantes ativos',
            value: active.participants,
            detail: `${decimal.format(active.avg_group_size)} por grupo`,
          },
          {
            icon: Shuffle,
            tone: 'pink' as Tone,
            label: 'Sorteios feitos',
            value: stats.totals.draws,
            detail: `+${number.format(sumInRange('draws'))} em ${days} dias`,
          },
        ].map(({ icon, tone, label, value, detail }) => (
          <li key={label} className="flex flex-col rounded-card bg-bg-secondary p-4 sm:p-5">
            <p className="flex items-center gap-2 text-subhead font-semibold">
              <IconTile icon={icon} tone={tone} size="sm" />
              <span className="min-w-0 leading-tight">{label}</span>
            </p>
            <p className="mt-auto pt-4 font-display text-large-title leading-none font-bold tabular-nums">{number.format(value)}</p>
            <p className="mt-2 min-h-[2lh] text-footnote text-label-secondary sm:min-h-0">{detail}</p>
          </li>
        ))}
      </ul>

      <FeedbackCard days={days} refresh={stats} />

      {stats.games.length > 0 && <GamesCard stats={stats.games} days={days} since={stats.game_since} />}

      <Card
        title={`${current.title} por dia`}
        description={`Últimos ${days} dias, no horário de Brasília${chartGame !== 'all' && perGame ? ` · ${games[chartGame].label}` : ''}.`}
      >
        <div className="flex flex-col gap-2">
          <Segmented
            label="Métrica"
            options={metrics.map(({ key, label }) => ({ value: key, label }))}
            value={metric}
            onChange={(value) => setMetric(value as Metric)}
          />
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
        <div className="mt-5">
          <BarChart data={chartData} metric={metric} label={current.title} tone={current.tone} />
        </div>
      </Card>

      {stats.wheel && stats.wheel.groups + (stats.games.find((game) => game.game === 'wheel')?.total.groups_created ?? 0) > 0 && (
        <WheelCard wheel={stats.wheel} stats={stats.games} days={days} />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="Engajamento" description="Grupos que existem hoje no sistema.">
          <ul className="rounded-field bg-field shadow-soft">
            <ProgressRow icon={Shuffle} tone="pink" label="Grupos já sorteados" value={active.drawn} total={active.groups} />
            <ProgressRow icon={Gift} tone="warm" label="Com lista de desejos (amigo secreto)" value={active.wishlists} total={active.secret_participants || active.participants} />
            <ProgressRow icon={Eye} tone="green" label="Já viram o resultado" value={active.revealed} total={active.drawn_participants} />
            <ProgressRow icon={CalendarCheck} tone="blue" label="Grupos com data da troca" value={active.with_date} total={active.groups} />
            <ProgressRow icon={KeyRound} tone="blue" label="Participantes com PIN" value={active.with_pin} total={active.participants} />
          </ul>
          <p className="mt-3 px-1 text-footnote text-label-tertiary">
            {percent(active.revealed, active.drawn_participants)}% de quem participa de um grupo sorteado já viu quem tirou ou a sua cor.
          </p>
        </Card>

        <UpcomingCard groups={stats.upcoming} />
      </div>

      <DevicesCard devices={stats.devices} days={days} />

      <DeletionsCard days={days} created={stats.totals.groups_created} refresh={stats} />

      <Card title="Mais números" description="Sorteados são apagados 45 dias depois da troca e os não sorteados, 30 dias depois. Os totais desde o início continuam contando.">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: 'Participantes desde o início', value: number.format(stats.totals.participants_joined) },
            { label: 'Resultados vistos desde o início', value: number.format(stats.totals.reveals) },
            { label: 'Links recuperados com PIN', value: number.format(stats.totals.recoveries) },
            { label: 'Novos links gerados', value: number.format(stats.totals.link_resets) },
            { label: 'Orçamento médio', value: active.avg_budget_cents ? (formatBudget(active.avg_budget_cents) ?? '—') : '—' },
            { label: 'Apagam em 14 dias', value: number.format(active.expiring) },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col rounded-field bg-field px-4 py-3 shadow-soft">
              <dt className="text-footnote text-label-secondary">{label}</dt>
              <dd className="mt-auto pt-1 text-title-2 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {stats.totals.since && (
          <p className="mt-4 px-1 text-footnote text-label-tertiary">
            Contagem desde {formatDay(stats.totals.since, { day: 'numeric', month: 'long', year: 'numeric' })}.
          </p>
        )}
      </Card>

      <MaintenanceCard cleanup={stats.cleanup} expiring={active.expiring} onDone={onCleanup} />
    </>
  )
}

function UpcomingCard({ groups }: { groups: UpcomingGroup[] }) {
  return (
    <Card title="Próximas trocas" description="Os próximos grupos com data marcada.">
      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-field bg-field px-4 py-8 text-center shadow-soft">
          <CalendarClock className="size-6 text-label-tertiary" aria-hidden />
          <p className="text-subhead text-label-secondary">Nenhuma troca marcada por enquanto.</p>
        </div>
      ) : (
        <ul className="rounded-field bg-field shadow-soft">
          {groups.map((group) => {
            const [, month, day] = group.event_date.split('-').map(Number)
            const monthName = new Date(2000, (month ?? 1) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
            return (
              <li
                key={group.id}
                className="relative flex items-center gap-3 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[4.25rem] not-first:before:h-px not-first:before:bg-separator/60"
              >
                <span aria-hidden className="flex w-10 shrink-0 flex-col items-center overflow-hidden rounded-[10px] bg-bg-secondary text-center shadow-soft">
                  <span className="w-full bg-[#ff5c5c] py-0.5 text-[0.625rem] leading-none font-bold tracking-wide text-white uppercase">{monthName}</span>
                  <span className="py-1 text-headline leading-none font-semibold tabular-nums">{day}</span>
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
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-footnote font-medium tabular-nums ${
                    group.status === 'drawn' ? 'bg-success-soft text-success' : 'bg-fill-strong text-label-secondary'
                  }`}
                >
                  {group.status === 'drawn' ? `${group.revealed}/${group.participants} viram` : group.game === 'wheel' ? 'Roleta' : 'Sem sorteio'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function MaintenanceCard({
  cleanup,
  expiring,
  onDone,
}: {
  cleanup: AdminStats['cleanup']
  expiring: number
  onDone: () => void
}) {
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
    <Card title="Manutenção" description="A limpeza automática roda todo dia às 3h (Brasília).">
      <ul className="rounded-field bg-field shadow-soft">
        <li className="flex items-center gap-3 px-4 py-3">
          <IconTile icon={Sparkles} tone="blue" size="sm" />
          <span className="min-w-0 flex-1 text-subhead font-medium">Última limpeza</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-subhead text-label-secondary">
            {cleanup.last_run ? (
              <>
                <span className={`size-2 rounded-full ${ok ? 'bg-success' : 'bg-danger'}`} aria-hidden />
                {formatDateTime(cleanup.last_run)}
                <span className="sr-only">{ok ? 'concluída' : 'com falha'}</span>
              </>
            ) : (
              'Nunca'
            )}
          </span>
        </li>
        <li className="relative flex items-center gap-3 px-4 py-3 before:absolute before:top-0 before:right-0 before:left-[3.75rem] before:h-px before:bg-separator/60">
          <IconTile icon={Hourglass} tone="warm" size="sm" />
          <span className="min-w-0 flex-1 text-subhead font-medium">Grupos que apagam em 14 dias</span>
          <span className="shrink-0 text-subhead font-semibold tabular-nums">{number.format(expiring)}</span>
        </li>
      </ul>
      <Button variant="secondary" block onClick={() => void handleRun()} loading={running} icon={<Sparkles className="size-5" aria-hidden />} className="mt-4">
        Executar limpeza agora
      </Button>
    </Card>
  )
}
