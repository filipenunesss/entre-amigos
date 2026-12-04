import { useState } from 'react'
import type { DayStats, Metric } from '@/lib/admin'
import { decimal, number, formatDay } from './utils'

function niceMax(value: number) {
  if (value <= 4) return 4
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * power >= value) ?? 10
  return step * power
}

export function BarChart({ data, metric, label, color }: { data: DayStats[]; metric: Metric; label: string; color: string }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((day) => day[metric])))
  const ticks = [max, max / 2, 0]
  const labelEvery = Math.ceil(data.length / 4)
  const hovered = active === null ? null : data[active]
  const total = data.reduce((sum, day) => sum + day[metric], 0)
  const peak = data.reduce<DayStats | null>((best, day) => (day[metric] > (best?.[metric] ?? 0) ? day : best), null)

  return (
    <figure>
      <div aria-hidden className="mb-4 flex min-h-12 items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-footnote text-label-secondary">
            {hovered ? formatDay(hovered.day, { weekday: 'long', day: 'numeric', month: 'short' }) : `Total em ${data.length} dias`}
          </p>
          <p className="mt-0.5 font-display text-large-title leading-none font-semibold tracking-tight tabular-nums">
            {number.format(hovered ? hovered[metric] : total)}
            <span className="ml-1.5 font-sans text-subhead font-medium tracking-normal text-label-secondary">{label.toLowerCase()}</span>
          </p>
        </div>
        {!hovered && peak && (
          <p className="shrink-0 text-right text-footnote text-label-secondary tabular-nums">
            {decimal.format(total / Math.max(1, data.length))} por dia
            <br />
            pico em {formatDay(peak.day, { day: '2-digit', month: '2-digit' })}
          </p>
        )}
      </div>

      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 bottom-6">
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 flex h-0 items-center gap-2" style={{ top: `${100 - (tick / max) * 100}%` }}>
              <span className={`h-px flex-1 ${tick === 0 ? 'bg-separator' : 'bg-separator/40'}`} />
              <span className="w-7 text-right text-footnote text-label-tertiary tabular-nums">{number.format(tick)}</span>
            </div>
          ))}
        </div>

        <div aria-hidden className="mr-9 flex h-44 items-end gap-[3px] pb-6 sm:h-56 xl:h-64">
          {data.map((day, index) => {
            const value = day[metric]
            const height = value ? Math.max((value / max) * 100, 1.5) : 0
            return (
              <div key={day.day} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)} className="relative flex h-full flex-1 items-end">
                <div
                  className="w-full rounded-t-[3px] transition-opacity duration-150 ease-out"
                  style={{ height: `${height}%`, background: color, opacity: active !== null && active !== index ? 0.3 : 1 }}
                />
                {index % labelEvery === 0 && (
                  <span className="absolute top-full mt-1.5 left-0 text-footnote whitespace-nowrap text-label-tertiary">{formatDay(day.day)}</span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <table className="sr-only">
        <caption>{label} por dia</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">{label}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((day) => (
            <tr key={day.day}>
              <td>{formatDay(day.day, { day: 'numeric', month: 'long' })}</td>
              <td>{day[metric]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
