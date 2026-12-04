import { useEffect, useRef, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'
import type { AdminFeedback, AdminStats, Metric } from '@/lib/admin'
import { Delta, Sparkline } from './ui'
import { daysUntil, number, percentOf } from './utils'

function CountUp({ value, suffix = '' }: { value: number; suffix?: string }) {
  const reduce = useReducedMotion()
  const [shown, setShown] = useState(value)
  const from = useRef(value)

  useEffect(() => {
    if (reduce) {
      from.current = value
      return
    }
    const controls = animate(from.current, value, {
      duration: 0.6,
      ease: [0.23, 1, 0.32, 1],
      onUpdate: (latest) => setShown(Math.round(latest)),
    })
    from.current = value
    return () => controls.stop()
  }, [value, reduce])

  return (
    <>
      {number.format(reduce ? value : shown)}
      {suffix}
    </>
  )
}

interface TileProps {
  label: string
  value: number
  previous: number | null
  suffix?: string
  unit?: '%' | 'p.p.'
  detail: string
  color: string
  series?: number[]
  bar?: { love: number; ok: number; bad: number }
}

function Tile({ label, value, previous, suffix, unit, detail, color, series, bar }: TileProps) {
  const rated = bar ? bar.love + bar.ok + bar.bad : 0
  return (
    <li className="flex min-w-0 flex-col rounded-card bg-bg-secondary p-4 sm:p-5">
      <p className="flex min-w-0 items-center gap-2 text-footnote font-semibold text-label-secondary">
        <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color }} />
        <span className="leading-tight">{label}</span>
      </p>
      <p className="mt-3 font-display text-large-title leading-none font-bold tabular-nums">
        <CountUp value={value} suffix={suffix} />
      </p>
      <p className="mt-1.5 min-h-[1lh]">
        <Delta current={value} previous={previous} unit={unit} />
      </p>
      <div className="mt-3 flex h-8 items-end">
        {series ? (
          <Sparkline values={series} color={color} />
        ) : bar && rated > 0 ? (
          <div className="mb-3 flex h-2 w-full overflow-hidden rounded-full bg-fill-strong" aria-hidden>
            <div className="bg-success" style={{ width: `${(bar.love / rated) * 100}%` }} />
            <div className="bg-accent" style={{ width: `${(bar.ok / rated) * 100}%` }} />
            <div className="bg-danger" style={{ width: `${(bar.bad / rated) * 100}%` }} />
          </div>
        ) : null}
      </div>
      <p className="mt-2 text-footnote text-label-tertiary">{detail}</p>
    </li>
  )
}

export function Highlights({ stats, days, feedback }: { stats: AdminStats; days: number; feedback: AdminFeedback | null }) {
  const series = (key: Metric) => stats.days.map((day) => day[key])
  const sum = (key: Metric) => series(key).reduce((total, value) => total + value, 0)
  const vs = (value: number) => `vs. ${number.format(value)} nos ${days} dias anteriores`

  const ratings = (feedback?.summary ?? []).reduce((total, row) => ({ love: total.love + row.love, ok: total.ok + row.ok, bad: total.bad + row.bad }), { love: 0, ok: 0, bad: 0 })
  const rated = ratings.love + ratings.ok + ratings.bad
  const lovePct = percentOf(ratings.love, rated)
  const previousPct = feedback?.previous.total ? percentOf(feedback.previous.love, feedback.previous.total) : null

  const { active } = stats
  const soon = stats.upcoming.filter((group) => {
    const diff = daysUntil(group.event_date)
    return diff >= 0 && diff <= 7
  }).length

  return (
    <div data-section className="flex flex-col gap-3">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Grupos criados" value={sum('groups_created')} previous={stats.previous.groups_created} detail={vs(stats.previous.groups_created)} color="#ff5c5c" series={series('groups_created')} />
        <Tile label="Pessoas que entraram" value={sum('participants_joined')} previous={stats.previous.participants_joined} detail={vs(stats.previous.participants_joined)} color="#0a84ff" series={series('participants_joined')} />
        <Tile label="Sorteios feitos" value={sum('draws')} previous={stats.previous.draws} detail={vs(stats.previous.draws)} color="#bf5af2" series={series('draws')} />
        <Tile
          label="Amaram jogar"
          value={lovePct}
          suffix="%"
          unit="p.p."
          previous={rated ? previousPct : null}
          detail={rated ? `${number.format(rated)} ${rated === 1 ? 'nota' : 'notas'} em ${days} dias` : `Sem notas em ${days} dias`}
          color="#34c759"
          bar={ratings}
        />
      </ul>

      <dl className="grid grid-cols-2 overflow-hidden rounded-card bg-bg-secondary sm:grid-cols-4">
        {[
          { label: 'Grupos ativos', value: number.format(active.groups), hint: `${number.format(active.drawn)} sorteados` },
          { label: 'Pessoas ativas', value: number.format(active.participants), hint: `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(active.avg_group_size)} por grupo` },
          { label: 'Trocas em 7 dias', value: number.format(soon), hint: soon === 1 ? 'grupo com data' : 'grupos com data' },
          { label: 'Apagam em 14 dias', value: number.format(active.expiring), hint: 'pela limpeza automática' },
        ].map(({ label, value, hint }, index) => (
          <div
            key={label}
            className={`flex flex-col px-4 py-3 sm:px-5 ${index % 2 === 1 ? 'border-l border-separator/60' : ''} ${index > 1 ? 'border-t border-separator/60 sm:border-t-0' : ''} ${index === 2 ? 'sm:border-l' : ''}`}
          >
            <dt className="text-footnote text-label-secondary">{label}</dt>
            <dd className="mt-0.5 text-title-2 font-semibold tabular-nums">{value}</dd>
            <dd className="text-footnote text-label-tertiary">{hint}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
