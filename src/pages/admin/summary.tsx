import { CalendarClock, Hourglass, MessageSquareText, TrendingDown, TrendingUp, Trophy, EyeOff, Sparkles, type LucideIcon } from 'lucide-react'
import type { AdminFeedback, AdminStats } from '@/lib/admin'
import { IconTile, Section } from './ui'
import { games, number, percentOf, relativeDays, type Tone } from './utils'

interface Insight {
  icon: LucideIcon
  tone: Tone
  text: string
  href?: string
}

function buildInsights(stats: AdminStats, days: number, feedback: AdminFeedback | null) {
  const list: Insight[] = []
  const created = stats.days.reduce((total, day) => total + day.groups_created, 0)
  const previous = stats.previous.groups_created

  if (feedback && feedback.unread > 0) {
    list.push({ icon: MessageSquareText, tone: 'blue', text: `${number.format(feedback.unread)} ${feedback.unread === 1 ? 'mensagem nova' : 'mensagens novas'} de feedback para ler`, href: '#feedback' })
  }

  if (previous > 0 && created !== previous) {
    const change = Math.round(((created - previous) / previous) * 100)
    if (Math.abs(change) >= 15) {
      list.push({
        icon: change > 0 ? TrendingUp : TrendingDown,
        tone: change > 0 ? 'green' : 'warm',
        text: `Grupos criados ${change > 0 ? 'subiram' : 'caíram'} ${Math.abs(change)}% em relação aos ${days} dias anteriores`,
      })
    }
  } else if (previous === 0 && created > 0) {
    list.push({ icon: TrendingUp, tone: 'green', text: `${number.format(created)} ${created === 1 ? 'grupo novo' : 'grupos novos'}, contra nenhum nos ${days} dias anteriores` })
  }

  const leader = [...stats.games].sort((a, b) => b.period.groups_created - a.period.groups_created)[0]
  if (leader && created > 0 && leader.period.groups_created > 0) {
    list.push({ icon: Trophy, tone: 'pink', text: `${games[leader.game].label} lidera com ${percentOf(leader.period.groups_created, created)}% dos grupos criados` })
  }

  const { active } = stats
  const seen = percentOf(active.revealed, active.drawn_participants)
  if (active.drawn_participants >= 5 && seen < 60) {
    list.push({ icon: EyeOff, tone: 'warm', text: `Só ${seen}% de quem está em grupo sorteado já viu o resultado` })
  }

  const next = stats.upcoming[0]
  if (next) list.push({ icon: CalendarClock, tone: 'blue', text: `Próxima troca: ${next.name}, ${relativeDays(next.event_date)}`, href: '#trocas' })

  if (active.expiring > 0) {
    list.push({ icon: Hourglass, tone: 'warm', text: `${number.format(active.expiring)} ${active.expiring === 1 ? 'grupo apaga' : 'grupos apagam'} nos próximos 14 dias` })
  }

  return list.slice(0, 5)
}

export function SummaryCard({ stats, days, feedback }: { stats: AdminStats; days: number; feedback: AdminFeedback | null }) {
  const insights = buildInsights(stats, days, feedback)

  return (
    <Section title="Resumo" description="O que merece atenção agora.">
      {insights.length === 0 ? (
        <p className="flex items-center gap-2 rounded-field bg-field px-4 py-6 text-subhead text-label-secondary shadow-soft">
          <Sparkles className="size-4 text-label-tertiary" aria-hidden />
          Tudo tranquilo por aqui.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-field bg-field shadow-soft">
          {insights.map(({ icon, tone, text, href }) => {
            const content = (
              <>
                <IconTile icon={icon} tone={tone} size="sm" />
                <span className="min-w-0 flex-1 text-subhead">{text}</span>
              </>
            )
            const row = 'flex items-center gap-3 px-4 py-3'
            return (
              <li
                key={text}
                className="relative not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[3.75rem] not-first:before:h-px not-first:before:bg-separator/60"
              >
                {href ? (
                  <a href={href} className={`${row} transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-fill/60`}>
                    {content}
                  </a>
                ) : (
                  <div className={row}>{content}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}

export function FunnelCard({ stats, days }: { stats: AdminStats; days: number }) {
  const sum = (key: 'groups_created' | 'participants_joined' | 'draws' | 'reveals') => stats.days.reduce((total, day) => total + day[key], 0)
  const drawable = stats.games.filter((game) => game.game !== 'wheel').reduce((total, game) => total + game.period.groups_created, 0) || sum('groups_created')
  const draws = sum('draws')
  const joined = sum('participants_joined')
  const reveals = sum('reveals')
  const perGroup = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(joined / Math.max(1, sum('groups_created')))
  const steps = [
    { label: 'Grupos criados', value: drawable, base: drawable, rate: null as number | null, hint: 'amigo secreto e das cores', color: '#ff5c5c' },
    { label: 'Sorteios feitos', value: draws, base: drawable, rate: percentOf(draws, drawable), hint: 'dos grupos criados', color: '#bf5af2' },
    { label: 'Pessoas que entraram', value: joined, base: joined, rate: null, hint: `${perGroup} por grupo, em todos os jogos`, color: '#0a84ff' },
    { label: 'Resultados vistos', value: reveals, base: joined, rate: percentOf(reveals, joined), hint: 'das pessoas que entraram', color: '#34c759' },
  ]

  return (
    <Section title="Funil" description={`Do grupo criado ao resultado visto, nos últimos ${days} dias.`}>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => (
          <li key={step.label} className={`flex flex-col gap-1.5 ${index === 2 ? 'mt-3 border-t border-separator/60 pt-4' : ''}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-subhead font-medium">{step.label}</span>
              <span className="shrink-0 text-subhead tabular-nums">
                <span className="font-semibold">{number.format(step.value)}</span>
                {step.rate !== null && <span className="text-label-secondary"> · {step.rate}%</span>}
              </span>
            </div>
            <div className="h-7 overflow-hidden rounded-[8px] bg-fill-strong/70">
              <div
                className="h-full rounded-[8px]"
                style={{ width: `${step.base ? Math.min(100, Math.max((step.value / step.base) * 100, step.value ? 2 : 0)) : 0}%`, background: step.color }}
              />
            </div>
            <span className="text-footnote text-label-tertiary">{step.hint}</span>
          </li>
        ))}
      </ol>
    </Section>
  )
}
