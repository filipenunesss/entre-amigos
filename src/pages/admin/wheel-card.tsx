import { ArrowRight } from 'lucide-react'
import { Emoji } from '@/components/ui/emoji'
import type { GameStats, WheelStats } from '@/lib/admin'
import { Divider, Meter, Section, Stat, StatGrid } from './ui'
import { decimal, games, number, percentOf, tones } from './utils'

export function WheelCard({ wheel, stats, days }: { wheel: WheelStats; stats: GameStats[]; days: number }) {
  const byGame = Object.fromEntries(stats.map((game) => [game.game, game]))
  const spins = byGame.wheel?.period.spins ?? 0
  const legendary = byGame.wheel?.period.legendary_hits ?? 0
  const hard = byGame.wheel?.period.hard_hits ?? 0
  const options = wheel.rarity_options.normal + wheel.rarity_options.hard + wheel.rarity_options.legendary
  const conversions = (['secret', 'colors'] as const).map((game) => ({ game, period: byGame[game]?.period.from_wheel ?? 0, total: byGame[game]?.total.from_wheel ?? 0 }))

  return (
    <Section title="Roleta de jogos" description="Como os grupos montam e usam a roleta.">
      <StatGrid cols={4}>
        <Stat label={`Giros em ${days} dias`} value={number.format(spins)} size="lg" />
        <Stat label="Opções por roleta" value={decimal.format(wheel.avg_options)} size="lg" />
        <Stat label="Lendárias que caíram" value={number.format(legendary)} size="lg" />
        <Stat label="Difíceis que caíram" value={number.format(hard)} size="lg" />
      </StatGrid>

      <Divider />

      <div className="grid gap-6 lg:grid-cols-2 lg:gap-10">
        <ul>
          <Meter label="Já giraram" value={wheel.spun} total={wheel.groups} color={games.wheel.color} />
          <Meter label="Com opções próprias" value={wheel.with_custom} total={wheel.groups} color={tones.warm.color} />
          <Meter label="Com jogos do entramigos" value={wheel.with_app_games} total={wheel.groups} color={tones.pink.color} />
          <Meter label="Usam níveis de chance" value={wheel.with_rarity} total={wheel.groups} color={tones.green.color} />
        </ul>

        <div className="flex flex-col gap-6">
          {options > 0 && (
            <div>
              <p className="text-footnote text-label-secondary">Níveis das opções</p>
              <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full">
                <div className="rounded-l-full bg-fill-strong" style={{ width: `${(wheel.rarity_options.normal / options) * 100}%` }} />
                <div style={{ width: `${(wheel.rarity_options.hard / options) * 100}%`, background: '#ff9500' }} />
                <div className="rounded-r-full" style={{ width: `${(wheel.rarity_options.legendary / options) * 100}%`, background: '#f5c542' }} />
              </div>
              <p className="mt-2 text-footnote text-label-secondary tabular-nums">
                {percentOf(wheel.rarity_options.normal, options)}% normais · 🔥 {number.format(wheel.rarity_options.hard)} difíceis · 💎 {number.format(wheel.rarity_options.legendary)} lendárias
              </p>
            </div>
          )}
          <div>
            <p className="text-footnote text-label-secondary">Seguiram para um jogo pela roleta</p>
            <ul className="mt-2">
              {conversions.map(({ game, period, total }) => (
                <li key={game} className="flex items-center gap-3 border-separator/60 py-2.5 first:pt-0 last:pb-0 not-first:border-t">
                  <span aria-hidden className="flex shrink-0 items-center gap-1">
                    <Emoji name="dice" className="text-[1rem]" />
                    <ArrowRight className="size-3 text-label-tertiary" />
                    <Emoji name={games[game].emoji} className="text-[1rem]" />
                  </span>
                  <span className="min-w-0 flex-1 text-subhead">{games[game].label}</span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block text-subhead font-semibold">{number.format(period)}</span>
                    <span className="block text-footnote text-label-tertiary">{number.format(total)} no total</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Section>
  )
}
