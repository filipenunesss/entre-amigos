import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight, ChevronRight, KeyRound, Settings, Ticket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { FormError } from '@/components/ui/states'
import { Avatar } from '@/components/ui/avatar'
import { Emoji } from '@/components/ui/emoji'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'
import { GroupFormFields, type GroupFormValues } from '@/components/features/group-form-fields'
import { paths } from '@/lib/routes'
import { api } from '@/services/api'
import { focusFirstInvalid } from '@/lib/dom'
import { normalizeInviteCode } from '@/lib/format'
import { forgetGroups, getSavedGroups, saveGroup } from '@/lib/saved-groups'
import { collectErrors, createGroupForm, type FieldErrors } from '@/validation/forms'

const gradients = ['from-[#ff5c5c] to-[#ff9f0a]', 'from-[#0a84ff] to-[#5e5ce6]', 'from-[#bf5af2] to-[#ff375f]']

const copy = defineCopy({
  pt: {
    heroStart: 'O segredo',
    heroEnd: 'está em quem você tira',
    heroText: 'Organize o amigo secreto da sua turma em poucos minutos. Sem cadastro, sem aplicativo.',
    heroCta: 'Criar um grupo',
    howItWorks: 'Como funciona',
    steps: [
      { word: 'Crie', text: 'Dê um nome ao grupo, escolha a data da troca e combine o valor do presente. Em menos de um minuto está pronto.' },
      { word: 'Convide', text: 'Mande o link para amigos, família ou colegas de trabalho. Cada um entra com o nome e conta o que gostaria de ganhar.' },
      { word: 'Sorteie', text: 'Quem organiza faz o sorteio em um toque. Cada um descobre só quem tirou, e nem o organizador fica sabendo.' },
    ],
    yourGroups: 'Seus grupos',
    youOrganize: 'Você organiza',
    youParticipate: 'Você participa',
    createTitle: 'Criar um grupo',
    createDescription: 'É rapidinho. Depois é só chamar a turma.',
    yourName: 'Seu nome',
    yourNamePlaceholder: 'Exemplo: Sarah',
    yourNameHint: 'Você será o organizador responsável pelo grupo e também participa do sorteio.',
    createButton: 'Criar grupo',
    ticket: 'Convite',
    inviteTitle: 'Recebeu um convite?',
    inviteDescription: 'Digite o código ou cole o link que te enviaram.',
    lostLink: 'Perdeu seu link? Recupere com seu PIN',
    inviteCodeLabel: 'Código do convite',
    inviteCodePlaceholder: 'Exemplo: K7M2QX9A',
    join: 'Entrar',
  },
  en: {
    heroStart: 'The secret',
    heroEnd: 'is in who you draw',
    heroText: 'Organize your group’s secret santa in minutes. No sign-up, no app.',
    heroCta: 'Create a group',
    howItWorks: 'How it works',
    steps: [
      { word: 'Create', text: 'Name the group, pick the exchange date and agree on a gift budget. It takes less than a minute.' },
      { word: 'Invite', text: 'Send the link to friends, family or coworkers. Everyone joins with their name and says what they’d like to get.' },
      { word: 'Draw', text: 'The organizer runs the draw in one tap. Each person finds out only who they drew, and not even the organizer knows.' },
    ],
    yourGroups: 'Your groups',
    youOrganize: 'You organize',
    youParticipate: 'You participate',
    createTitle: 'Create a group',
    createDescription: "It's quick. Then just invite everyone.",
    yourName: 'Your name',
    yourNamePlaceholder: 'Example: Sarah',
    yourNameHint: 'You’ll be the organizer in charge of the group and also take part in the draw.',
    createButton: 'Create group',
    ticket: 'Invite',
    inviteTitle: 'Got an invite?',
    inviteDescription: 'Type the code or paste the link you received.',
    lostLink: 'Lost your link? Recover it with your PIN',
    inviteCodeLabel: 'Invite code',
    inviteCodePlaceholder: 'Example: K7M2QX9A',
    join: 'Join',
  },
})

