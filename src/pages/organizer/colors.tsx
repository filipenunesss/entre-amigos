import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Pipette, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { GiftIcon } from '@/components/ui/gift-icon'
import { FormError } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { closestColor, colorName, isLight, matchingPreset, preset, presetIds, similarThreshold, type PaletteColor, type PresetId } from '@/lib/colors'
import { api } from '@/services/api'
import { useCopy, useLocale } from '@/i18n/use-locale'
import { copy, errorMessage, type ContentProps } from './copy'

const maxColors = 30

export function Colors({ token, view, reload }: ContentProps) {
  const { toast } = useFeedback()
  const { locale } = useLocale()
  const t = useCopy(copy).colors
  const { group, participants } = view
  const isOpen = group.status === 'open'
  const palette: PaletteColor[] = view.colors.map(({ key, name, hex }) => ({ key, name, hex }))
  const active = matchingPreset(palette)
  const missing = Math.max(0, participants.length - palette.length)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showColors, setShowColors] = useState(false)

  async function save(next: PaletteColor[], message: string) {
    setBusy(true)
    setError(null)
    try {
      await api.saveColors(token, next)
      await reload()
      toast(message)
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  function choosePreset(id: PresetId) {
    const colors = preset(id)
    const own = palette.filter((c) => !c.key && !colors.some((p) => p.hex === c.hex))
    void save([...colors, ...own].slice(0, maxColors), t.saved)
  }

  function remove(color: PaletteColor) {
    void save(
      palette.filter((c) => c.hex !== color.hex),
      t.removed(colorName(color, locale)),
    )
  }

  if (!isOpen) {
    if (!participants.some((p) => p.is_organizer && p.revealed)) return null
    const byId = new Map(view.colors.map((c) => [c.id, c]))
    return (
      <Card
        title={t.assignedTitle}
        description={showColors ? undefined : t.hiddenHint}
        action={
          <button
            type="button"
            onClick={() => setShowColors((v) => !v)}
            aria-pressed={showColors}
            aria-label={showColors ? t.hideColors : t.showColors}
            title={showColors ? t.hideColors : t.showColors}
            className="-mt-1 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-accent transition hover:bg-accent-soft active:scale-95"
          >
            {showColors ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        }
      >
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4">
          {participants.map((p) => {
            const color = p.color_id ? byId.get(p.color_id) : undefined
            if (!color) return null
            const visible = showColors || p.is_organizer
            return (
              <li key={p.id} className="flex min-w-0 flex-col items-center text-center">
                {visible ? (
                  <GiftIcon hex={color.hex} className="size-10" />
                ) : (
                  <span className="relative inline-flex size-10 items-center justify-center" aria-hidden>
                    <GiftIcon hex="#c7c7cc" className="size-10" />
                    <span className="absolute inset-x-0 top-[1.0625rem] text-center text-footnote font-bold text-white">?</span>
                  </span>
                )}
                <span className="mt-1 w-full truncate text-subhead font-medium">{p.name}</span>
                <span className="w-full truncate text-footnote text-label-secondary">{visible ? colorName(color, locale) : t.hiddenColor}</span>
              </li>
            )
          })}
        </ul>
      </Card>
    )
  }

  return (
    <Card title={t.title} description={t.description}>
      <div className="flex flex-col gap-5">
        <div>
          <p className="mb-2 px-1 text-subhead font-medium text-label-secondary">{t.presetsLabel}</p>
          <div role="group" aria-label={t.presetsLabel} className="flex flex-wrap gap-2">
            {presetIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => choosePreset(id)}
                disabled={busy}
                aria-pressed={active === id}
                className="inline-flex min-h-10 items-center gap-2 rounded-full bg-fill px-3.5 text-subhead font-medium transition hover:bg-fill-strong active:scale-[0.97] disabled:opacity-60 aria-pressed:bg-accent aria-pressed:text-white"
              >
                <span aria-hidden className="flex -space-x-1">
                  {preset(id)
                    .slice(0, 3)
                    .map((c) => (
                      <span key={c.hex} className="size-3.5 rounded-full ring-2 ring-bg-secondary" style={{ background: c.hex }} />
                    ))}
                </span>
                {t.presets[id]}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-footnote text-label-tertiary">{t.presetHint}</p>
        </div>

        <div>
          <p className={`mb-2 px-1 text-subhead font-medium tabular-nums ${missing > 0 ? 'text-danger' : 'text-label-secondary'}`}>
            {t.count(participants.length, palette.length)}
          </p>
          <ul className="flex flex-wrap gap-2">
            {palette.map((color) => {
              const label = colorName(color, locale)
              return (
                <li key={color.hex} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-field py-1 pr-1 pl-1.5 text-subhead shadow-soft">
                  <span
                    aria-hidden
                    className={`size-7 shrink-0 rounded-full ${isLight(color.hex) ? 'ring-1 ring-black/15 ring-inset' : ''}`}
                    style={{ background: color.hex }}
                  />
                  <span className="max-w-40 truncate">{label}</span>
                  <button
                    type="button"
                    onClick={() => remove(color)}
                    disabled={busy}
                    aria-label={t.removeLabel(label)}
                    className="inline-flex size-8 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill-strong hover:text-label disabled:opacity-50"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
          {missing > 0 && <p className="mt-2 px-1 text-footnote text-danger">{t.missing(missing)}</p>}
        </div>

        <CustomColor palette={palette} busy={busy} onAdd={(color) => save([...palette, color], t.added(color.name ?? ''))} />
        <FormError message={error} />
      </div>
    </Card>
  )
}

function CustomColor({ palette, busy, onAdd }: { palette: PaletteColor[]; busy: boolean; onAdd: (color: PaletteColor) => Promise<boolean> }) {
  const { locale } = useLocale()
  const t = useCopy(copy).colors
  const [name, setName] = useState('')
  const [hex, setHex] = useState('#7c4dff')
  const [picked, setPicked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const closest = closestColor(hex, palette)
  const similar = closest && closest.distance < similarThreshold ? colorName(closest.color, locale) : null
  const full = palette.length >= maxColors

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError(t.nameRequired)
    if (palette.some((c) => colorName(c, locale).toLowerCase() === trimmed.toLowerCase())) return setError(t.duplicateName)
    setError(null)
    if (await onAdd({ key: null, name: trimmed, hex })) {
      setName('')
      setPicked(false)
    }
  }

  if (full) return <p className="px-1 text-footnote text-label-tertiary">{t.full}</p>

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 border-t border-separator/60 pt-5" noValidate>
      <p className="px-1 text-headline font-semibold">{t.customTitle}</p>
      <Input
        label={t.customName}
        placeholder={t.customPlaceholder}
        value={name}
        onChange={(event) => {
          setName(event.target.value)
          setError(null)
        }}
        error={error ?? undefined}
        maxLength={30}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="done"
      />
      <div className="flex flex-col gap-1.5">
        <p className="px-1 text-subhead font-medium text-label-secondary">{t.customPick}</p>
        <label className="relative flex min-h-[3.25rem] cursor-pointer items-center gap-3 rounded-field bg-field px-3 shadow-soft transition focus-within:ring-4 focus-within:ring-accent-soft active:scale-[0.99]">
          <span aria-hidden className="size-8 shrink-0 rounded-full ring-1 ring-black/10 ring-inset" style={{ background: hex }} />
          <span className="min-w-0 flex-1 truncate text-body font-medium">{picked ? t.customPickChange : t.customPickHint}</span>
          <Pipette className="size-5 shrink-0 text-accent" aria-hidden />
          <input
            type="color"
            value={hex}
            aria-label={t.customPick}
            onChange={(event) => {
              setHex(event.target.value)
              setPicked(true)
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        {similar && <p className="px-1 text-footnote text-warning">{t.similar(similar)}</p>}
      </div>
      {name.trim() && picked && (
        <div className="animate-reveal">
          <Button type="submit" loading={busy} block icon={<Plus className="size-5" aria-hidden />}>
            {t.add}
          </Button>
        </div>
      )}
    </form>
  )
}
