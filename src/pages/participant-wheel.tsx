import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Fireworks } from '@/components/ui/fireworks'
import { Wheel } from '@/components/features/wheel'
import { WheelResult } from '@/components/features/wheel-result'
import { useWheel } from '@/hooks/use-wheel'
import { wheelCopy } from '@/lib/wheel'
import { subscribeLive } from '@/lib/live'
import type { Wheel as WheelData } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    title: 'Roleta',
    waiting: (organizer: string | null) => `${organizer ?? 'Quem organiza'} vai girar a roleta. Deixe esta página aberta para ver ao vivo.`,
    empty: (organizer: string | null) => `${organizer ?? 'Quem organiza'} ainda está colocando as opções na roleta.`,
    live: 'Ao vivo',
    spinning: 'Girando…',
    alreadySpun: 'A roleta já girou!',
    watch: 'Ver o giro',
    nextGame: (organizer: string | null) => `${organizer ?? 'Quem organiza'} vai começar o jogo por aqui. É só voltar a este link.`,
  },
  en: {
    title: 'Wheel',
    waiting: (organizer: string | null) => `${organizer ?? 'The organizer'} will spin the wheel. Keep this page open to watch live.`,
    empty: (organizer: string | null) => `${organizer ?? 'The organizer'} is still adding options to the wheel.`,
    live: 'Live',
    spinning: 'Spinning…',
    alreadySpun: 'The wheel has already spun!',
    watch: 'Watch the spin',
    nextGame: (organizer: string | null) => `${organizer ?? 'The organizer'} will start the game here. Just come back to this link.`,
  },
})

const seenKey = (token: string) => `entramigos:wheel-seen:${token}`

function readSeen(token: string) {
  try {
    return localStorage.getItem(seenKey(token))
  } catch {
    return null
  }
}

function markSeen(token: string, spinId: string) {
  try {
    localStorage.setItem(seenKey(token), spinId)
  } catch {
    return
  }
}

interface WheelViewProps {
  token: string
  channel: string
  wheel: WheelData
  organizer: string | null
  reload: () => Promise<unknown>
}

export function WheelView({ token, channel, wheel, organizer, reload }: WheelViewProps) {
  const t = useCopy(copy)
  const w = useCopy(wheelCopy)
  const { options, spin } = wheel
  const [seenAtMount] = useState(() => (spin ? readSeen(token) === spin.id : true))
  const [lastSpinId, setLastSpinId] = useState(spin?.id ?? null)
  const state = useWheel(wheel, w.games, seenAtMount ? spin : null)
  const { slices, rotation, spinning, shown, result } = state
  const [live, setLive] = useState(false)

  const reloadRef = useRef(reload)
  useEffect(() => {
    reloadRef.current = reload
  })

  useEffect(() => {
    const stop = subscribeLive(
      channel,
      () => void reloadRef.current(),
      (connected) => {
        setLive(connected)
        if (connected) void reloadRef.current()
      },
    )
    return () => {
      stop()
      setLive(false)
    }
  }, [channel])
  useEffect(() => {
    if (live) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) void reload()
    }, 8000)
    return () => window.clearInterval(timer)
  }, [live, reload])

  useEffect(() => {
    if (shown) markSeen(token, shown.id)
  }, [shown, token])

  if ((spin?.id ?? null) !== lastSpinId) {
    setLastSpinId(spin?.id ?? null)
    if (spin) state.play(spin)
    else state.reset()
  }

  const pending = spin !== null && shown === null && !spinning

  return (
    <Card
      title={t.title}
      action={
        live ? (
          <span className="inline-flex items-center gap-1.5 text-footnote font-medium text-label-secondary">
            <span aria-hidden className="size-2 rounded-full bg-success" />
            {t.live}
          </span>
        ) : undefined
      }
    >
      <Fireworks trigger={state.celebrations} hue={result?.rarity === 'legendary' ? 45 : null} />
      <div className="flex flex-col gap-5">
        <div className="mx-auto w-full max-w-[18rem] pt-3">
          <Wheel
            slices={slices}
            rotation={rotation}
            spinning={spinning}
            winner={result ? result.option_index : null}
            title={w.wheelTitle}
            onSettled={state.settle}
          />
        </div>
        <div aria-live="polite" className="text-center">
          {result ? (
            <WheelResult result={result} count={options.length} label={slices[result.option_index]?.label ?? ''}>
              {result.game && <p className="mx-auto mt-2 max-w-sm text-subhead text-label-secondary">{t.nextGame(organizer)}</p>}
            </WheelResult>
          ) : spinning ? (
            <p className="text-headline font-semibold text-label-secondary">{t.spinning}</p>
          ) : pending ? (
            <div className="flex flex-col items-center gap-3">
              <p className="text-headline font-semibold">{t.alreadySpun}</p>
              <Button onClick={() => spin && state.play(spin)}>{t.watch}</Button>
            </div>
          ) : (
            <p className="mx-auto max-w-sm text-subhead text-label-secondary">{options.length < 2 ? t.empty(organizer) : t.waiting(organizer)}</p>
          )}
        </div>
      </div>
    </Card>
  )
}