export function HomePage() {
  const navigate = useNavigate()
  const t = useCopy(copy)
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
          {t.heroStart} <Emoji name="shush" className="-mt-[0.15em] align-middle" /> {t.heroEnd}{' '}
          <Emoji name="gift" className="-mt-[0.15em] animate-wiggle align-middle" />
        </h1>
        <p className="mx-auto mt-4 max-w-md text-body text-label-secondary">
          {t.heroText}
        </p>
        <a
          href="#create"
          onClick={(event) => {
            const form = document.getElementById('create')
            if (!form) return
            event.preventDefault()
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
            form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
            form.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true })
          }}
          className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-button bg-accent px-6 text-headline font-semibold text-white transition hover:bg-accent-hover"
        >
          {t.heroCta}
          <ArrowRight className="size-5" aria-hidden />
        </a>
      </section>

      {visibleGroups.length > 0 && (
        <Card title={t.yourGroups}>
          <ul className="-mx-2 grid md:grid-cols-2 md:gap-x-2">
            {visibleGroups.map((group) => (
              <li key={group.token} className="md:odd:last:col-span-2">
                <Link
                  to={group.role === 'admin' ? paths.organizer(group.token) : paths.participant(group.token)}
                  className="flex items-center gap-3 rounded-field px-2 py-3 hover:bg-fill-strong"
                >
                  <Avatar name={group.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-headline font-medium">{group.name}</span>
                    <span className="inline-flex items-center gap-1 text-footnote text-label-secondary">
                      {group.role === 'admin' && <Settings className="size-3.5" aria-hidden />}
                      {group.role === 'admin' ? t.youOrganize : t.youParticipate}
                    </span>
                  </span>
                  <ChevronRight className="size-5 text-label-tertiary" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <section aria-labelledby="how-it-works" className="rounded-card bg-bg-secondary px-6 py-8 sm:px-10 sm:py-10">
        <h2 id="how-it-works" className="sr-only">
          {t.howItWorks}
        </h2>
        <ol className="grid gap-7 sm:grid-cols-3 sm:gap-8">
          {t.steps.map(({ word, text }, index) => (
            <li key={word}>
              <div aria-hidden className="flex items-center gap-3">
                <span className={`bg-gradient-to-r ${gradients[index]} bg-clip-text font-display text-title-2 font-bold text-transparent tabular-nums`}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className={`h-1 w-10 rounded-full bg-gradient-to-r ${gradients[index]}`} />
              </div>
              <h3 className="mt-3 text-headline font-semibold">{word}</h3>
              <p className="mt-1 text-subhead text-label-secondary">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div id="create" className="scroll-mt-20">
          <Card title={t.createTitle} description={t.createDescription}>
            <form onSubmit={handleCreate} className="flex flex-col gap-5" noValidate>
              <GroupFormFields
                values={values}
                errors={errors}
                onChange={(next, field) => {
                  setValues(next)
                  clearError(field)
                }}
                afterName={
                  <Input
                    label={t.yourName}
                    placeholder={t.yourNamePlaceholder}
                    value={organizerName}
                    onChange={(event) => {
                      setOrganizerName(event.target.value)
                      clearError('organizerName')
                    }}
                    error={errors.organizerName}
                    hint={t.yourNameHint}
                    maxLength={60}
                    autoComplete="given-name"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    required
                  />
                }
              />
              <FormError message={formError} />
              {values.name.trim() && organizerName.trim() && (
                <div className="animate-reveal">
                  <Button type="submit" loading={submitting} block>
                    {t.createButton}
                  </Button>
                </div>
              )}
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
                  {t.ticket}
                </p>
                <h2 id="invite-title" className="mt-2 text-title-2 font-semibold">
                  {t.inviteTitle}
                </h2>
                <p className="mt-1 text-subhead text-label-secondary">{t.inviteDescription}</p>
              </div>
              <span aria-hidden className="shrink-0 font-mono text-footnote text-label-tertiary tabular-nums">
                Nº {inviteCode.padEnd(8, '•')}
              </span>
            </div>
            <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row md:flex-col lg:flex-row">
              <label htmlFor="invite-code" className="sr-only">
                {t.inviteCodeLabel}
              </label>
              <input
                id="invite-code"
                value={inviteCode}
                onChange={(event) => setInviteCode(normalizeInviteCode(event.target.value))}
                onPaste={(event) => {
                  event.preventDefault()
                  setInviteCode(normalizeInviteCode(event.clipboardData.getData('text')))
                }}
                placeholder={t.inviteCodePlaceholder}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="go"
                className="min-w-0 flex-1 rounded-field border border-transparent bg-field px-4 py-3 font-mono text-body tracking-[0.2em] uppercase shadow-soft placeholder:font-sans placeholder:tracking-normal placeholder:normal-case placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
              />
              {inviteCode.length === 8 && (
                <Button type="submit" className="animate-reveal">
                  {t.join}
                </Button>
              )}
            </form>
            <Link
              to={paths.recover(inviteCode.length === 8 ? inviteCode : undefined)}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-subhead font-medium text-accent hover:underline"
            >
              <KeyRound className="size-4" aria-hidden />
              {t.lostLink}
            </Link>
          </section>
        </div>
      </div>
    </div>
  )
}
