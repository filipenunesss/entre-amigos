import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronRight, Plus, RotateCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/field'
import { Wheel } from '@/components/features/wheel'
import { Fireworks } from '@/components/ui/fireworks'
import { chance, foods, maxOptions, nextRarity, rarityMark, restingRotation, sliceColor, sliceSpans, spinRotation, weightedPick, wheelCopy, type Rarity } from '@/lib/wheel'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useLocale } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    teaser: 'Bateu a fome?',
    teaserHint: 'Deixe a roleta escolher o rango',
    title: 'Roleta da comida',
    description: 'Ninguém decide o que pedir? Gire e pronto. Ela gira só no seu celular.',
    spin: 'Sortear a comida',
    again: 'Girar de novo',
    spinning: 'Escolhendo o cardápio…',
    result: 'Hoje é dia de',
    add: 'Adicionar',
    newFood: 'Nova comida',
    placeholder: 'Exemplo: Açaí',
    duplicate: 'Essa comida já está na roleta',
    remove: (label: string) => `Tirar ${label} da roleta`,
    reset: 'Voltar ao cardápio padrão',
    close: 'Fechar',
    full: 'A roleta já está cheia.',
    hint: 'Toque na chance de um prato para deixá-lo mais difícil de cair.',
  },
  en: {
    teaser: 'Hungry?',
    teaserHint: 'Let the wheel pick the food',
    title: 'Food wheel',
    description: "Can't agree on what to order? Just spin. It only spins on your phone.",
    spin: 'Pick the food',
    again: 'Spin again',
    spinning: 'Picking the menu…',
    result: "Tonight it's",
    add: 'Add',
    newFood: 'New food',
    placeholder: 'Example: Poke',
    duplicate: 'That food is already on the wheel',
    remove: (label: string) => `Remove ${label} from the wheel`,
    reset: 'Back to the default menu',
    close: 'Close',
    full: 'The wheel is full.',
    hint: "Tap a dish's chance to make it harder to land.",
  },
})

interface Food {
  label: string
  rarity: Rarity
}

const storageKey = (key: string) => `entramigos:foods:${key}`
const rarities = new Set<string>(['normal', 'hard', 'legendary'])

function readMenu(key: string): Food[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(key)) ?? 'null')
    if (!Array.isArray(parsed)) return null
    const menu = parsed.flatMap((item: unknown): Food[] => {
      if (typeof item === 'string') return [{ label: item, rarity: 'normal' }]
      if (item && typeof item === 'object' && 'label' in item && typeof item.label === 'string') {
        const rarity = 'rarity' in item && typeof item.rarity === 'string' && rarities.has(item.rarity) ? (item.rarity as Rarity) : 'normal'
        return [{ label: item.label, rarity }]
      }
      return []
    })
    return menu.length >= 2 ? menu : null
  } catch {
    return null
  }
}

function writeMenu(key: string, menu: Food[] | null) {
  try {
    if (menu) localStorage.setItem(storageKey(key), JSON.stringify(menu))
    else localStorage.removeItem(storageKey(key))
  } catch {
    return
  }
}

const easeOut = [0.23, 1, 0.32, 1] as const

const plain = (label: string) => label.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim().toLowerCase() || label.trim()

const levelStyle: Record<Rarity, string> = {
  legendary: 'bg-[#f5c542]/25 text-[#8a6500] dark:text-[#f5c542]',
  hard: 'bg-warning/15 text-warning',
  normal: 'bg-fill text-label-secondary hover:bg-fill-strong',
}

