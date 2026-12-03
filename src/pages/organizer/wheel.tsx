import { useState, type FormEvent } from 'react'
import { Plus, RotateCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { FormError } from '@/components/ui/states'
import { Fireworks } from '@/components/ui/fireworks'
import { Wheel } from '@/components/features/wheel'
import { WheelResult } from '@/components/features/wheel-result'
import { useWheel } from '@/hooks/use-wheel'
import { chance, maxOptions, nextRarity, rarityMark, sliceColor, wheelCopy } from '@/lib/wheel'
import { useFeedback } from '@/hooks/use-feedback'
import { preset, type AppGame } from '@/lib/colors'
import { notifyLive } from '@/lib/live'
import { api, type WheelOptionInput } from '@/services/api'
import { useCopy } from '@/i18n/use-locale'
import { errorMessage, type ContentProps } from './copy'

export function WheelPanel({ token, view, reload }: ContentProps) {
  const { toast, confirm } = useFeedback()
  const t = useCopy(wheelCopy)
  const { options, spin } = view.wheel
  const channel = view.group.live_channel
  const wheel = useWheel(view.wheel, t.games, spin)
  const { slices, rotation, spinning, shown, result } = wheel
  const labels = slices.map((slice) => slice.label)
  const rarities = options.map((o) => o.rarity)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)


  async function save(next: WheelOptionInput[], quiet = false) {
    setBusy(true)
    setError(null)
    try {
      await api.saveWheelOptions(token, next)
      notifyLive(channel, 'options')
      wheel.reset()
      await reload()
      if (!quiet) toast(t.saved)
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  const current: WheelOptionInput[] = options.map(({ label, game, rarity }) => ({ label, game, rarity }))

  function toggleGame(game: AppGame) {
    const has = options.some((o) => o.game === game)
    void save(has ? current.filter((o) => o.game !== game) : [...current, { label: null, game, rarity: 'normal' }])
  }

  async function handleAdd(event: FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    if (labels.some((l) => l.toLowerCase() === trimmed.toLowerCase())) return setNameError(t.duplicate)
    if (await save([...current, { label: trimmed, game: null, rarity: 'normal' }])) setName('')
  }

  async function handleSpin() {
    setBusy(true)
    setError(null)
    try {
      const next = (await api.spinWheel(token)).spin
      if (!next) return
      notifyLive(channel, 'spin')
      wheel.play(next)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleContinue(game: AppGame) {
    const label = t.games[game]
    const ok = await confirm({ title: t.continueTitle(label), message: t.continueMessage, confirmLabel: t.continueConfirm })
    if (!ok) return
    setBusy(true)
    setError(null)
    try {
      await api.continueWithGame(token, game === 'colors' ? preset('rainbow') : undefined)
      notifyLive(channel, 'game')
      await reload()
      toast(t.continued(label))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const full = options.length >= maxOptions

  return (
    <Card title={t.title} description={t.description}>
      <Fireworks trigger={wheel.celebrations} hue={result?.rarity === 'legendary' ? 45 : null} />
      <div className="flex flex-col gap-6">
        <div className="mx-auto w-full max-w-[18rem] pt-3">
          <Wheel
            slices={slices}
            rotation={rotation}
            spinning={spinning}
            winner={result ? result.option_index : null}
            title={t.wheelTitle}
            onSettled={wheel.settle}
          />
        </div>

        <div aria-live="polite" className="text-center">
          {result ? (
            <WheelResult result={result} count={options.length} label={labels[result.option_index] ?? ''} />
          ) : (
            spinning && <p className="text-headline font-semibold text-label-secondary">{t.spinning}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {result?.game && !spinning && (
            <Button onClick={() => handleContinue(result.game as AppGame)} loading={busy} block>
              {t.continue(t.games[result.game])}
            </Button>
          )}
          <Button
            variant={result?.game ? 'ghost' : 'primary'}
            onClick={handleSpin}
            loading={busy && !spinning}
            disabled={options.length < 2 || spinning}
            block
            icon={<RotateCw className="size-5" aria-hidden />}
          >
            {shown ? t.spinAgain : t.spin}
          </Button>
          {options.length < 2 && <p className="text-center text-footnote text-label-tertiary">{t.needTwo}</p>}
        </div>

        <FormError message={error} />

        <div className="flex flex-col gap-5 border-t border-separator/60 pt-5">
          <div>
            <p className="mb-2 px-1 text-subhead font-medium text-label-secondary">{t.appGames}</p>
            <div role="group" aria-label={t.appGames} className="flex flex-wrap gap-2">
              {(['secret', 'colors'] as const).map((game) => (
                <button
                  key={game}
                  type="button"
                  onClick={() => toggleGame(game)}
                  disabled={busy || spinning || (full && !options.some((o) => o.game === game))}
                  aria-pressed={options.some((o) => o.game === game)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full bg-fill px-3.5 text-subhead font-medium transition hover:bg-fill-strong active:scale-[0.97] disabled:opacity-60 aria-pressed:bg-accent aria-pressed:text-white"
                >
                  {t.games[game]}
                </button>
              ))}
            </div>
            <p className="mt-2 px-1 text-footnote text-label-tertiary">{t.appGamesHint}</p>
          </div>

          <div>
            <p className="mb-2 px-1 text-subhead font-medium text-label-secondary tabular-nums">{t.optionsLabel(options.length)}</p>
            <ul className="flex flex-wrap gap-2">
              {options.map((option, index) => {
                const label = labels[index] ?? ''
                const odds = chance(rarities, index)
                return (
                  <li key={option.id} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-field py-1 pr-1 pl-3 text-subhead shadow-soft">
                    <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: sliceColor(index, options.length) }} />
                    <span className="max-w-40 truncate">{label}</span>
                    <button
                      type="button"
                      onClick={() => void save(current.map((o, i) => (i === index ? { ...o, rarity: nextRarity[o.rarity] } : o)), true)}
                      disabled={busy || spinning}
                      aria-label={t.rarityLabel(label, t.rarities[option.rarity], odds)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-footnote font-semibold tabular-nums transition disabled:opacity-50 ${
                        option.rarity === 'legendary'
                          ? 'bg-[#f5c542]/25 text-[#8a6500] dark:text-[#f5c542]'
                          : option.rarity === 'hard'
                            ? 'bg-warning/15 text-warning'
                            : 'bg-fill text-label-secondary hover:bg-fill-strong'
                      }`}
                    >
                      {rarityMark[option.rarity] && <span aria-hidden>{rarityMark[option.rarity]}</span>}
                      {odds}%
                    </button>
                    <button
                      type="button"
                      onClick={() => void save(current.filter((_, i) => i !== index))}
                      disabled={busy || spinning}
                      aria-label={t.remove(label)}
                      className="inline-flex size-8 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill-strong hover:text-label disabled:opacity-50"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
            <p className="mt-2 px-1 text-footnote text-label-tertiary">{t.rarityHint}</p>
          </div>

          {full ? (
            <p className="px-1 text-footnote text-label-tertiary">{t.full}</p>
          ) : (
            <form onSubmit={handleAdd} className="flex flex-col gap-3" noValidate>
              <Input
                label={t.newOption}
                placeholder={t.newOptionPlaceholder}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setNameError(null)
                }}
                error={nameError ?? undefined}
                maxLength={40}
                autoComplete="off"
                autoCapitalize="sentences"
                enterKeyHint="done"
              />
              {name.trim() && (
                <div className="animate-reveal">
                  <Button type="submit" loading={busy} disabled={spinning} block icon={<Plus className="size-5" aria-hidden />}>
                    {t.add}
                  </Button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </Card>
  )
}
