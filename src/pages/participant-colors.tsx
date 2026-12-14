import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Eye, EyeOff, ImageDown, Palette } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Fireworks } from '@/components/ui/fireworks'
import { MatchCardSheet } from '@/components/features/match-card-sheet'
import { GiftIcon } from '@/components/ui/gift-icon'
import { cardColors, colorName, hue } from '@/lib/colors'
import { formatBudget, links } from '@/lib/format'
import type { ColorCardData } from '@/lib/match-card'
import { api, type ColorReveal as ColorRevealData, type GroupColor } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useErrorText, useLocale } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    drawDone: 'O sorteio foi feito!',
    tapToReveal: 'Toque para descobrir a sua cor.',
    alreadyRevealed: 'Você já viu a sua cor, mas pode conferir de novo quando quiser.',
    reveal: 'Ver minha cor',
    yourColor: 'Sua cor é',
    gifts: (n: number) => `${n} ${n === 1 ? 'presente' : 'presentes'} nessa cor, um para cada colega`,
    budget: (each: string, total: string) => `Até ${each} cada · ${total} no total`,
    teamTitle: 'Cores da turma',
    you: 'Você',
    footer: 'Cada colega te dá um presente da cor dele',
    tip: 'Vale embalagem, laço ou papel na cor.',
    saveCard: 'Salvar cartão',
    hiddenColor: 'Oculta',
    showTeam: 'Mostrar as cores da turma',
    hideTeam: 'Ocultar as cores da turma',
  },
  en: {
    drawDone: 'The draw is done!',
    tapToReveal: 'Tap to find out your color.',
    alreadyRevealed: "You've already seen your color, but you can check again anytime.",
    reveal: 'See my color',
    yourColor: 'Your color is',
    gifts: (n: number) => `${n} ${n === 1 ? 'gift' : 'gifts'} in this color, one for each person`,
    budget: (each: string, total: string) => `Up to ${each} each · ${total} in total`,
    teamTitle: "Everyone's colors",
    you: 'You',
    footer: 'Each person gives you a gift in their color',
    tip: 'Wrapping, ribbon or paper in the color counts too.',
    saveCard: 'Save card',
    hiddenColor: 'Hidden',
    showTeam: "Show everyone's colors",
    hideTeam: "Hide everyone's colors",
  },
})

interface ColorRevealProps {
  onRevealed?: () => void
  token: string
  myName: string
  revealed: ColorRevealData | null
  budgetCents: number | null
  groupName: string
  inviteCode: string
  eventDate: string | null
}

const easeOut = [0.23, 1, 0.32, 1] as const

const spinDelays = [90, 100, 110, 125, 145, 170, 200, 240, 290, 350, 420]

