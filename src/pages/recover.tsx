import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { KeyRound } from 'lucide-react'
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
    name: 'Seu nome no grupo',
    namePlaceholder: 'Exemplo: Marina',
    pin: 'PIN',
    pinHint: 'De 4 a 6 números.',
    submit: 'Recuperar link',
    missing: 'Preencha o código do grupo, seu nome e o PIN.',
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
    name: 'Your name in the group',
    namePlaceholder: 'Example: Marina',
    pin: 'PIN',
    pinHint: '4 to 6 digits.',
    submit: 'Recover link',
    missing: 'Fill in the group code, your name and the PIN.',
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (code.length !== 8 || !name.trim() || !/^\d{4,6}$/.test(pin)) {
      setError(t.missing)
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const result = await api.recoverParticipant(code, name.trim(), pin)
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
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6] text-white shadow-soft">
          <KeyRound className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-title font-bold">{t.title}</h1>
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
          <Input
            label={t.name}
            placeholder={t.namePlaceholder}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setError(null)
            }}
            maxLength={60}
            autoComplete="given-name"
            autoCapitalize="words"
            required
          />
          <Input
            label={t.pin}
            hint={t.pinHint}
            type="password"
            inputMode="numeric"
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
          <FormError message={error} />
          <Button type="submit" loading={submitting} block>
            {t.submit}
          </Button>
        </form>
      </Card>

      <section className="rounded-card bg-bg-secondary p-5">
        <h2 className="text-headline font-semibold">{t.noPinTitle}</h2>
        <p className="mt-1 text-subhead text-label-secondary">{t.noPinText}</p>
      </section>
    </div>
  )
}
