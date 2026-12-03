import { isLight, mix } from '@/lib/colors'

interface GiftIconProps {
  hex: string
  className?: string
}

export function GiftIcon({ hex, className = 'size-10' }: GiftIconProps) {
  const light = isLight(hex)
  const lid = mix(hex, '#ffffff', 0.18)
  const shade = mix(hex, '#000000', 0.12)
  const ribbon = light ? mix(hex, '#000000', 0.28) : '#ffffff'
  const outline = light ? mix(hex, '#000000', 0.18) : 'none'

  return (
    <svg viewBox="0 0 40 40" aria-hidden className={className}>
      <path d="M20 11c-2.6-5.2-9.4-6.4-9.4-2.2 0 3 4.8 3.2 9.4 2.2Z" fill="none" stroke={ribbon} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 11c2.6-5.2 9.4-6.4 9.4-2.2 0 3-4.8 3.2-9.4 2.2Z" fill="none" stroke={ribbon} strokeWidth="2.4" strokeLinejoin="round" />
      <rect x="7" y="18" width="26" height="18" rx="3" fill={hex} stroke={outline} strokeWidth="1" />
      <rect x="7" y="18" width="26" height="4" fill={shade} opacity="0.5" />
      <rect x="5" y="11" width="30" height="8" rx="2.5" fill={lid} stroke={outline} strokeWidth="1" />
      <rect x="17.5" y="11" width="5" height="25" fill={ribbon} opacity={light ? 0.75 : 0.95} />
    </svg>
  )
}