export function ColorReveal({ onRevealed, token, myName, revealed, budgetCents, groupName, inviteCode, eventDate }: ColorRevealProps) {
  const t = useCopy(copy)
  const { locale } = useLocale()
  const errorText = useErrorText()
  const [data, setData] = useState<ColorRevealData | null>(null)
  const [seen, setSeen] = useState(false)
  const [spinning, setSpinning] = useState<GroupColor | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [celebrations, setCelebrations] = useState(0)
  const [card, setCard] = useState<ColorCardData | null>(null)
  const [showTeam, setShowTeam] = useState(false)
  const timers = useRef<number[]>([])
  const reduceMotion = useReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState<number | null>(null)

  useEffect(() => {
    const node = contentRef.current
    if (!node) return
    const observer = new ResizeObserver(() => setContentHeight(node.offsetHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const [lastRevealed, setLastRevealed] = useState(revealed)
  if (revealed !== lastRevealed) {
    setLastRevealed(revealed)
    if (!revealed) {
      setData(null)
      setSeen(false)
    } else if (data) {
      setData(revealed)
    }
  }
  const alreadyRevealed = seen || revealed !== null

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), [])

  const onRevealedRef = useRef(onRevealed)
  useEffect(() => {
    onRevealedRef.current = onRevealed
  })
  useEffect(() => {
    if (data) onRevealedRef.current?.()
  }, [data])

  async function reveal() {
    setLoading(true)
    setError(null)
    try {
      const result = await api.revealColor(token)
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const colors = result.team.map((m) => m.color)
      if (reduce || alreadyRevealed || colors.length < 2) {
        setSeen(true)
        setData(result)
        if (!alreadyRevealed) setCelebrations((n) => n + 1)
        return
      }
      let elapsed = 0
      spinDelays.forEach((delay, index) => {
        elapsed += delay
        timers.current.push(
          window.setTimeout(() => {
            const pick = colors[(index * 2 + 1) % colors.length] ?? result.color
            const next = index >= spinDelays.length - 3 && pick.id === result.color.id ? (colors[(index * 2 + 2) % colors.length] ?? pick) : pick
            setSpinning(index === spinDelays.length - 1 ? result.color : next)
          }, elapsed),
        )
      })
      timers.current.push(
        window.setTimeout(() => {
          setSeen(true)
          setSpinning(null)
          setData(result)
          setCelebrations((n) => n + 1)
        }, elapsed + 380),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo deu errado')
    } finally {
      setLoading(false)
    }
  }

  const shownHex = spinning?.hex ?? data?.color.hex ?? null
  const palette = shownHex ? cardColors(shownHex) : null
  const dark = palette?.ink !== '#ffffff' && palette !== null
  const tint = (alpha: number) => (dark ? `rgb(0 0 0 / ${alpha * 0.55})` : `rgb(255 255 255 / ${alpha})`)

  return (
    <section
      aria-live="polite"
      className={`relative scroll-mt-20 overflow-hidden rounded-card p-6 sm:p-8 ${palette ? '' : 'gift-card text-white'}`}
      style={palette ? { background: palette.background, color: palette.ink, boxShadow: palette.shadow } : undefined}
    >
      <Fireworks trigger={celebrations} hue={data ? hue(data.color.hex) : null} />
      <motion.div
        initial={false}
        animate={{ height: contentHeight ?? 'auto' }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.45, ease: easeOut }}
        className="relative overflow-hidden"
      >
        <div ref={contentRef}>
      <AnimatePresence mode="wait" initial={false}>
        {data && !spinning ? (
          <motion.div
            key="color"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, filter: 'blur(6px)' }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.4, ease: easeOut }}
            className="relative text-center"
          >
            <Result data={data} myName={myName} budgetCents={budgetCents} tint={tint} showTeam={showTeam} onToggleTeam={() => setShowTeam((v) => !v)} />
            <button
              type="button"
              onClick={() =>
                setCard({
                  kind: 'colors',
                  locale,
                  groupName,
                  color: { name: colorName(data.color, locale), hex: data.color.hex },
                  team: data.team.map((m) => ({ name: m.name, colorName: colorName(m.color, locale), hex: m.color.hex, me: m.name === myName })),
                  teamHidden: !showTeam,
                  budgetCents,
                  eventDate,
                  inviteCode,
                  link: links.participant(token),
                })
              }
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-subhead font-medium transition hover:brightness-110 active:scale-[0.97]"
              style={{ background: tint(0.18) }}
            >
              <ImageDown className="size-4" aria-hidden />
              {t.saveCard}
            </button>
          </motion.div>
        ) : spinning ? (
          <motion.div key="spin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="relative py-10 text-center" aria-hidden>
            <p className="text-subhead opacity-85">{t.yourColor}</p>
            <p className="mt-2 font-display text-large-title font-bold break-words sm:text-hero">{colorName(spinning, locale)}</p>
          </motion.div>
        ) : (
          <motion.div key="hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }} transition={{ duration: 0.15, ease: easeOut }} className="relative text-center">
            <span className="mx-auto inline-flex size-16 items-center justify-center rounded-[20px] bg-white/18 shadow-[0_10px_24px_-12px_rgb(10_40_120/0.6)] ring-1 ring-white/25 ring-inset">
              <Palette className="size-8" aria-hidden />
            </span>
            <h2 className="mt-4 text-title-2 font-semibold">{t.drawDone}</h2>
            <p className="mx-auto mt-1 max-w-sm text-subhead opacity-85">{alreadyRevealed ? t.alreadyRevealed : t.tapToReveal}</p>
            <Button data-reveal onClick={reveal} loading={loading} className="mt-5 bg-white! text-(--gift-ink)! hover:opacity-90">
              {t.reveal}
            </Button>
            {error && <p className="mt-3 text-subhead font-medium text-white">{errorText(error)}</p>}
          </motion.div>
        )}
      </AnimatePresence>
        </div>
      </motion.div>
      <MatchCardSheet data={card} onClose={() => setCard(null)} />
    </section>
  )
}

