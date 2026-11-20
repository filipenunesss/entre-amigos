import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Check, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { FormError } from '@/components/ui/states'
import { normalizeInviteCode } from '@/lib/format'
import { paths } from '@/lib/routes'
import { saveGroup } from '@/lib/saved-groups'
import { api } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    title: 'Recuperar meu link',
    subtitle: 'Use o PIN que você criou na sua página do grupo para voltar a ela.',
    code: 'Código do grupo',
    codeHint: 'São as 8 letras e números do convite.',
    pickName: 'Toque no seu nome',
    groupNotFound: 'Não encontramos um grupo com esse código.',
    loadingGroup: 'Buscando o grupo',
    pin: 'Seu PIN',
    pinHint: 'De 4 a 6 números.',
    showPin: 'Mostrar PIN',
    hidePin: 'Esconder PIN',
    submit: 'Recuperar link',
    missing: 'Informe o código do grupo, toque no seu nome e digite o PIN.',
    noPeople: 'Este grupo ainda não tem participantes.',
    invalid: 'Não encontramos esse nome com esse PIN neste grupo. Confira os dados e tente de novo.',
    locked: 'Muitas tentativas erradas para esse nome. Por segurança, tente de novo daqui a 1 hora.',
    noPinTitle: 'Não criou um PIN?',
    noPinText:
      'Procure a mensagem em que você recebeu seu link pessoal ou o convite. Se não encontrar, peça a quem organiza o grupo um novo link.',
  },
  en: {
    title: 'Recover my link',
    subtitle: 'Use the PIN you created on your group page to get back to it.',
    code: 'Group code',
    codeHint: 'The 8 letters and numbers from the invite.',
    pickName: 'Tap your name',
    groupNotFound: "We couldn't find a group with this code.",
    loadingGroup: 'Looking up the group',
    pin: 'Your PIN',
    pinHint: '4 to 6 digits.',
    showPin: 'Show PIN',
    hidePin: 'Hide PIN',
    submit: 'Recover link',
    missing: 'Enter the group code, tap your name and type the PIN.',
    noPeople: 'This group has no participants yet.',
    invalid: "We couldn't find this name with this PIN in this group. Check the details and try again.",
    locked: 'Too many wrong attempts for this name. For your security, try again in 1 hour.',
    noPinTitle: "Didn't create a PIN?",
    noPinText: "Look for the message where you got your personal link or the invite. If you can't find it, ask the organizer for a new link.",
  },
})

export function RecoverPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const t = useCopy(copy)
  const [code, setCode] = useState(() => normalizeInviteCode(params.get('code') ?? ''))
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showPin, setShowPin] = useState(false)
  const [group, setGroup] = useState<{ code: string; name: string; people: string[] } | { code: string; error: true } | null>(null)

  useEffect(() => {
    if (code.length !== 8) return
    let active = true
    api.getGroupPreview(code).then(
      (preview) => active && setGroup({ code, name: preview.name, people: preview.participants }),
      () => active && setGroup({ code, error: true }),
    )
    return () => {
      active = false
    }
  }, [code])

  const current = code.length === 8 && group?.code === code ? group : null
  const lookingUp = code.length === 8 && !current
  const found = current && 'people' in current ? current : null
  const people = found?.people ?? []
  const selected = people.find((person) => person === name) ?? null

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!selected || !/^\d{4,6}$/.test(pin)) {
      setError(t.missing)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const result = await api.recoverParticipant(code, selected, pin)
      if ('error' in result) {
        setError(result.error === 'locked' ? t.locked : t.invalid)
        setSubmitting(false)
        return
      }
      saveGroup({ name: result.group_name, role: 'participant', token: result.participant_token, inviteCode: code })
      navigate(paths.participant(result.participant_token), { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo deu errado')
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 pt-2">
      <section className="text-center">
        <h1 className="font-display text-title font-bold">{t.title}</h1>
        <p className="mt-1 text-body text-label-secondary">{t.subtitle}</p>
      </section>

      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <Input
            label={t.code}
            hint={t.codeHint}
            value={code}
            onChange={(event) => {
              setCode(normalizeInviteCode(event.target.value))
              setError(null)
            }}
            placeholder="ABCD1234"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="font-mono tracking-[0.2em] uppercase placeholder:font-sans placeholder:tracking-normal"
            required
          />
          {lookingUp && (
            <p className="-mt-1 inline-flex animate-reveal items-center gap-2 px-1 text-footnote text-label-tertiary" role="status">
              <LoaderCircle className="size-4 animate-spin" aria-hidden />
              {t.loadingGroup}
            </p>
          )}
          {current && 'error' in current && <p className="-mt-1 animate-reveal px-1 text-footnote text-danger">{t.groupNotFound}</p>}
          {found && people.length === 0 && <p className="-mt-1 animate-reveal px-1 text-footnote text-label-secondary">{t.noPeople}</p>}
          {found && people.length > 0 && (
            <div className="animate-reveal rounded-field bg-field p-3 shadow-soft">
              <p className="px-1 text-footnote text-label-secondary">
                <span className="font-semibold text-label">{found.name}</span> · {t.pickName}
              </p>
              <ul className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label={t.pickName}>
                {people.map((person) => {
                  const isSelected = person === selected
                  return (
                    <li key={person}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => {
                          setName(person)
                          setError(null)
                        }}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-subhead transition active:scale-[0.97] ${
                          isSelected ? 'bg-accent text-white shadow-soft' : 'bg-bg-secondary text-label hover:bg-fill-strong'
                        }`}
                      >
                        {isSelected ? (
                          <span className="inline-flex size-8 items-center justify-center rounded-full bg-white/20">
                            <Check className="size-4" strokeWidth={2.5} aria-hidden />
                          </span>
                        ) : (
                          <Avatar name={person} size="sm" />
                        )}
                        {person}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          {selected && (
            <div className="animate-reveal">
              <Input
                key={selected}
                autoFocus
                label={t.pin}
                hint={t.pinHint}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPin((value) => !value)}
                    aria-label={showPin ? t.hidePin : t.showPin}
                    aria-pressed={showPin}
                    title={showPin ? t.hidePin : t.showPin}
                    className="inline-flex size-11 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill hover:text-label"
                  >
                    {showPin ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                  </button>
                }
                pattern="[0-9]*"
                autoComplete="off"
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value.replace(/\D/g, '').slice(0, 6))
                  setError(null)
                }}
                maxLength={6}
                className="tracking-[0.4em]"
                enterKeyHint="go"
                required
              />
            </div>
          )}
          <FormError message={error} />
          {selected && pin.length >= 4 && (
            <div className="animate-reveal">
              <Button type="submit" loading={submitting} block>
                {t.submit}
              </Button>
            </div>
          )}
        </form>
      </Card>

      <section className="rounded-card bg-bg-secondary p-5">
        <h2 className="text-headline font-semibold">{t.noPinTitle}</h2>
        <p className="mt-1 text-subhead text-label-secondary">{t.noPinText}</p>
      </section>
    </div>
  )
}
