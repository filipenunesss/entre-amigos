import type { LucideIcon } from 'lucide-react'
import { number, tones, type Tone } from './utils'

export function IconTile({ icon: Icon, tone, size = 'md' }: { icon: LucideIcon; tone: Tone; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br text-white shadow-soft ${tones[tone].tile} ${
        size === 'sm' ? 'size-7 rounded-[8px]' : 'size-9 rounded-[10px]'
      }`}
    >
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} strokeWidth={2.25} />
    </span>
  )
}

interface SegmentedProps {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
  stretch?: boolean
}

export function Segmented({ label, options, value, onChange, stretch = false }: SegmentedProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`gap-1 rounded-full bg-fill-strong/70 p-1 ${
        stretch ? 'grid w-full auto-cols-fr grid-flow-col sm:flex sm:w-fit' : 'flex w-fit max-w-full overflow-x-auto'
      }`}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-h-9 shrink-0 rounded-full font-medium whitespace-nowrap transition ${
              stretch ? 'px-1.5 text-footnote sm:px-3.5 sm:text-subhead' : 'px-3.5 text-subhead'
            } ${
              active ? 'bg-bg-elevated text-label shadow-soft' : 'text-label-secondary hover:text-label'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function ProgressRow({ icon, tone, label, value, total }: { icon: LucideIcon; tone: Tone; label: string; value: number; total: number }) {
  const ratio = total ? value / total : 0
  return (
    <li className="relative flex flex-col gap-2 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[3.75rem] not-first:before:h-px not-first:before:bg-separator/60">
      <div className="flex items-center gap-3">
        <IconTile icon={icon} tone={tone} size="sm" />
        <span className="min-w-0 flex-1 text-subhead font-medium">{label}</span>
        <span className="shrink-0 text-subhead text-label-secondary tabular-nums">
          <span className="font-semibold text-label">{number.format(value)}</span> de {number.format(total)}
        </span>
      </div>
      <div
        className="ml-10 h-1.5 overflow-hidden rounded-full bg-fill-strong"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div className={`h-full rounded-full bg-gradient-to-r ${tones[tone].bar}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </li>
  )
}
