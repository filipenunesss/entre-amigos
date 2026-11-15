import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, ChevronRight, Settings, Ticket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { FormError } from '@/components/ui/states'
import { Avatar } from '@/components/ui/avatar'
import { Emoji } from '@/components/ui/emoji'
import { GroupFormFields, type GroupFormValues } from '@/components/features/group-form-fields'
import { paths } from '@/lib/routes'
import { api } from '@/services/api'
import { focusFirstInvalid } from '@/lib/dom'
import { normalizeInviteCode } from '@/lib/format'
import { forgetGroups, getSavedGroups, saveGroup } from '@/lib/saved-groups'
import { collectErrors, createGroupForm, type FieldErrors } from '@/validation/forms'

const steps = [
  {
    word: 'Crie',
    gradient: 'from-[#ff5c5c] to-[#ff9f0a]',
    text: 'Dê um nome ao grupo, escolha a data da troca e combine o valor do presente.',
  },
  {
    word: 'Convide',
    gradient: 'from-[#0a84ff] to-[#5e5ce6]',
    text: 'Mande o link no WhatsApp. Cada um entra com o nome e conta o que gostaria de ganhar.',
  },
  {
    word: 'Sorteie',
    gradient: 'from-[#bf5af2] to-[#ff375f]',
    text: 'Em um toque, cada pessoa descobre só quem tirou. Nem quem organiza fica sabendo.',
  },
]

