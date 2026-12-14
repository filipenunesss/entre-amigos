import { useId } from 'react'
import { isLight } from '@/lib/colors'
import { rarityMark, sliceColor, spinDuration, type Rarity, type SliceSpan } from '@/lib/wheel'

const gold = '#f5c542'

function point(turn: number, radius: number) {
  const rad = turn * 2 * Math.PI - Math.PI / 2
  return [100 + radius * Math.cos(rad), 100 + radius * Math.sin(rad)] as const
}

function slicePath({ start, end }: SliceSpan, radius = 96) {
  if (end - start >= 0.9999) return `M100 ${100 - radius}a${radius} ${radius} 0 1 1 0 ${radius * 2}a${radius} ${radius} 0 1 1 0-${radius * 2}Z`
  const [x1, y1] = point(start, radius)
  const [x2, y2] = point(end, radius)
  return `M100 100L${x1} ${y1}A${radius} ${radius} 0 ${end - start > 0.5 ? 1 : 0} 1 ${x2} ${y2}Z`
}

function labelSize(text: string, width: number) {
  const arc = 2 * Math.PI * 62 * width
  return Math.max(5.5, Math.min(12, 66 / (Math.max(text.length, 4) * 0.6), arc * 0.62))
}

function shorten(label: string, max: number) {
  return label.length > max ? `${label.slice(0, max - 1).trimEnd()}…` : label
}

export interface WheelSlice {
  label: string
  rarity: Rarity
  span: SliceSpan
}

interface WheelProps {
  slices: WheelSlice[]
  rotation: number
  spinning: boolean
  winner?: number | null
  onSettled?: () => void
  className?: string
  title?: string
}

export function Wheel({ slices, rotation, spinning, winner = null, onSettled, className = '', title }: WheelProps) {
  const id = useId()
  const count = slices.length

  return (
    <div className={`relative aspect-square ${className}`}>
      <svg viewBox="0 0 200 200" className="size-full drop-shadow-[0_18px_30px_rgb(10_20_60/0.22)]" role="img" aria-label={title}>
        <defs>
          <radialGradient id={`${id}-shine`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="99" className="fill-white dark:fill-[#1c1c1e]" />
        <g
          style={{
            transform: `rotate(${rotation}deg)`,
            transformOrigin: '100px 100px',
            transition: spinning ? `transform ${spinDuration}ms cubic-bezier(0.32, 0.12, 0.1, 1)` : 'none',
          }}
          onTransitionEnd={(event) => {
            if (event.propertyName === 'transform') onSettled?.()
          }}
        >
          {count === 0 ? (
            <circle cx="100" cy="100" r="96" className="fill-fill-strong" />
          ) : (
            slices.map(({ label, rarity, span }, index) => {
              const color = sliceColor(index, count)
              const mid = ((span.start + span.end) / 2) * 360
              const dim = winner !== null && winner !== index
              const mark = rarityMark[rarity]
              const text = `${mark ? `${mark} ` : ''}${shorten(label, 22)}`
              return (
                <g key={`${label}-${index}`} style={{ opacity: dim ? 0.45 : 1, transition: 'opacity 300ms ease' }}>
                  <path d={slicePath(span)} fill={color} stroke="rgb(255 255 255 / 0.9)" strokeWidth="1.5" strokeLinejoin="round" />
                  {rarity === 'legendary' && <path d={slicePath(span, 93)} fill="none" stroke={gold} strokeWidth="3" strokeLinejoin="round" />}
                  <text
                    x="122"
                    y="100"
                    transform={`rotate(${mid - 90} 100 100)`}
                    textAnchor="start"
                    dominantBaseline="central"
                    fontSize={labelSize(text, span.end - span.start)}
                    fontWeight={700}
                    fill={isLight(color) ? '#1c1c1e' : '#ffffff'}
                    style={{ fontFamily: 'inherit' }}
                  >
                    {text}
                  </text>
                </g>
              )
            })
          )}
          <circle cx="100" cy="100" r="96" fill={`url(#${id}-shine)`} />
        </g>
        <circle cx="100" cy="100" r="15" className="fill-white dark:fill-[#2c2c2e]" stroke="rgb(0 0 0 / 0.08)" />
        <circle cx="100" cy="100" r="5" className="fill-accent" />
      </svg>
      <svg viewBox="0 0 24 28" aria-hidden className="absolute top-0 left-1/2 w-[9%] -translate-x-1/2 -translate-y-[38%] drop-shadow-[0_3px_4px_rgb(0_0_0/0.3)]">
        <path d="M12 27 2.5 6.5A10 10 0 0 1 12 1a10 10 0 0 1 9.5 5.5Z" className="fill-white dark:fill-[#2c2c2e]" stroke="rgb(0 0 0 / 0.12)" />
        <circle cx="12" cy="9" r="3.5" className="fill-accent" />
      </svg>
    </div>
  )
}

export function WheelMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={className}>
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <path key={index} d={slicePath({ start: index / 6, end: (index + 1) / 6 })} fill={sliceColor(index, 6)} stroke="#fff" strokeWidth="4" />
      ))}
      <circle cx="100" cy="100" r="22" fill="#fff" />
    </svg>
  )
}
