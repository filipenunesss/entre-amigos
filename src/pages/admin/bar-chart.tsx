import { useState } from 'react'
import type { DayStats, Metric } from '@/lib/admin'
import { number, formatDay, tones, type Tone } from './utils'

function niceMax(value: number) {
  if (value <= 4) return 4
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * power >= value) ?? 10
  return step * power
}

export function BarChart({ data, metric, label, tone }: { data: DayStats[]; metric: Metric; label: string; tone: Tone }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((day) => day[metric])))
  const ticks = [max, max / 2, 0]
  const labelEvery = Math.ceil(data.length / 4)
  const hovered = active === null ? null : data[active]

  return (
    <figure>
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 bottom-6">
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 flex h-0 items-center gap-2" style={{ top: `${100 - (tick / max) * 100}%` }}>
              <span className="w-8 text-right text-footnote text-label-tertiary tabular-nums">{number.format(tick)}</span>
              <span className={`h-px flex-1 ${tick === 0 ? 'bg-separator' : 'bg-separator/50'}`} />
            </div>
          ))}
        </div>

        <div aria-hidden className="ml-10 flex h-52 items-end gap-0.5 pb-6">
          {data.map((day, index) => {
            const value = day[metric]
            const height = value ? Math.max((value / max) * 100, 2) : 0
            return (
              <div
                key={day.day}
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                className="relative flex h-full flex-1 items-end"
              >
                <div
                  className={`w-full rounded-t-[4px] bg-gradient-to-t transition-[opacity,height] duration-500 ease-standard ${tones[tone].bar} ${
                    active !== null && active !== index ? 'opacity-40' : ''
                  }`}
                  style={{ height: `${height}%` }}
                />
                {index % labelEvery === 0 && (
                  <span className="absolute top-full mt-1.5 left-1/2 -translate-x-1/2 text-footnote whitespace-nowrap text-label-tertiary">
                    {formatDay(day.day)}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {hovered && active !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-field bg-label px-3 py-2 text-footnote whitespace-nowrap text-bg shadow-raised"
            style={{ left: `calc(2.5rem + (100% - 2.5rem) * ${(active + 0.5) / data.length})` }}
          >
            <p className="opacity-70">{formatDay(hovered.day, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
            <p className="font-semibold tabular-nums">
              {number.format(hovered[metric])} {label.toLowerCase()}
            </p>
          </div>
        )}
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
