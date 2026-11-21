import { useState, type FormEvent } from 'react'
import { Ban, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FormError } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { api } from '@/services/api'
import { useCopy } from '@/i18n/use-locale'
import { copy, errorMessage, type ContentProps } from './copy'

export function Exclusions({ token, view, reload }: ContentProps) {
  const { toast } = useFeedback()
  const { participants, exclusions } = view
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? '?'
  const t = useCopy(copy).exclusions

  async function run(action: () => Promise<unknown>, message: string) {
    setBusy(true)
    setError(null)
    try {
      await action()
      await reload()
      toast(message)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function handleAdd(event: FormEvent) {
    event.preventDefault()
    if (!a || !b || a === b) return
    const label = t.added(nameOf(a), nameOf(b))
    void run(async () => {
      await api.addExclusion(token, a, b)
      setA('')
      setB('')
    }, label)
  }

  const select =
    'min-w-0 flex-1 appearance-none rounded-field border border-transparent bg-field bg-[length:1rem] bg-[right_1rem_center] bg-no-repeat px-4 py-3 pr-10 text-body shadow-soft focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none'
  const chevron = {
    backgroundImage:
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2386868b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
  }

  return (
    <Card title={t.title} description={t.description}>
      {exclusions.length > 0 && (
        <ul className="mb-4 flex flex-col gap-2">
          {exclusions.map((exclusion) => (
            <li key={`${exclusion.a}-${exclusion.b}`} className="flex items-center gap-3 rounded-field bg-field py-2 pr-2 pl-4 shadow-soft">
              <Ban className="size-4 shrink-0 text-label-tertiary" aria-hidden />
              <span className="flex-1 text-body">{t.pair(nameOf(exclusion.a), nameOf(exclusion.b))}</span>
              <button
                type="button"
                onClick={() => run(() => api.removeExclusion(token, exclusion.a, exclusion.b), t.removed)}
                disabled={busy}
                className="inline-flex size-10 items-center justify-center rounded-full text-label-tertiary hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                aria-label={t.removeLabel(nameOf(exclusion.a), nameOf(exclusion.b))}
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select aria-label={t.first} value={a} onChange={(event) => setA(event.target.value)} className={select} style={chevron}>
          <option value="">{t.choose}</option>
          {participants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <span className="text-center text-subhead text-label-tertiary">{t.doesNotDraw}</span>
        <select aria-label={t.second} value={b} onChange={(event) => setB(event.target.value)} className={select} style={chevron}>
          <option value="">{t.choose}</option>
          {participants
            .filter((p) => p.id !== a)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <Button type="submit" variant={a && b ? 'primary' : 'secondary'} loading={busy} disabled={!a || !b || a === b}>
          {t.add}
        </Button>
      </form>
      <p className="mt-2 px-1 text-footnote text-label-tertiary">{t.hint}</p>
      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}
    </Card>
  )
}
