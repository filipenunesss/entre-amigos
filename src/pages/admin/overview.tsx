import { useEffect, useRef, useState } from 'react'
import { CalendarCheck, CalendarClock, Eye, Gift, Hourglass, KeyRound, Shuffle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFeedback } from '@/hooks/use-feedback'
import { gameKeys, getAdminFeedback, runCleanup, type AdminGame, type AdminStats, type DayStats, type Metric, type UpcomingGroup } from '@/lib/admin'
import { Emoji } from '@/components/ui/emoji'
import { formatBudget } from '@/lib/format'
import { useResource } from '@/hooks/use-resource'
import { BarChart } from './bar-chart'
import { Highlights } from './highlights'
import { FunnelCard, SummaryCard } from './summary'
import { DeletionsCard } from './deletions-card'
import { FeedbackCard } from './feedback-card'
import { DevicesCard } from './devices-card'
import { GamesCard } from './games-card'
import { WheelCard } from './wheel-card'
import { IconTile, ProgressRow, Segmented, Section } from './ui'
import { number, decimal, formatDay, metrics, relativeDays, formatDateTime, games } from './utils'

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

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <SummaryCard stats={stats} days={days} feedback={feedbackData} />
        <FunnelCard stats={stats} days={days} />
      </div>

      <ActivityCard stats={stats} days={days} />

      {stats.games.length > 0 && <GamesCard stats={stats.games} days={days} since={stats.game_since} />}

      <FeedbackCard days={days} refresh={stats} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Section title="Engajamento" description="Grupos que existem hoje no sistema.">
          <ul className="rounded-field bg-field shadow-soft">
            <ProgressRow icon={Shuffle} tone="pink" label="Grupos já sorteados" value={active.drawn} total={active.groups} />
            <ProgressRow icon={Gift} tone="warm" label="Com lista de desejos (amigo secreto)" value={active.wishlists} total={active.secret_participants || active.participants} />
            <ProgressRow icon={Eye} tone="green" label="Já viram o resultado" value={active.revealed} total={active.drawn_participants} />
            <ProgressRow icon={CalendarCheck} tone="blue" label="Grupos com data da troca" value={active.with_date} total={active.groups} />
            <ProgressRow icon={KeyRound} tone="blue" label="Participantes com PIN" value={active.with_pin} total={active.participants} />
          </ul>
        </Section>
        <UpcomingCard groups={stats.upcoming} />
      </div>

      {stats.wheel && stats.wheel.groups + (stats.games.find((game) => game.game === 'wheel')?.total.groups_created ?? 0) > 0 && (
        <WheelCard wheel={stats.wheel} stats={stats.games} days={days} />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <DevicesCard devices={stats.devices} days={days} />
        <DeletionsCard days={days} created={stats.totals.groups_created} refresh={stats} />
      </div>

      <Section title="Mais números" description="Sorteados são apagados 45 dias depois da troca e os não sorteados, 30 dias depois. Os totais desde o início continuam contando.">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: 'Grupos desde o início', value: number.format(stats.totals.groups_created) },
            { label: 'Participantes desde o início', value: number.format(stats.totals.participants_joined) },
            { label: 'Sorteios desde o início', value: number.format(stats.totals.draws) },
            { label: 'Resultados vistos desde o início', value: number.format(stats.totals.reveals) },
            { label: 'Links recuperados com PIN', value: number.format(stats.totals.recoveries) },
            { label: 'Orçamento médio', value: active.avg_budget_cents ? (formatBudget(active.avg_budget_cents) ?? '—') : '—' },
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
      </Section>

      <MaintenanceCard cleanup={stats.cleanup} expiring={active.expiring} onDone={onCleanup} />
    </>
  )
}

function ActivityCard({ stats, days }: { stats: AdminStats; days: number }) {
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
  const total = chartData.reduce((sum, day) => sum + day[metric], 0)
  const peak = chartData.reduce<DayStats | null>((best, day) => (day[metric] > (best?.[metric] ?? 0) ? day : best), null)

  return (
    <Section title="Atividade por dia" description={`Últimos ${days} dias, no horário de Brasília.`}>
      <div className="flex flex-col gap-2" data-print-hide>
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
      <dl className="mt-5 grid grid-cols-3 gap-3">
        {[
          { label: 'Total', value: number.format(total) },
          { label: 'Média por dia', value: decimal.format(total / Math.max(1, chartData.length)) },
          { label: 'Melhor dia', value: peak ? formatDay(peak.day, { day: '2-digit', month: '2-digit' }) : '—', hint: peak ? `(${number.format(peak[metric])})` : undefined },
        ].map(({ label, value, hint }) => (
          <div key={label} className="min-w-0">
            <dt className="truncate text-footnote text-label-secondary">{label}</dt>
            <dd className="mt-0.5 text-title-2 font-semibold tabular-nums">
              {value}
              {hint && <span className="ml-1 text-footnote font-normal text-label-tertiary">{hint}</span>}
            </dd>
          </div>
        ))}
      </dl>
      <p className="sr-only print:not-sr-only print:mt-2 print:text-footnote">
        {current.title}
        {chartGame !== 'all' && perGame ? ` · ${games[chartGame].label}` : ''}
      </p>
      <div className="mt-5">
        <BarChart data={chartData} metric={metric} label={current.title} tone={current.tone} />
      </div>
    </Section>
  )
}

function UpcomingCard({ groups }: { groups: UpcomingGroup[] }) {
  return (
    <Section id="trocas" title="Próximas trocas" description="Os próximos grupos com data marcada.">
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
    </Section>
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
    <Section title="Manutenção" description="A limpeza automática roda todo dia às 3h (Brasília).">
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
    </Section>
  )
}