export function FoodWheel({ groupKey }: { groupKey: string }) {
  const t = useCopy(copy)
  const w = useCopy(wheelCopy)
  const { locale } = useLocale()
  const [open, setOpen] = useState(false)
  const reduceMotion = useReducedMotion()
  const [custom, setCustom] = useState(() => readMenu(groupKey))
  const menu: Food[] = custom ?? foods[locale].map((label) => ({ label, rarity: 'normal' }))
  const levels = menu.map((food) => food.rarity)
  const [picked, setPicked] = useState<number | null>(null)
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [celebrations, setCelebrations] = useState(0)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)

  const spans = sliceSpans(levels)
  const slices = menu.map((food, index) => ({ ...food, span: spans[index] ?? { start: 0, end: 1 } }))

  function update(next: Food[] | null) {
    setCustom(next)
    writeMenu(groupKey, next)
    setPicked(null)
    setRotation(0)
  }

  function spin() {
    const pick = weightedPick(levels)
    setPicked(pick.index)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRotation(restingRotation(pick.turn))
      setCelebrations((n) => n + 1)
      return
    }
    setSpinning(true)
    setRotation((from) => spinRotation(from, pick.turn))
  }

  function handleAdd(event: FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    if (menu.some((food) => plain(food.label) === plain(trimmed))) return setNameError(t.duplicate)
    update([...menu, { label: trimmed, rarity: 'normal' }])
    setName('')
  }

  const teaser = (
      <motion.button
        key="teaser"
        type="button"
        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
        transition={{ duration: 0.2, ease: easeOut }}
        onClick={() => setOpen(true)}
        className="group flex w-full items-center gap-4 rounded-card bg-bg-secondary p-4 text-left transition active:scale-[0.98] sm:p-5"
      >
        <span aria-hidden className="flex shrink-0 -space-x-3">
          {['🍕', '🍔', '🍣'].map((emoji, index) => (
            <span
              key={emoji}
              className="inline-flex size-11 items-center justify-center rounded-full bg-field text-[1.35rem] shadow-soft ring-2 ring-bg-secondary"
              style={{ transform: `rotate(${(index - 1) * 8}deg)`, zIndex: 3 - index }}
            >
              {emoji}
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-headline font-semibold">{t.teaser}</span>
          <span className="block text-subhead text-label-secondary">{t.teaserHint}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-label-tertiary" aria-hidden />
      </motion.button>
  )

  const done = picked !== null && !spinning
  const result = done ? menu[picked] : null
  const full = menu.length >= maxOptions

  const card = (
    <motion.section
      key="card"
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0, transition: { duration: 0.15 } } : { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.18, ease: easeOut } }}
      transition={{ duration: 0.25, ease: easeOut }}
      style={{ transformOrigin: 'top center' }}
      className="relative rounded-card bg-bg-secondary p-5 sm:p-6"
    >
      <Fireworks trigger={celebrations} hue={result?.rarity === 'legendary' ? 45 : 30} />
      <button type="button" onClick={() => setOpen(false)} aria-label={t.close} className="absolute top-3 right-3 inline-flex size-10 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill hover:text-label">
        <X className="size-5" aria-hidden />
      </button>
      <div className="text-center">
        <h3 className="text-headline font-semibold">
          <span aria-hidden>🍕 </span>
          {t.title}
        </h3>
        <p className="mx-auto mt-1 max-w-xs text-subhead text-label-secondary">{t.description}</p>
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, rotate: -120, scale: 0.85 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: easeOut, delay: 0.05 }}
          className="mx-auto mt-5 w-full max-w-[18rem] pt-3"
        >
          <Wheel
            slices={slices}
            rotation={rotation}
            spinning={spinning}
            winner={done ? picked : null}
            title={t.title}
            onSettled={() => {
              setSpinning(false)
              setCelebrations((n) => n + 1)
            }}
          />
        </motion.div>
        <p aria-live="polite" className="mt-4 min-h-[3.25rem]">
          {result ? (
            <span className="animate-reveal block">
              <span className={`block text-subhead ${result.rarity === 'legendary' ? 'font-semibold text-[#b8860b] dark:text-[#f5c542]' : result.rarity === 'hard' ? 'font-semibold text-warning' : 'text-label-secondary'}`}>
                {result.rarity === 'legendary' ? `${rarityMark.legendary} ${w.legendaryHit}` : result.rarity === 'hard' ? `${rarityMark.hard} ${w.hardHit}` : t.result}
              </span>
              <span className="block font-display text-title-2 font-bold break-words">{result.label}</span>
            </span>
          ) : (
            spinning && <span className="text-subhead text-label-secondary">{t.spinning}</span>
          )}
        </p>
        <Button onClick={spin} disabled={spinning || menu.length < 2} block className="mt-2" icon={<RotateCw className="size-5" aria-hidden />}>
          {picked === null ? t.spin : t.again}
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-4 border-t border-separator/60 pt-5">
        <div>
          <ul className="flex flex-wrap gap-2">
            {menu.map((food, index) => {
              const odds = chance(levels, index)
              return (
                <li key={food.label} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-field py-1 pr-1 pl-3 text-subhead shadow-soft">
                  <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: sliceColor(index, menu.length) }} />
                  <span className="max-w-36 truncate">{food.label}</span>
                  <button
                    type="button"
                    onClick={() => update(menu.map((item, i) => (i === index ? { ...item, rarity: nextRarity[item.rarity] } : item)))}
                    disabled={spinning}
                    aria-label={w.rarityLabel(food.label, w.rarities[food.rarity], odds)}
                    className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-footnote font-semibold tabular-nums transition disabled:opacity-50 ${levelStyle[food.rarity]}`}
                  >
                    {rarityMark[food.rarity] && <span aria-hidden>{rarityMark[food.rarity]}</span>}
                    {odds}%
                  </button>
                  <button
                    type="button"
                    onClick={() => update(menu.filter((_, i) => i !== index))}
                    disabled={spinning || menu.length <= 2}
                    aria-label={t.remove(food.label)}
                    className="inline-flex size-8 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill-strong hover:text-label disabled:opacity-40"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-2 px-1 text-footnote text-label-tertiary">{t.hint}</p>
        </div>
        {full ? (
          <p className="px-1 text-footnote text-label-tertiary">{t.full}</p>
        ) : (
          <form onSubmit={handleAdd} className="flex flex-col gap-3" noValidate>
            <Input
              label={t.newFood}
              placeholder={t.placeholder}
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setNameError(null)
              }}
              error={nameError ?? undefined}
              maxLength={30}
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="done"
            />
            {name.trim() && (
              <div className="animate-reveal">
                <Button type="submit" disabled={spinning} block icon={<Plus className="size-5" aria-hidden />}>
                  {t.add}
                </Button>
              </div>
            )}
          </form>
        )}
        {custom && (
          <button type="button" onClick={() => update(null)} disabled={spinning} className="self-center text-footnote font-medium text-accent hover:underline disabled:opacity-50">
            {t.reset}
          </button>
        )}
      </div>
    </motion.section>
  )

  return (
    <AnimatePresence mode="wait" initial={false}>
      {open ? card : teaser}
    </AnimatePresence>
  )
}