interface ResultProps {
  data: ColorRevealData
  myName: string
  budgetCents: number | null
  tint: (alpha: number) => string
  showTeam: boolean
  onToggleTeam: () => void
}

function Result({ data, myName, budgetCents, tint, showTeam, onToggleTeam }: ResultProps) {
  const t = useCopy(copy)
  const { locale } = useLocale()
  const others = data.team.length - 1
  const each = formatBudget(budgetCents)
  const total = budgetCents !== null && others > 0 ? formatBudget(budgetCents * others) : null
  const team = [...data.team].sort((a, b) => Number(b.name === myName) - Number(a.name === myName))

  return (
    <>
      <p className="text-subhead opacity-85">{t.yourColor}</p>
      <p className="mt-1 font-display text-large-title font-bold break-words sm:text-hero">{colorName(data.color, locale)}</p>
      {others > 0 && <p className="mt-2 text-subhead opacity-90">{t.gifts(others)}</p>}
      {each && total && <p className="mt-1 text-footnote opacity-80">{t.budget(each, total)}</p>}

      <div className="mt-6 flex items-center justify-center gap-1">
        <h3 className="text-headline font-semibold">{t.teamTitle}</h3>
        <button
          type="button"
          onClick={onToggleTeam}
          aria-pressed={showTeam}
          aria-label={showTeam ? t.hideTeam : t.showTeam}
          title={showTeam ? t.hideTeam : t.showTeam}
          className="-mr-3 inline-flex size-11 items-center justify-center rounded-full transition active:scale-95"
        >
          {showTeam ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
      </div>
      <div className="relative mx-auto mt-6 max-w-md">
        <svg viewBox="0 0 48 24" aria-hidden className="absolute -top-[1.375rem] left-1/2 h-6 w-12 -translate-x-1/2">
          <path d="M24 22c-4-9-15-12-15-5 0 5 8 6 15 5Zm0 0c4-9 15-12 15-5 0 5-8 6-15 5Z" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" opacity="0.92" />
        </svg>
        <div className="relative h-5 rounded-full" style={{ background: tint(0.24) }}>
          <span aria-hidden className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2 bg-current opacity-90" />
        </div>
        <ul className="mx-2 grid grid-cols-3 gap-x-1 gap-y-4 rounded-b-[22px] px-2 pt-5 pb-5" style={{ background: tint(0.12), boxShadow: `inset 0 0 0 1px ${tint(0.16)}` }}>
          {team.map((member) => {
            const me = member.name === myName
            const visible = me || showTeam
            return (
              <li key={member.name} className="flex min-w-0 flex-col items-center">
                {visible ? (
                  <GiftIcon hex={member.color.hex} className="size-10" />
                ) : (
                  <span className="relative inline-flex size-10 items-center justify-center" aria-hidden>
                    <GiftIcon hex="#c7c7cc" className="size-10" />
                    <span className="absolute inset-x-0 top-[1.0625rem] text-center text-footnote font-bold text-white">?</span>
                  </span>
                )}
                <span className={`mt-1 w-full truncate text-subhead ${me ? 'font-bold' : 'font-medium'}`}>{me ? t.you : member.name}</span>
                <span className="w-full truncate text-footnote opacity-75">{visible ? colorName(member.color, locale) : t.hiddenColor}</span>
              </li>
            )
          })}
        </ul>
      </div>
      <p className="mt-5 text-footnote opacity-85">{t.footer}</p>
      <p className="mt-0.5 text-footnote opacity-70">{t.tip}</p>
    </>
  )
}
