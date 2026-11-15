import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { Ban, Check, Eye, EyeOff, Gift, Link2, ListChecks, Pencil, Plus, RotateCcw, Shuffle, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { ShareButtons } from '@/components/ui/share-buttons'
import { ErrorState, FormError, LoadingState } from '@/components/ui/states'
import { GroupFormFields, type GroupFormValues } from '@/components/features/group-form-fields'
import { GroupSummary } from '@/components/features/group-summary'
import { useAutoRefresh } from '@/hooks/use-auto-refresh'
import { useFeedback } from '@/hooks/use-feedback'
import { useResource } from '@/hooks/use-resource'
import { focusFirstInvalid } from '@/lib/dom'
import { budgetToInput, links, messages } from '@/lib/format'
import { forgetGroup, forgetGroups, getSavedGroups, saveGroup } from '@/lib/saved-groups'
import { paths } from '@/lib/routes'
import { api, type AdminParticipant, type AdminView } from '@/services/api'
import { collectErrors, groupForm, personName, type FieldErrors } from '@/validation/forms'

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Algo deu errado'
}

export function OrganizerPage() {
  const { token = '' } = useParams()
  const view = useResource(() => api.getAdminView(token), token)
  useAutoRefresh(view.reload, 15_000)

  const groupName = view.data?.group.name
  const inviteCode = view.data?.group.invite_code
  useEffect(() => {
    if (groupName) saveGroup({ name: groupName, role: 'admin', token, inviteCode })
  }, [groupName, inviteCode, token])

  const gone = view.status === 'error' && view.error.includes('inválido')
  useEffect(() => {
    if (gone) forgetGroup(token)
  }, [gone, token])

  if (view.status === 'loading') return <LoadingState />
  if (view.status === 'error') return <ErrorState message={view.error} onRetry={view.reload} />

  return <OrganizerContent token={token} view={view.data} reload={view.reload} />
}

interface ContentProps {
  token: string
  view: AdminView
  reload: () => Promise<void>
}

function OrganizerContent({ token, view, reload }: ContentProps) {
  const location = useLocation()
  const { toast } = useFeedback()
  const justCreated = (location.state as { justCreated?: boolean } | null)?.justCreated === true
  const { group, participants } = view
  const organizer = participants.find((p) => p.is_organizer)
  const isOpen = group.status === 'open'
  const [editing, setEditing] = useState(false)
  const [showAdminLink, setShowAdminLink] = useState(justCreated)

  const pill =
    'inline-flex min-h-10 items-center gap-1.5 rounded-full bg-fill px-3.5 text-subhead font-medium text-label transition hover:bg-fill-strong'

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-subhead font-medium text-accent">Painel do organizador</p>
        <h1 className="mt-1 font-display text-large-title font-bold">{group.name}</h1>
        <div className="mt-4">
          <GroupSummary eventDate={group.event_date} budgetCents={group.budget_cents} participantCount={participants.length} />
        </div>
        {group.notes && (
          <p className="mt-4 rounded-field bg-bg-secondary px-4 py-3 text-body whitespace-pre-line text-label-secondary">{group.notes}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing((v) => !v)} className={pill} aria-expanded={editing}>
            <Pencil className="size-4" aria-hidden />
            {editing ? 'Fechar edição' : 'Editar'}
          </button>
          <button type="button" onClick={() => setShowAdminLink((v) => !v)} className={pill} aria-expanded={showAdminLink}>
            <Link2 className="size-4" aria-hidden />
            Link do painel
          </button>
          {organizer?.access_token && (
            <Link to={paths.participant(organizer.access_token)} className={pill}>
              <ListChecks className="size-4" aria-hidden />
              Minha lista de desejos
            </Link>
          )}
        </div>
      </section>

      {showAdminLink && (
        <Card
          title={justCreated ? 'Grupo criado! Guarde este link' : 'Link do painel'}
          description="Só com ele você gerencia o grupo. Mande para você mesmo no WhatsApp e não compartilhe com a turma."
        >
          <ShareButtons
            link={links.organizer(token)}
            message={`Link do painel do amigo secreto "${group.name}" (não compartilhe): ${links.organizer(token)}`}
            copyLabel="Copiar link do painel"
          />
        </Card>
      )}

      {editing && (
        <EditGroup
          token={token}
          view={view}
          onSaved={async () => {
            await reload()
            setEditing(false)
            toast('Informações atualizadas')
          }}
        />
      )}

      <Progress view={view} />

      {isOpen && (
        <Card title="Convide a turma" description="Quem abrir o link entra no grupo com o próprio nome. A lista abaixo se atualiza sozinha.">
          <div className="flex flex-col gap-3">
            <div className="rounded-field bg-field px-4 py-3 text-center shadow-soft">
              <p className="text-footnote text-label-tertiary">Código do convite</p>
              <p className="font-mono text-title-2 tracking-[0.25em]">{group.invite_code}</p>
            </div>
            <ShareButtons
              link={links.invite(group.invite_code)}
              message={messages.invite(group, group.invite_code)}
              copyLabel="Copiar convite"
              copiedToast="Convite copiado"
            />
          </div>
        </Card>
      )}

      <Participants token={token} view={view} reload={reload} />

      {isOpen && participants.length >= 3 && <Exclusions token={token} view={view} reload={reload} />}

      <DrawPanel token={token} view={view} reload={reload} />

      <DeleteGroup token={token} groupName={group.name} inviteCode={group.invite_code} />
    </div>
  )
}

