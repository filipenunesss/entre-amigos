import { Card } from '@/components/ui/card'
import { Emoji } from '@/components/ui/emoji'
import type { GameStats } from '@/lib/admin'
import { decimal, formatDay, games, number, trend } from './utils'

function Trend({ current, previous }: { current: number; previous: number }) {
  const value = trend(current, previous)
  if (value === null) return <span className="text-footnote font-medium text-success">novo</span>
  if (value === 0) return <span className="text-footnote text-label-tertiary">igual</span>
  return (
    <span className={`text-footnote font-semibold tabular-nums ${value > 0 ? 'text-success' : 'text-danger'}`}>
      {value > 0 ? '↑' : '↓'} {Math.abs(value)}%
    </span>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-footnote text-label-secondary">{label}</dt>
      <dd className="text-right text-subhead font-semibold tabular-nums">
        {value}
        {hint && <span className="font-normal text-label-tertiary"> · {hint}</span>}
      </dd>
    </div>
  )
}

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '—')

export function GamesCard({ stats, days, since }: { stats: GameStats[]; days: number; since: string | null }) {
  const created = stats.reduce((sum, game) => sum + game.period.groups_created, 0)

  return (
    <Card title="Jogos" description={`Como cada jogo foi nos últimos ${days} dias, comparado aos ${days} dias anteriores.`}>
      {created > 0 && (
        <div className="mb-5">
          <div className="flex h-3 overflow-hidden rounded-full bg-fill-strong" role="img" aria-label={stats.map((g) => `${games[g.game].label}: ${percent(g.period.groups_created, created)}`).join(', ')}>
            {stats.map((game) =>
              game.period.groups_created ? (
                <div key={game.game} style={{ width: `${(game.period.groups_created / created) * 100}%`, background: games[game.game].color }} />
              ) : null,
            )}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-footnote text-label-secondary">
            {stats.map((game) => (
              <li key={game.game} className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: games[game.game].color }} />
                {games[game.game].short} {percent(game.period.groups_created, created)}
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="grid gap-3 lg:grid-cols-3">
        {stats.map((game) => {
          const meta = games[game.game]
          const wheel = game.game === 'wheel'
          return (
            <li key={game.game} className="flex flex-col rounded-field bg-field p-4 shadow-soft">
              <p className="flex items-center gap-2 text-headline font-semibold">
                <Emoji name={meta.emoji} className="text-[1.35rem]" />
                {meta.label}
              </p>
              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <p className="font-display text-large-title leading-none font-bold tabular-nums">{number.format(game.period.groups_created)}</p>
                  <p className="mt-1 text-footnote text-label-secondary">grupos criados</p>
                </div>
                <Trend current={game.period.groups_created} previous={game.previous.groups_created} />
              </div>
              <dl className="mt-4 flex flex-col gap-2 border-t border-separator/60 pt-3">
                <Stat label="Pessoas que entraram" value={number.format(game.period.participants_joined)} />
                {wheel ? (
                  <>
                    <Stat label="Giros" value={number.format(game.period.spins)} />
                    <Stat label="Lendárias que caíram" value={number.format(game.period.legendary_hits)} hint={`${number.format(game.period.hard_hits)} difíceis`} />
                  </>
                ) : (
                  <>
                    <Stat label="Sorteios" value={number.format(game.period.draws)} />
                    <Stat label="Resultados vistos" value={number.format(game.period.reveals)} />
                    <Stat label="Vieram da roleta" value={number.format(game.period.from_wheel)} />
                  </>
                )}
              </dl>
              <dl className="mt-3 flex flex-col gap-2 border-t border-separator/60 pt-3">
                <Stat label="Ativos agora" value={number.format(game.active.groups)} hint={wheel ? undefined : `${number.format(game.active.drawn)} sorteados`} />
                <Stat label="Média por grupo" value={`${decimal.format(game.active.avg_group_size)} pessoas`} />
                {!wheel && <Stat label="Já viram o resultado" value={percent(game.active.revealed, game.active.drawn_participants)} />}
                <Stat label="Grupos desde o início" value={number.format(game.total.groups_created)} />
              </dl>
            </li>
          )
        })}
      </ul>
      {since && (
        <p className="mt-4 px-1 text-footnote text-label-tertiary">
          Separação por jogo desde {formatDay(since, { day: 'numeric', month: 'long', year: 'numeric' })}. Grupos que já foram apagados antes disso entram só no total geral.
        </p>
      )}
    </Card>
  )
}
