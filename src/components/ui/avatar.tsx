import type { CSSProperties } from 'react'
import { initials } from '@/lib/format'

function hueOf(name: string) {
  let hash = 0
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) % 360
  return hash
}

interface AvatarProps {
  name: string
  size?: 'sm' | 'md'
  className?: string
}

export function Avatar({ name, size = 'md', className = '' }: AvatarProps) {
  const sizes = size === 'sm' ? 'size-8 text-footnote' : 'size-10 text-subhead'
  return (
    <span
      aria-hidden
      style={{ '--hue': hueOf(name) } as CSSProperties}
      className={`avatar inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizes} ${className}`}
    >
      {initials(name)}
    </span>
  )
}

export function AvatarStack({ names, max = 5 }: { names: string[]; max?: number }) {
  const visible = names.slice(0, max)
  const rest = names.length - visible.length
  return (
    <div className="flex items-center">
      {visible.map((name, index) => (
        <Avatar key={`${name}-${index}`} name={name} size="sm" className={`ring-2 ring-bg ${index > 0 ? '-ml-2' : ''}`} />
      ))}
      {rest > 0 && (
        <span className="-ml-2 inline-flex size-8 items-center justify-center rounded-full bg-fill-strong text-footnote font-semibold ring-2 ring-bg">
          +{rest}
        </span>
      )}
    </div>
  )
}