function Progress({ view }: { view: AdminView }) {
  const { group, participants } = view
  const total = participants.length
  const revealed = participants.filter((p) => p.revealed).length
  const drawn = group.status === 'drawn'
  const steps = [
    { label: 'Convidar', done: total >= 3 || drawn },
    { label: 'Sortear', done: drawn },
    { label: 'Todos viram', done: drawn && revealed === total },
  ]
  const current = steps.findIndex((step) => !step.done)
  const missing = Math.max(0, 3 - total)

  const next = !drawn
    ? missing > 0
      ? `Convide pelo menos mais ${missing} ${missing === 1 ? 'pessoa' : 'pessoas'} para poder sortear.`
      : 'Quando todos tiverem entrado, é só fazer o sorteio.'
    : revealed < total
      ? `${total - revealed} de ${total} ainda não ${total - revealed === 1 ? 'viu' : 'viram'} quem tirou.`
      : 'Todos já viram quem tiraram. Agora é só esperar o dia da troca!'

  return (
    <section aria-label="Andamento" className="rounded-card bg-bg-secondary p-5 sm:p-6">
      <ol className="grid grid-cols-3">
        {steps.map((step, index) => {
          const active = index === current
          return (
            <li key={step.label} className="relative flex flex-col items-center gap-2 text-center">
              {index > 0 && (
                <span
                  className={`absolute top-3.5 right-1/2 h-0.5 w-full -translate-y-1/2 ${steps[index - 1]?.done ? 'bg-success' : 'bg-separator'}`}
                  aria-hidden
                />
              )}
              <span
                className={`relative inline-flex size-7 items-center justify-center rounded-full text-footnote font-semibold ring-4 ring-bg-secondary transition ${
                  step.done ? 'bg-success text-white' : active ? 'bg-accent text-white' : 'bg-fill-strong text-label-tertiary'
                }`}
                aria-hidden
              >
                {step.done ? <Check className="size-4" /> : index + 1}
              </span>
              <span className={`text-footnote font-medium ${step.done || active ? 'text-label' : 'text-label-tertiary'}`}>
                {step.label}
                <span className="sr-only">{step.done ? ' (concluído)' : active ? ' (etapa atual)' : ''}</span>
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-4 text-center text-subhead text-label-secondary">{next}</p>
    </section>
  )
}

function EditGroup({ token, view, onSaved }: { token: string; view: AdminView; onSaved: () => Promise<void> }) {
  const { group } = view
  const [values, setValues] = useState<GroupFormValues>({
    name: group.name,
    eventDate: group.event_date ?? '',
    budget: budgetToInput(group.budget_cents),
    notes: group.notes ?? '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const parsed = groupForm.safeParse(values)
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error))
      focusFirstInvalid(form)
      return
    }
    setErrors({})
    setError(null)
    setSaving(true)
    try {
      await api.updateGroup(token, {
        name: parsed.data.name,
        eventDate: parsed.data.eventDate,
        budgetCents: parsed.data.budget,
        notes: parsed.data.notes,
      })
      await onSaved()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Editar informações">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <GroupFormFields
          values={values}
          errors={errors}
          restrictPastDates={false}
          onChange={(next, field) => {
            setValues(next)
            setErrors((current) => ({ ...current, [field]: undefined }))
          }}
        />
        <FormError message={error} />
        <Button type="submit" loading={saving} block>
          Salvar alterações
        </Button>
      </form>
    </Card>
  )
}

function Participants({ token, view, reload }: ContentProps) {
  const { toast, confirm } = useFeedback()
  const { group, participants } = view
  const isOpen = group.status === 'open'
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleAdd(event: FormEvent) {
    event.preventDefault()
    const parsed = personName.safeParse(name)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Nome inválido')
      return
    }
    setAdding(true)
    setError(null)
    try {
      await api.addParticipant(token, parsed.data)
      setName('')
      await reload()
      toast(`${parsed.data} foi adicionado. Envie o link pessoal.`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  async function handleRemove(participant: AdminParticipant) {
    const ok = await confirm({
      title: `Remover ${participant.name}?`,
      message: 'A pessoa sai do grupo e o link pessoal dela deixa de funcionar.',
      confirmLabel: 'Remover',
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(participant.id)
    setError(null)
    try {
      await api.removeParticipant(token, participant.id)
      await reload()
      toast(`${participant.name} foi removido`)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const withWishlist = participants.filter((p) => p.has_wishlist).length

  return (
    <Card
      title="Participantes"
      description={`${participants.length} no grupo · ${withWishlist} ${withWishlist === 1 ? 'fez' : 'fizeram'} a lista de desejos`}
    >
      <ul className="flex flex-col divide-y divide-separator/60">
        {participants.map((participant) => (
          <li key={participant.id} className="flex items-center gap-3 py-3">
            <Avatar name={participant.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-headline font-medium">
                {participant.name}
                {participant.is_organizer && <span className="ml-2 text-footnote font-normal text-label-secondary">você</span>}
              </p>
              <p className="flex flex-wrap gap-x-3 text-footnote text-label-secondary">
                <span className="inline-flex items-center gap-1">
                  {participant.has_wishlist ? <Check className="size-3.5 text-success" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                  {participant.has_wishlist ? 'Fez a lista' : 'Sem lista'}
                </span>
                {!isOpen && (
                  <span className="inline-flex items-center gap-1">
                    {participant.revealed ? <Eye className="size-3.5 text-success" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                    {participant.revealed ? 'Já viu quem tirou' : 'Ainda não viu'}
                  </span>
                )}
              </p>
            </div>
            {participant.access_token && !participant.is_organizer && (
              <ShareButtons
                compact
                link={links.participant(participant.access_token)}
                message={
                  isOpen
                    ? messages.personalLink(group.name, participant.name, participant.access_token)
                    : messages.reminder(group.name, participant.name, participant.access_token)
                }
                copyLabel={`Copiar link de ${participant.name}`}
              />
            )}
            {isOpen && !participant.is_organizer && (
              <button
                type="button"
                onClick={() => handleRemove(participant)}
                disabled={busyId === participant.id}
                aria-label={`Remover ${participant.name}`}
                className="inline-flex size-11 items-center justify-center rounded-full text-label-tertiary transition hover:bg-danger-soft hover:text-danger disabled:opacity-50"
              >
                <Trash2 className="size-5" aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOpen && (
        <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-2">
          <div className="flex gap-3">
            <label htmlFor="new-participant" className="sr-only">
              Nome de quem você quer adicionar
            </label>
            <input
              id="new-participant"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              placeholder="Exemplo: João Silva"
              maxLength={60}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              aria-invalid={error ? true : undefined}
              className="min-w-0 flex-1 rounded-field border border-transparent bg-field px-4 py-3 text-body shadow-soft placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none aria-invalid:border-danger"
            />
            <Button type="submit" variant={name.trim() ? 'primary' : 'secondary'} loading={adding} disabled={!name.trim()} icon={<Plus className="size-5" aria-hidden />}>
              Adicionar
            </Button>
          </div>
          <p className="px-1 text-footnote text-label-tertiary">Para quem não vai abrir o convite: você adiciona e envia o link pessoal.</p>
        </form>
      )}
      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}
    </Card>
  )
}

function Exclusions({ token, view, reload }: ContentProps) {
  const { toast } = useFeedback()
  const { participants, exclusions } = view
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? '?'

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
    const label = `${nameOf(a)} e ${nameOf(b)} não vão se tirar`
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
    <Card title="Quem não pode tirar quem" description="Opcional. Útil para casais ou para quem já sabe o presente um do outro.">
      {exclusions.length > 0 && (
        <ul className="mb-4 flex flex-col gap-2">
          {exclusions.map((exclusion) => (
            <li key={`${exclusion.a}-${exclusion.b}`} className="flex items-center gap-3 rounded-field bg-field py-2 pr-2 pl-4 shadow-soft">
              <Ban className="size-4 shrink-0 text-label-tertiary" aria-hidden />
              <span className="flex-1 text-body">
                {nameOf(exclusion.a)} e {nameOf(exclusion.b)}
              </span>
              <button
                type="button"
                onClick={() => run(() => api.removeExclusion(token, exclusion.a, exclusion.b), 'Restrição removida')}
                disabled={busy}
                className="inline-flex size-10 items-center justify-center rounded-full text-label-tertiary hover:bg-danger-soft hover:text-danger disabled:opacity-50"
                aria-label={`Remover restrição entre ${nameOf(exclusion.a)} e ${nameOf(exclusion.b)}`}
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select aria-label="Primeira pessoa" value={a} onChange={(event) => setA(event.target.value)} className={select} style={chevron}>
          <option value="">Escolha alguém</option>
          {participants.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <span className="text-center text-subhead text-label-tertiary">não tira</span>
        <select aria-label="Segunda pessoa" value={b} onChange={(event) => setB(event.target.value)} className={select} style={chevron}>
          <option value="">Escolha alguém</option>
          {participants
            .filter((p) => p.id !== a)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
        </select>
        <Button type="submit" variant={a && b ? 'primary' : 'secondary'} loading={busy} disabled={!a || !b || a === b}>
          Adicionar
        </Button>
      </form>
      <p className="mt-2 px-1 text-footnote text-label-tertiary">Vale para os dois lados: nenhum dos dois vai tirar o outro.</p>
      {error && (
        <div className="mt-3">
          <FormError message={error} />
        </div>
      )}
    </Card>
  )
}

function DrawPanel({ token, view, reload }: ContentProps) {
  const { toast, confirm } = useFeedback()
  const { group, participants } = view
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const revealedCount = participants.filter((p) => p.revealed).length
  const locked = participants.some((p) => p.revealed && !p.is_organizer)
  const organizer = participants.find((p) => p.is_organizer)
  const withoutWishlist = participants.filter((p) => !p.has_wishlist).length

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

  async function handleDraw() {
    const ok = await confirm({
      title: `Sortear entre ${participants.length} pessoas?`,
      message:
        withoutWishlist > 0
          ? `${withoutWishlist} ${withoutWishlist === 1 ? 'pessoa ainda não fez' : 'pessoas ainda não fizeram'} a lista de desejos, mas dá para fazer depois. Após o sorteio, ninguém mais entra no grupo.`
          : 'Após o sorteio, ninguém mais entra no grupo.',
      confirmLabel: 'Sortear agora',
    })
    if (ok) void run(() => api.draw(token), 'Sorteio feito!')
  }

  async function handleUndo() {
    const ok = await confirm({
      title: 'Desfazer o sorteio?',
      message: 'O resultado atual é apagado e o grupo volta a aceitar pessoas. Será preciso sortear de novo.',
      confirmLabel: 'Desfazer',
      tone: 'danger',
    })
    if (ok) void run(() => api.undoDraw(token), 'Sorteio desfeito')
  }

  if (group.status === 'drawn') {
    const percent = participants.length ? Math.round((revealedCount / participants.length) * 100) : 0
    return (
      <Card title="Sorteio feito" description="Cada pessoa vê quem tirou pelo próprio link. Nem você sabe o resultado dos outros.">
        <div className="flex flex-col gap-4">
          <div>
            <div className="flex justify-between text-subhead">
              <span className="text-label-secondary">Já viram quem tiraram</span>
              <span className="font-semibold tabular-nums">
                {revealedCount}/{participants.length}
              </span>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-fill-strong"
              role="progressbar"
              aria-valuenow={revealedCount}
              aria-valuemin={0}
              aria-valuemax={participants.length}
              aria-label="Pessoas que já viram quem tiraram"
            >
              <div className="h-full rounded-full bg-success transition-all duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
          {organizer?.access_token && (
            <Link
              to={paths.participant(organizer.access_token)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white hover:bg-accent-hover"
            >
              <Gift className="size-5" aria-hidden />
              Ver quem eu tirei
            </Link>
          )}
          <FormError message={error} />
          {locked ? (
            <p className="text-center text-footnote text-label-tertiary">
              Como alguém já viu quem tirou, o sorteio não pode mais ser desfeito.
            </p>
          ) : (
            <Button variant="ghost" onClick={handleUndo} loading={busy} icon={<RotateCcw className="size-5" aria-hidden />} className="text-danger! hover:bg-danger-soft!">
              Desfazer sorteio
            </Button>
          )}
        </div>
      </Card>
    )
  }

  const missing = Math.max(0, 3 - participants.length)

  return (
    <Card
      title="Sortear"
      description={
        missing > 0
          ? `Faltam ${missing} ${missing === 1 ? 'pessoa' : 'pessoas'} para poder sortear.`
          : 'Quando todos tiverem entrado, faça o sorteio. Você pode desfazer depois, se precisar.'
      }
    >
      <div className="flex flex-col gap-3">
        <FormError message={error} />
        <Button onClick={handleDraw} loading={busy} disabled={missing > 0} block icon={<Shuffle className="size-5" aria-hidden />}>
          Fazer o sorteio
        </Button>
      </div>
    </Card>
  )
}

function DeleteGroup({ token, groupName, inviteCode }: { token: string; groupName: string; inviteCode: string }) {
  const navigate = useNavigate()
  const { toast, confirm } = useFeedback()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete() {
    const ok = await confirm({
      title: `Excluir "${groupName}"?`,
      message: 'O grupo, os participantes, as listas de desejos e o sorteio são apagados para sempre. Não dá para desfazer.',
      confirmLabel: 'Excluir grupo',
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    setError(null)
    try {
      await api.deleteGroup(token)
      forgetGroups([token, ...getSavedGroups().filter((group) => group.inviteCode === inviteCode).map((group) => group.token)])
      toast('Grupo excluído')
      navigate('/', { replace: true })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-2 pt-4">
      <button
        type="button"
        onClick={handleDelete}
        disabled={busy}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-subhead font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
      >
        <Trash2 className="size-4" aria-hidden />
        Excluir grupo
      </button>
      <FormError message={error} />
    </div>
  )
}
