import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { GiftIcon } from '@/components/ui/gift-icon'
import { WheelMark } from '@/components/features/wheel'
import { colorName, preset } from '@/lib/colors'
import type { Locale } from '@/i18n/locale'

interface PreviewProps {
  playing: boolean
  onDone: () => void
}

const flip = { type: 'spring', duration: 0.5, bounce: 0 } as const
const initials = ['B', 'C', 'D', 'L']

export function SecretPreview({ playing, onDone }: PreviewProps) {
  const [round, setRound] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!playing) return
    const timers = [
      setTimeout(() => setOpen(true), 100),
      setTimeout(() => setOpen(false), 1700),
      setTimeout(() => {
        setRound((value) => value + 1)
        onDone()
      }, 2300),
    ]
    return () => timers.forEach(clearTimeout)
  }, [playing, onDone])

  return (
    <span aria-hidden className="flex -space-x-2 [perspective:200px]">
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className="relative size-8 [transform-style:preserve-3d]"
          animate={{ rotateY: index === 1 && open ? 180 : 0 }}
          transition={flip}
          style={{ zIndex: index === 1 ? 2 : 1 }}
        >
          <span className="absolute inset-0 inline-flex items-center justify-center rounded-full bg-fill-strong text-footnote font-semibold text-label-secondary ring-2 ring-bg-secondary [backface-visibility:hidden]">
            ?
          </span>
          <span className="absolute inset-0 inline-flex items-center justify-center rounded-full bg-accent text-footnote font-bold text-white ring-2 ring-bg-secondary [backface-visibility:hidden] [transform:rotateY(180deg)]">
            {initials[round % initials.length]}
          </span>
        </motion.span>
      ))}
    </span>
  )
}

const palette = preset('rainbow').filter((color) => color.key !== 'white')

export function ColorsPreview({ playing, onDone, locale }: PreviewProps & { locale: Locale }) {
  const [index, setIndex] = useState(1)
  const [landed, setLanded] = useState(false)

  useEffect(() => {
    if (!playing) return
    const delays = [70, 80, 90, 105, 125, 150, 185, 230, 290]
    const timers: ReturnType<typeof setTimeout>[] = [setTimeout(() => setLanded(false), 0)]
    let at = 0
    delays.forEach((delay, step) => {
      at += delay
      timers.push(
        setTimeout(() => {
          setIndex((value) => {
            let next = (value + 1 + Math.floor(Math.random() * 3)) % palette.length
            while (next === 0 || next === 2) next = (next + 1) % palette.length
            return next
          })
          if (step === delays.length - 1) setLanded(true)
        }, at),
      )
    })
    timers.push(
      setTimeout(() => {
        setLanded(false)
        onDone()
      }, at + 1600),
    )
    return () => timers.forEach(clearTimeout)
  }, [playing, onDone])

  const color = palette[index]!
  const sides = [palette[0]!, palette[2]!]

  return (
    <span aria-hidden className="flex items-center gap-2">
      <span className="flex -space-x-1.5">
        <GiftIcon hex={sides[0]!.hex} className="size-8" />
        <motion.span animate={landed ? { scale: [1, 1.1, 1] } : { scale: 1 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
          <GiftIcon hex={color.hex} className="size-8" />
        </motion.span>
        <GiftIcon hex={sides[1]!.hex} className="size-8" />
      </span>
      <AnimatePresence initial={false}>
        {landed && (
          <motion.span
            key={color.hex}
            className="text-footnote font-semibold text-label-secondary"
            initial={{ opacity: 0, x: -4, filter: 'blur(4px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, filter: 'blur(4px)' }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            {colorName(color, locale)}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  )
}

export function WheelPreview({ playing, onDone }: PreviewProps) {
  const [rotation, setRotation] = useState(0)

  useEffect(() => {
    if (!playing) return
    const start = setTimeout(() => setRotation((value) => value + 720 + Math.floor(Math.random() * 6) * 60 + 30), 50)
    const finish = setTimeout(onDone, 2600)
    return () => {
      clearTimeout(start)
      clearTimeout(finish)
    }
  }, [playing, onDone])

  return (
    <motion.span aria-hidden className="block size-8" animate={{ rotate: rotation }} transition={{ duration: 1.8, ease: [0.12, 0.75, 0.1, 1] }}>
      <WheelMark className="size-8" />
    </motion.span>
  )
}
