import { useEffect, useState } from 'react'
import { Bot, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { Emoji } from '@/components/ui/emoji'
import { gameKeys, getAdminDeletions, type AdminDeletions } from '@/lib/admin'
import { Divider, IconTile, Section, Stat, StatGrid } from './ui'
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
      <StatGrid cols={3}>
        <Stat label="Criados" value={number.format(created)} />
        <Stat label="Existem" value={number.format(existing)} />
        <Stat label="Apagados" value={number.format(deleted)} hint={before ? `+ ${number.format(before)} antes da contagem` : undefined} />
      </StatGrid>
      <Divider />
      <ul>
        {reasons.map(({ key, label, icon, tone }) => (
          <li key={key} className="flex items-center gap-3 border-separator/60 py-3 first:pt-0 last:pb-0 not-first:border-t">
            <IconTile icon={icon} tone={tone} />
            <span className="min-w-0 flex-1">
              <span className="block text-subhead">{label}</span>
              <span className="flex flex-wrap gap-x-3 text-footnote text-label-tertiary">
                {gameKeys.map((game) => (
                  <span key={game} className="inline-flex items-center gap-1 tabular-nums">
                    <Emoji name={games[game].emoji} className="text-[0.8rem]" />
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
        <p className="mt-4 flex items-center gap-1.5 text-footnote text-label-tertiary">
          <Trash2 className="size-3.5" aria-hidden />
          Nenhum grupo apagado desde o início da contagem.
        </p>
      )}
    </Section>
  )
}
