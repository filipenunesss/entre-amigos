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
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-headline font-semibold">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-footnote text-label-secondary">{description}</p>}
        </div>
        <div data-print-hide className="-mt-2 -mr-2 flex shrink-0 items-center">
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

export function IconTile({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone; size?: 'sm' | 'md' }) {
  const { color } = tones[tone]
  return (
    <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px]" style={{ background: `${color}1f`, color }}>
      <Icon className="size-[1.0625rem]" strokeWidth={2.25} />
    </span>
  )
}

export function Stat({ label, value, unit, hint, color, size = 'md' }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; color?: string; size?: 'md' | 'lg' }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-footnote text-label-secondary">
        {color && <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: color }} />}
        <span className="truncate">{label}</span>
      </dt>
      <dd className={`mt-1 font-display leading-none font-semibold tracking-tight tabular-nums ${size === 'lg' ? 'text-large-title' : 'text-title-2'}`}>
        {value}
        {unit && <span className="ml-1 font-sans text-subhead font-medium tracking-normal text-label-secondary">{unit}</span>}
      </dd>
      {hint && <dd className="mt-1 text-footnote text-label-tertiary">{hint}</dd>}
    </div>
  )
}

export function StatGrid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 | 4 }) {
  const grid = { 2: 'grid-cols-2', 3: 'grid-cols-2 sm:grid-cols-3', 4: 'grid-cols-2 sm:grid-cols-4' }[cols]
  return <dl className={`grid gap-x-6 gap-y-5 ${grid}`}>{children}</dl>
}

export function Divider() {
  return <hr className="my-5 border-separator/60" />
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

export function Meter({ label, value, total, color, hint }: { label: string; value: number; total: number; color: string; hint?: string }) {
  const ratio = total ? Math.min(1, value / total) : 0
  return (
    <li className="border-separator/60 py-3 first:pt-0 last:pb-0 not-first:border-t">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-subhead">{label}</span>
        <span className="shrink-0 text-subhead tabular-nums">
          <span className="font-semibold">{Math.round(ratio * 100)}%</span>
          <span className="ml-1.5 text-footnote text-label-tertiary">
            {number.format(value)} de {number.format(total)}
          </span>
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-fill-strong" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={total}>
        <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: color }} />
      </div>
      {hint && <p className="mt-1.5 text-footnote text-label-tertiary">{hint}</p>}
    </li>
  )
}

export function ProgressRow({ tone, label, value, total }: { icon?: LucideIcon; tone: Tone; label: string; value: number; total: number }) {
  return <Meter label={label} value={value} total={total} color={tones[tone].color} />
}

export function Rows({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col">{children}</ul>
}

export function Row({ label, value, hint, icon, tone }: { label: ReactNode; value?: ReactNode; hint?: ReactNode; icon?: LucideIcon; tone?: Tone }) {
  return (
    <li className="flex items-center gap-3 border-separator/60 py-3 first:pt-0 last:pb-0 not-first:border-t">
      {icon && tone && <IconTile icon={icon} tone={tone} />}
      <span className="min-w-0 flex-1">
        <span className="block text-subhead">{label}</span>
        {hint && <span className="block text-footnote text-label-tertiary">{hint}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-right text-subhead font-semibold tabular-nums">{value}</span>}
    </li>
  )
}
