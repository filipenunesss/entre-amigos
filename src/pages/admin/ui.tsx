import { useId, useRef, type ReactNode } from 'react'
import { FileDown, type LucideIcon } from 'lucide-react'
import { exportPdf } from './print'
import { number, tones, type Tone } from './utils'

interface SectionProps {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  id?: string
}

export function Section({ title, description, action, children, className = '', id }: SectionProps) {
  const ref = useRef<HTMLElement>(null)
  const headingId = useId()
  return (
    <section ref={ref} id={id} aria-labelledby={headingId} data-section className={`min-w-0 scroll-mt-20 rounded-card bg-bg-secondary p-5 sm:p-6 ${className}`}>
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-title-2 font-semibold">
            {title}
          </h2>
          {description && <p className="mt-1 text-subhead text-label-secondary">{description}</p>}
        </div>
        <div data-print-hide className="-mt-1 -mr-1 flex shrink-0 items-center gap-1">
          {action}
          <IconButton icon={FileDown} label={`Exportar ${title.toLowerCase()} em PDF`} onClick={() => exportPdf(title, ref.current)} />
        </div>
      </header>
      {children}
    </section>
  )
}

export function IconButton({ icon: Icon, label, onClick, disabled = false, spinning = false }: { icon: LucideIcon; label: string; onClick: () => void; disabled?: boolean; spinning?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="inline-flex size-10 items-center justify-center rounded-full text-label-secondary transition-[transform,color,background-color] duration-150 ease-out active:scale-[0.97] disabled:opacity-50 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-fill-strong/70 [@media(hover:hover)_and_(pointer:fine)]:hover:text-label"
    >
      <Icon className={`size-[1.125rem] ${spinning ? 'animate-spin' : ''}`} aria-hidden />
    </button>
  )
}

export function Sparkline({ values, color, className = '' }: { values: number[]; color: string; className?: string }) {
  const gradient = `spark${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const step = 100 / (values.length - 1)
  const points = values.map((value, index) => `${(index * step).toFixed(2)},${(30 - (value / max) * 26).toFixed(2)}`)
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden className={`h-8 w-full overflow-visible ${className}`}>
      <defs>
        <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,32 ${points.join(' ')} 100,32`} fill={`url(#${gradient})`} />
      <polyline points={points.join(' ')} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Delta({ current, previous, unit = '%' }: { current: number; previous: number | null; unit?: '%' | 'p.p.' }) {
  if (previous === null) return null
  const value = unit === 'p.p.' ? current - previous : previous ? Math.round(((current - previous) / previous) * 100) : current ? null : 0
  if (value === null) return <span className="text-footnote font-semibold text-success">novo</span>
  if (value === 0) return <span className="text-footnote font-medium text-label-tertiary">estável</span>
  return (
    <span className={`text-footnote font-semibold tabular-nums ${value > 0 ? 'text-success' : 'text-danger'}`}>
      {value > 0 ? '↑' : '↓'} {Math.abs(value)}
      {unit === '%' ? '%' : ' p.p.'}
    </span>
  )
}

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
