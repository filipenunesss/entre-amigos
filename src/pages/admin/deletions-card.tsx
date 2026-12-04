import { useEffect, useState } from 'react'
import { Bot, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { Emoji } from '@/components/ui/emoji'
import { gameKeys, getAdminDeletions, type AdminDeletions } from '@/lib/admin'
import { IconTile, Section } from './ui'
import { formatDay, games, number, type Tone } from './utils'

const reasons = [
  { key: 'organizer', label: 'Pelo organizador', icon: UserRound, tone: 'blue' },
  { key: 'admin', label: 'Por você no admin', icon: ShieldCheck, tone: 'pink' },
  { key: 'cleanup', label: 'Pela limpeza automática', icon: Bot, tone: 'green' },
] as const satisfies readonly { key: string; label: string; icon: unknown; tone: Tone }[]

export function DeletionsCard({ days, created, refresh }: { days: number; created: number; refresh: unknown }) {
  const [state, setState] = useState<{ days: number; data: AdminDeletions } | null>(null)
  const data = state?.data ?? null
  const stale = state !== null && state.days !== days

  useEffect(() => {
    let active = true
    getAdminDeletions(days).then(
      (result) => active && setState({ days, data: result }),
      () => undefined,
    )
    return () => {
      active = false
    }
  }, [days, refresh])

  if (!data) return null

  const sum = (filter: (row: AdminDeletions['rows'][number]) => boolean, field: 'total' | 'period' = 'total') =>
    data.rows.filter(filter).reduce((total, row) => total + row[field], 0)
  const existing = data.existing
  const deleted = sum(() => true)
  const before = Math.max(0, created - existing - deleted)

  return (
    <Section title="Grupos apagados" description={`Contagem desde ${formatDay(data.since, { day: 'numeric', month: 'long' })}. Grupos de teste não entram.`} className={`transition-opacity duration-200 ease-out ${stale ? 'opacity-60' : ''}`}>
      <div className="rounded-field bg-field px-4 py-3 shadow-soft">
        <p className="text-footnote text-label-secondary">Criados desde o início</p>
        <p className="mt-1 text-subhead tabular-nums">
          <span className="text-title-2 font-semibold">{number.format(created)}</span>
          <span className="text-label-secondary">
            {' '}= {number.format(existing)} existem + {number.format(deleted)} apagados{before ? ` + ${number.format(before)} apagados antes da contagem` : ''}
          </span>
        </p>
      </div>
      <ul className="mt-3 rounded-field bg-field shadow-soft">
        {reasons.map(({ key, label, icon, tone }) => (
          <li
            key={key}
            className="relative flex items-center gap-3 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[3.75rem] not-first:before:h-px not-first:before:bg-separator/60"
          >
            <IconTile icon={icon} tone={tone} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block text-subhead font-medium">{label}</span>
              <span className="flex flex-wrap gap-x-3 text-footnote text-label-secondary">
                {gameKeys.map((game) => (
                  <span key={game} className="inline-flex items-center gap-1 tabular-nums">
                    <Emoji name={games[game].emoji} className="text-[0.85rem]" />
                    {number.format(sum((row) => row.reason === key && row.game === game))}
                  </span>
                ))}
              </span>
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block text-subhead font-semibold">{number.format(sum((row) => row.reason === key))}</span>
              <span className="block text-footnote text-label-tertiary">{number.format(sum((row) => row.reason === key, 'period'))} em {days} dias</span>
            </span>
          </li>
        ))}
      </ul>
      {deleted === 0 && (
        <p className="mt-3 flex items-center gap-1.5 px-1 text-footnote text-label-tertiary">
          <Trash2 className="size-3.5" aria-hidden />
          Nenhum grupo apagado desde o início da contagem.
        </p>
      )}
    </Section>
  )
}
