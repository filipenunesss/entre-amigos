import { useEffect, useState } from 'react'
import { Check, MessageSquareText } from 'lucide-react'
import { Emoji } from '@/components/ui/emoji'
import { useFeedback } from '@/hooks/use-feedback'
import { getAdminFeedback, markFeedbackRead, type AdminFeedback, type FeedbackGame } from '@/lib/admin'
import { ratingEmojis } from '@/lib/feedback'
import { Segmented, Section } from './ui'
import { formatDateTime, games, number } from './utils'

const filters: { value: FeedbackGame | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'secret', label: 'Secreto' },
  { value: 'colors', label: 'Cores' },
  { value: 'wheel', label: 'Roleta' },
  { value: 'site', label: 'Rodapé' },
]

const moments = { reveal: 'depois de ver o resultado', all_revealed: 'quando todos viram', spin: 'depois do giro', footer: 'pelo rodapé' } as const
const roles = { organizer: 'Organizador', participant: 'Participante', visitor: 'Visitante' } as const

function setRead(data: AdminFeedback, ids: string[], read: boolean): AdminFeedback {
  let changed = 0
  const messages = data.messages.map((item) => {
    if (!ids.includes(item.id) || item.read === read) return item
    changed += 1
    return { ...item, read }
  })
  return { ...data, messages, unread: Math.max(0, data.unread + (read ? -changed : changed)) }
}

