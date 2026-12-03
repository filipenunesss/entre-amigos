import { ArrowRight, Gem, ListPlus, RotateCw, Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Emoji } from '@/components/ui/emoji'
import type { GameStats, WheelStats } from '@/lib/admin'
import { ProgressRow } from './ui'
import { decimal, games, number } from './utils'

export function WheelCard({ wheel, stats, days }: { wheel: WheelStats; stats: GameStats[]; days: number }) {
  const byGame = Object.fromEntries(stats.map((game) => [game.game, game]))
  const spins = byGame.wheel?.period.spins ?? 0
  const legendary = byGame.wheel?.period.legendary_hits ?? 0
  const hard = byGame.wheel?.period.hard_hits ?? 0
  const options = wheel.rarity_options.normal + wheel.rarity_options.hard + wheel.rarity_options.legendary
  const conversions = (['secret', 'colors'] as const).map((game) => ({ game, period: byGame[game]?.period.from_wheel ?? 0, total: byGame[game]?.total.from_wheel ?? 0 }))
  const converted = conversions.reduce((sum, item) => sum + item.total, 0)

  return (
    <Card title="Roleta de jogos" description="Como os grupos montam e usam a roleta hoje.">
      <ul className="rounded-field bg-field shadow-soft">
        <ProgressRow icon={RotateCw} tone="blue" label="Grupos que já giraram" value={wheel.spun} total={wheel.groups} />
        <ProgressRow icon={ListPlus} tone="warm" label="Com opções próprias" value={wheel.with_custom} total={wheel.groups} />
        <ProgressRow icon={Sparkles} tone="pink" label="Com jogos do entramigos" value={wheel.with_app_games} total={wheel.groups} />
        <ProgressRow icon={Gem} tone="green" label="Usam níveis de chance" value={wheel.with_rarity} total={wheel.groups} />
      </ul>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: `Giros em ${days} dias`, value: number.format(spins) },
          { label: 'Opções por roleta', value: decimal.format(wheel.avg_options) },
          { label: 'Lendárias que caíram', value: number.format(legendary) },
          { label: 'Difíceis que caíram', value: number.format(hard) },
        ].map(({ label, value }) => (
          <div key={label} className="flex flex-col rounded-field bg-field px-4 py-3 shadow-soft">
            <dt className="text-footnote text-label-secondary">{label}</dt>
            <dd className="mt-auto pt-1 text-title-2 font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {options > 0 && (
        <div className="mt-4 rounded-field bg-field p-4 shadow-soft">
          <p className="text-footnote text-label-secondary">Níveis das opções nas roletas ativas</p>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-fill-strong">
            <div className="bg-accent" style={{ width: `${(wheel.rarity_options.normal / options) * 100}%` }} />
            <div className="bg-warning" style={{ width: `${(wheel.rarity_options.hard / options) * 100}%` }} />
            <div className="bg-[#f5c542]" style={{ width: `${(wheel.rarity_options.legendary / options) * 100}%` }} />
          </div>
          <p className="mt-2 text-footnote text-label-secondary tabular-nums">
            {number.format(wheel.rarity_options.normal)} normais · 🔥 {number.format(wheel.rarity_options.hard)} difíceis · 💎 {number.format(wheel.rarity_options.legendary)} lendárias
          </p>
        </div>
      )}

      <div className="mt-4 rounded-field bg-field p-4 shadow-soft">
        <p className="text-footnote text-label-secondary">Grupos que seguiram para um jogo pela roleta</p>
        <ul className="mt-2 flex flex-col gap-2">
          {conversions.map(({ game, period, total }) => (
            <li key={game} className="flex items-center gap-3">
              <span aria-hidden className="flex shrink-0 items-center gap-1">
                <Emoji name="dice" className="text-[1.1rem]" />
                <ArrowRight className="size-3.5 text-label-tertiary" />
                <Emoji name={games[game].emoji} className="text-[1.1rem]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-subhead font-medium">{games[game].label}</span>
                <span className="block text-footnote text-label-secondary tabular-nums">
                  {number.format(period)} em {days} dias · {number.format(total)} no total
                </span>
              </span>
            </li>
          ))}
        </ul>
        {converted === 0 && <p className="mt-2 text-footnote text-label-tertiary">Nenhum grupo seguiu para um jogo pela roleta ainda.</p>}
      </div>
    </Card>
  )
}