export function HomePage() {
  const navigate = useNavigate()
  const [savedGroups, setSavedGroups] = useState(getSavedGroups)
  const [values, setValues] = useState<GroupFormValues>({ name: '', eventDate: '', budget: '', notes: '' })
  const [organizerName, setOrganizerName] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [inviteCode, setInviteCode] = useState('')

  useEffect(() => {
    let active = true
    const groups = getSavedGroups()
    void Promise.all(groups.map((group) => api.groupExists(group.role, group.token))).then((exists) => {
      const gone = groups.filter((_, index) => !exists[index]).map((group) => group.token)
      if (!active || gone.length === 0) return
      forgetGroups(gone)
      setSavedGroups(getSavedGroups())
    })
    return () => {
      active = false
    }
  }, [])

  function clearError(field: string) {
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const parsed = createGroupForm.safeParse({ ...values, organizerName })
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error))
      focusFirstInvalid(form)
      return
    }
    setErrors({})
    setFormError(null)
    setSubmitting(true)
    try {
      const result = await api.createGroup({
        name: parsed.data.name,
        organizerName: parsed.data.organizerName,
        eventDate: parsed.data.eventDate,
        budgetCents: parsed.data.budget,
        notes: parsed.data.notes,
      })
      saveGroup({ name: parsed.data.name, role: 'participant', token: result.participant_token, inviteCode: result.invite_code })
      saveGroup({ name: parsed.data.name, role: 'admin', token: result.admin_token, inviteCode: result.invite_code })
      navigate(paths.organizer(result.admin_token), { state: { justCreated: true } })
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Algo deu errado')
      setSubmitting(false)
    }
  }

  function handleJoin(event: FormEvent) {
    event.preventDefault()
    if (inviteCode.length === 8) navigate(paths.invite(inviteCode))
  }

  const visibleGroups = savedGroups.filter(
    (group) =>
      group.role === 'admin' ||
      !savedGroups.some((other) => other.role === 'admin' && other.inviteCode !== undefined && other.inviteCode === group.inviteCode),
  )

  return (
    <div className="flex flex-col gap-12">
      <section className="pt-4 text-center">
        <h1 className="mx-auto max-w-3xl font-display text-large-title font-bold text-balance sm:text-hero">
          O segredo <Emoji name="shush" className="-mt-[0.15em] align-middle" /> está em quem você tira{' '}
          <Emoji name="gift" className="-mt-[0.15em] animate-wiggle align-middle" />
        </h1>
        <p className="mx-auto mt-4 max-w-md text-body text-label-secondary">
          Organize o amigo secreto da sua turma em poucos minutos. Sem cadastro, sem aplicativo.
        </p>
        <a
          href="#criar"
          className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-button bg-accent px-6 text-headline font-semibold text-white transition hover:bg-accent-hover"
        >
          Criar um grupo
          <ArrowRight className="size-5" aria-hidden />
        </a>
      </section>

      {visibleGroups.length > 0 && (
        <Card title="Seus grupos">
          <ul className="-mx-2 grid md:grid-cols-2 md:gap-x-2">
            {visibleGroups.map((group) => (
              <li key={group.token}>
                <Link
                  to={group.role === 'admin' ? paths.organizer(group.token) : paths.participant(group.token)}
                  className="flex items-center gap-3 rounded-field px-2 py-3 hover:bg-fill-strong"
                >
                  <Avatar name={group.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-headline font-medium">{group.name}</span>
                    <span className="inline-flex items-center gap-1 text-footnote text-label-secondary">
                      {group.role === 'admin' && <Settings className="size-3.5" aria-hidden />}
                      {group.role === 'admin' ? 'Você organiza' : 'Você participa'}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-label-tertiary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section aria-label="Como funciona" className="rounded-card bg-bg-secondary px-6 py-8 sm:px-10 sm:py-10">
        <ol className="grid gap-7 sm:grid-cols-3 sm:gap-8">
          {steps.map(({ word, gradient, text }, index) => (
            <li key={word}>
              <div aria-hidden className="flex items-center gap-3">
                <span className={`bg-gradient-to-r ${gradient} bg-clip-text font-display text-title-2 font-bold text-transparent tabular-nums`}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className={`h-1 w-10 rounded-full bg-gradient-to-r ${gradient}`} />
              </div>
              <h3 className="mt-3 text-headline font-semibold">{word}</h3>
              <p className="mt-1 text-subhead text-label-secondary">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div id="criar" className="scroll-mt-20">
          <Card title="Criar um grupo" description="Leva menos de um minuto. Você adiciona as pessoas em seguida.">
            <form onSubmit={handleCreate} className="flex flex-col gap-5" noValidate>
              <GroupFormFields
                values={values}
                errors={errors}
                onChange={(next, field) => {
                  setValues(next)
                  clearError(field)
                }}
              />
              <Input
                label="Seu nome"
                placeholder="Exemplo: Ana Souza"
                value={organizerName}
                onChange={(event) => {
                  setOrganizerName(event.target.value)
                  clearError('organizerName')
                }}
                error={errors.organizerName}
                hint="Você também entra no sorteio."
                maxLength={60}
                autoComplete="given-name"
                autoCapitalize="words"
                enterKeyHint="done"
                required
              />
              <FormError message={formError} />
              <Button type="submit" loading={submitting} block>
                Criar grupo
              </Button>
            </form>
          </Card>
        </div>

        <div className="md:sticky md:top-20">
          <section aria-labelledby="invite-title" className="ticket-stub bg-bg-secondary px-5 pt-6 pb-5 sm:px-6 sm:pb-6">
            <div aria-hidden className="mb-5 border-t-2 border-dashed border-separator" />
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-1.5 text-footnote font-semibold tracking-[0.14em] text-accent uppercase">
                  <Ticket className="size-4" aria-hidden />
                  Convite
                </p>
                <h2 id="invite-title" className="mt-2 text-title-2 font-semibold">
                  Recebeu um convite?
                </h2>
                <p className="mt-1 text-subhead text-label-secondary">Digite o código ou cole o link que te enviaram.</p>
              </div>
              <span aria-hidden className="shrink-0 font-mono text-footnote text-label-tertiary tabular-nums">
                Nº {inviteCode.padEnd(8, '•')}
              </span>
            </div>
            <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
              <label htmlFor="invite-code" className="sr-only">
                Código do convite
              </label>
              <input
                id="invite-code"
                value={inviteCode}
                onChange={(event) => setInviteCode(normalizeInviteCode(event.target.value))}
                onPaste={(event) => {
                  event.preventDefault()
                  setInviteCode(normalizeInviteCode(event.clipboardData.getData('text')))
                }}
                placeholder="Exemplo: K7M2QX9A"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                className="min-w-0 flex-1 rounded-field border border-transparent bg-field px-4 py-3 font-mono text-body tracking-[0.2em] uppercase shadow-soft placeholder:font-sans placeholder:tracking-normal placeholder:normal-case placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
              />
              {inviteCode.length === 8 && (
                <Button type="submit" className="animate-toast-in">
                  Entrar
                </Button>
              )}
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}
