import type { ReactNode } from 'react'
import { optionLabel, rarityMark, sliceColor, wheelCopy } from '@/lib/wheel'
import type { WheelSpin } from '@/services/api'
import { useCopy } from '@/i18n/use-locale'

interface WheelResultProps {
  result: WheelSpin
  count: number
  label: string
  children?: ReactNode
}

export function WheelResult({ result, count, label, children }: WheelResultProps) {
  const t = useCopy(wheelCopy)
  const rare = result.rarity !== 'normal'
  return (
    <div className="animate-reveal">
        <p className={`text-subhead ${result.rarity === 'legendary' ? 'font-semibold text-[#b8860b] dark:text-[#f5c542]' : rare ? 'font-semibold text-warning' : 'text-label-secondary'}`}>
          {result.rarity === 'legendary' ? `${rarityMark.legendary} ${t.legendaryHit}` : result.rarity === 'hard' ? `${rarityMark.hard} ${t.hardHit}` : t.resultLabel}
        </p>
        <p className="mt-1 font-display text-title-1 font-bold break-words">
          <span aria-hidden className="mr-2 inline-block size-3 rounded-full align-middle" style={{ background: sliceColor(result.option_index, count) }} />
          {label || optionLabel(result, t.games)}
        </p>
        {children}
    </div>
  )
}