export function FeedbackCard({ days, refresh }: { days: number; refresh: unknown }) {
  const { toast } = useFeedback()
  const [game, setGame] = useState<FeedbackGame | 'all'>('all')
  const [state, setState] = useState<{ key: string; data: AdminFeedback } | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const key = `${days}:${game}`
  const data = state?.data ?? null
  const stale = state !== null && state.key !== key

  useEffect(() => {
    let active = true
    getAdminFeedback(days, game).then(
      (result) => {
        if (!active) return
        setState({ key: `${days}:${game}`, data: result })
        setFailed(false)
      },
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [days, game, refresh, attempt])

  async function markRead(ids: string[]) {
    if (ids.length === 0) return
    setState((current) => current && { key: current.key, data: setRead(current.data, ids, true) })
    try {
      await markFeedbackRead(ids)
    } catch (err) {
      setState((current) => current && { key: current.key, data: setRead(current.data, ids, false) })
      toast(err instanceof Error ? err.message : 'Não foi possível marcar como lido.')
    }
  }

  const totals = (data?.summary ?? []).reduce(
    (sum, row) => ({ love: sum.love + row.love, ok: sum.ok + row.ok, bad: sum.bad + row.bad }),
    { love: 0, ok: 0, bad: 0 },
  )
  const rated = totals.love + totals.ok + totals.bad
  const lovePct = rated ? Math.round((totals.love / rated) * 100) : 0
  const prevPct = data?.previous.total ? Math.round((data.previous.love / data.previous.total) * 100) : null
  const delta = prevPct === null ? 0 : lovePct - prevPct
  const unreadIds = data?.messages.filter((item) => !item.read).map((item) => item.id) ?? []

  return (
    <Section
      id="feedback"
      title="Feedback"
      description="O que as pessoas dizem depois de jogar. Mensagens não lidas primeiro."
      action={
        data && data.unread > 0 ? (
          <span className="shrink-0 px-1 text-footnote font-semibold text-accent tabular-nums">
            {number.format(data.unread)} {data.unread === 1 ? 'nova' : 'novas'}
          </span>
        ) : undefined
      }
    >
      {!data ? (
        failed ? (
          <div className="flex flex-col items-start gap-2 rounded-field bg-field p-4 shadow-soft">
            <p className="text-subhead text-label-secondary">Não foi possível carregar o feedback.</p>
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="min-h-9 text-subhead font-semibold text-accent">
              Tentar de novo
            </button>
          </div>
        ) : (
          <p className="text-subhead text-label-tertiary">Carregando…</p>
        )
      ) : (
        <div className={`transition-opacity duration-200 ease-out ${stale ? 'opacity-60' : ''}`} aria-busy={stale}>
          <div className="rounded-field bg-field p-4 shadow-soft">
            {rated === 0 ? (
              <p className="text-subhead text-label-secondary">Nenhuma nota nos últimos {days} dias.</p>
            ) : (
              <>
                <p className="text-footnote text-label-secondary">Amaram nos últimos {days} dias</p>
                <p className="mt-1 flex items-baseline gap-2 tabular-nums">
                  <span className="text-title-2 font-semibold">{lovePct}%</span>
                  <span className="text-footnote text-label-secondary">
                    de {number.format(rated)} {rated === 1 ? 'nota' : 'notas'}
                    {delta !== 0 ? ` · ${delta > 0 ? '+' : '−'}${Math.abs(delta)} p.p. vs. período anterior` : ''}
                  </span>
                </p>
                <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-fill-strong">
                  <div className="bg-success" style={{ width: `${(totals.love / rated) * 100}%` }} />
                  <div className="bg-accent" style={{ width: `${(totals.ok / rated) * 100}%` }} />
                  <div className="bg-danger" style={{ width: `${(totals.bad / rated) * 100}%` }} />
                </div>
                <p className="mt-2 text-footnote text-label-secondary tabular-nums">
                  {ratingEmojis[2]} {number.format(totals.love)} · {ratingEmojis[1]} {number.format(totals.ok)} · {ratingEmojis[0]} {number.format(totals.bad)}
                </p>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-footnote text-label-secondary tabular-nums">
                  {data.summary.map((row) => (
                    <li key={row.game} className="inline-flex items-center gap-1.5">
                      {row.game === 'site' ? <span aria-hidden>💬</span> : <Emoji name={games[row.game].emoji} className="text-[0.9rem]" />}
                      {row.game === 'site' ? 'Rodapé' : games[row.game].short} {number.format(row.total)}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Segmented label="Filtrar por jogo" options={filters} value={game} onChange={(value) => setGame(value as FeedbackGame | 'all')} />
            {unreadIds.length > 1 && (
              <button type="button" onClick={() => void markRead(unreadIds)} className="min-h-9 px-1 text-footnote font-semibold text-accent">
                Marcar todas como lidas
              </button>
            )}
          </div>

          {data.messages.length === 0 ? (
            <p className="mt-4 flex items-center gap-2 px-1 text-subhead text-label-tertiary">
              <MessageSquareText className="size-4" aria-hidden />
              Nenhuma mensagem ainda.
            </p>
          ) : (
            <ul className="mt-3 overflow-hidden rounded-field bg-field shadow-soft">
              {data.messages.map((item) => (
                <li
                  key={item.id}
                  className="relative flex gap-3 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-4 not-first:before:h-px not-first:before:bg-separator/60"
                >
                  <span aria-hidden className="w-7 shrink-0 pt-0.5 text-center text-[1.35rem] leading-none">
                    {item.rating ? ratingEmojis[item.rating - 1] : '💬'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-subhead break-words whitespace-pre-line ${item.read ? 'text-label-secondary' : 'font-medium text-label'}`}>{item.message}</p>
                    <p className="mt-1 text-footnote text-label-tertiary">
                      {item.game && <Emoji name={games[item.game].emoji} className="mr-1 inline-block align-[-0.1em] text-[0.8rem]" />}
                      {roles[item.role]} {moments[item.moment]}
                      {item.group ? ` · ${item.group}` : ''} · {formatDateTime(item.at)}
                    </p>
                  </div>
                  {!item.read && (
                    <button
                      type="button"
                      onClick={() => void markRead([item.id])}
                      aria-label="Marcar como lida"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-accent hover:bg-accent-soft"
                    >
                      <Check className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Section>
  )
}
