import { useState } from 'react'
import type { WheelSlice } from '@/components/features/wheel'
import type { AppGame } from '@/lib/colors'
import { optionLabel, restingRotation, sliceSpans, spinRotation, spinTurn } from '@/lib/wheel'
import type { Wheel, WheelSpin } from '@/services/api'

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useWheel(wheel: Wheel, games: Record<AppGame, string>, initial: WheelSpin | null) {
  const { options } = wheel
  const spans = sliceSpans(options.map((o) => o.rarity))
  const slices: WheelSlice[] = options.map((o, index) => ({ label: optionLabel(o, games), rarity: o.rarity, span: spans[index] ?? { start: 0, end: 1 } }))
  const [shown, setShown] = useState<WheelSpin | null>(initial)
  const [rotation, setRotation] = useState(() => (initial ? restingRotation(spinTurn(initial, spans)) : 0))
  const [spinning, setSpinning] = useState(false)
  const [celebrations, setCelebrations] = useState(0)

  function play(spin: WheelSpin) {
    setShown(spin)
    const turn = spinTurn(spin, spans)
    if (reducedMotion()) {
      setRotation(restingRotation(turn))
      setCelebrations((n) => n + 1)
      return
    }
    setSpinning(true)
    setRotation((from) => spinRotation(from, turn))
  }

  function settle() {
    setSpinning(false)
    setCelebrations((n) => n + 1)
  }

  function reset() {
    setShown(null)
  }

  const stale = shown !== null && (shown.option_count !== options.length || slices[shown.option_index]?.label !== optionLabel(shown, games))
  const result = spinning || stale ? null : shown

  return { slices, rotation, spinning, shown, result, celebrations, play, settle, reset }
}
