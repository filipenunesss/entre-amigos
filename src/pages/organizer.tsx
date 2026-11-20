import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { Ban, Check, Copy, Eye, EyeOff, Gift, KeyRound, Link2, Lock, Pencil, Plus, RefreshCw, RotateCcw, Send, ShieldAlert, Shuffle, Trash2, X, type LucideIcon } from 'lucide-react'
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
import { budgetToInput, links, shareMessages } from '@/lib/format'
import { forgetGroup, forgetGroups, getSavedGroups, saveGroup } from '@/lib/saved-groups'
import { paths } from '@/lib/routes'
import { api, type AdminParticipant, type AdminView } from '@/services/api'
import { collectErrors, groupForm, personName, type FieldErrors } from '@/validation/forms'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useLocale } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    eyebrow: 'Painel do organizador',
    hello: 'Olá,',
    panelIntro: 'Este é o seu painel de organizador',
    closeEdit: 'Fechar edição',
    edit: 'Editar grupo',
    panelLink: 'Link do painel',
    createdTitle: 'Grupo criado! Agora convide a turma',
    privateTitle: 'Seu acesso de organizador',
    panelLinkDescription:
      'Este link dá acesso total ao grupo, então não envie para os participantes. Guarde nas suas notas. Se perder, é só abrir sua lista de desejos pelo botão na sua linha em Participantes.',
    copyPanelLink: 'Copiar meu link de organizador',
    panelCopied: 'Link de organizador copiado. Não compartilhe.',
    gate: {
      title: 'Este é o painel de quem organiza',
      message: (name: string) =>
        `Este link dá controle total sobre "${name}": adicionar e remover pessoas, sortear e excluir o grupo. Se alguém te enviou este link para participar, entre pelo convite.`,
      join: 'Entrar pelo convite',
      confirm: 'Sou quem organiza',
    },
    infoUpdated: 'Informações atualizadas',
    inviteTitle: 'Convide a turma',
    inviteDescription: 'Quem abrir o link entra no grupo com o próprio nome. A lista abaixo se atualiza sozinha.',
    inviteCode: 'Código do convite',
    copyInvite: 'Copiar convite',
    inviteCopied: 'Convite copiado',
    progress: {
      label: 'Andamento',
      invite: 'Convidar',
      draw: 'Sortear',
      allSeen: 'Todos viram',
      done: ' (concluído)',
      current: ' (etapa atual)',
      inviteMore: (n: number) => `Convide pelo menos mais ${n} ${n === 1 ? 'pessoa' : 'pessoas'} para poder sortear.`,
      ready: 'Quando todos tiverem entrado, é só fazer o sorteio.',
      notSeen: (pending: number, total: number) => `${pending} de ${total} ainda não ${pending === 1 ? 'viu' : 'viram'} quem tirou.`,
    },
    editTitle: 'Editar informações',
    saveChanges: 'Salvar alterações',
    participants: {
      title: 'Participantes',
      wishlists: 'Listas prontas',
      seen: 'Já viram seu amigo secreto',
      of: 'de',
      added: (name: string) => `${name} foi adicionado. Envie o link de acesso.`,
      removeTitle: (name: string) => `Remover ${name}?`,
      removeMessage: 'A pessoa sai do grupo e o link pessoal dela deixa de funcionar.',
      remove: 'Remover',
      removeLabel: (name: string) => `Remover ${name}`,
      removed: (name: string) => `${name} foi removido`,
      resetTitle: (name: string) => `Gerar novo link para ${name}?`,
      resetMessage: 'O link atual da pessoa deixa de funcionar. Envie o novo para ela abrir.',
      resetRevealedMessage:
        'O link atual da pessoa deixa de funcionar, e ela verá de novo quem tirou pelo novo link. Ele só abre uma vez: se alguém abrir antes dela, ela vai saber.',
      reset: 'Gerar novo link',
      resetLabel: (name: string) => `Gerar novo link para ${name}`,
      resetDone: (name: string) => `Novo link gerado. Envie para ${name}.`,
      you: 'você',
      makeWishlist: 'Fazer lista',
      editWishlist: 'Editar minha lista de desejos',
      wishlistLabel: 'Abrir minha lista de desejos',
      hasWishlist: 'Fez a lista',
      noWishlist: 'Sem lista',
      linkActive: 'Link ativo',
      linkNotOpened: 'Link ainda não aberto',
      hasPin: 'Criou PIN',
      noPin: 'Sem PIN',
      revealed: 'Já viu quem tirou',
      notRevealed: 'Ainda não viu',
      copyLink: (name: string) => `Copiar link de ${name}`,
      newNameLabel: 'Nome de quem você quer adicionar',
      placeholder: 'Exemplo: João Silva',
      add: 'Adicionar',
      addHint:
        'Para quem não vai abrir o convite. O link que você envia funciona uma única vez: no primeiro acesso ele vira o link pessoal da pessoa, que nem você vê.',
    },
    exclusions: {
      title: 'Quem não pode tirar quem',
      description: 'Opcional. Útil para casais ou para quem já sabe o presente um do outro.',
      added: (a: string, b: string) => `${a} e ${b} não vão se tirar`,
      pair: (a: string, b: string) => `${a} e ${b}`,
      removed: 'Restrição removida',
      removeLabel: (a: string, b: string) => `Remover restrição entre ${a} e ${b}`,
      first: 'Primeira pessoa',
      second: 'Segunda pessoa',
      choose: 'Escolha alguém',
      doesNotDraw: 'não tira',
      add: 'Adicionar',
      hint: 'Vale para os dois lados: nenhum dos dois vai tirar o outro.',
    },
    draw: {
      confirmTitle: (n: number) => `Sortear entre ${n} pessoas?`,
      withoutWishlist: (n: number) =>
        `${n} ${n === 1 ? 'pessoa ainda não fez' : 'pessoas ainda não fizeram'} a lista de desejos, mas dá para fazer depois. Após o sorteio, ninguém mais entra no grupo, e ele não pode ser desfeito depois que alguém, inclusive você, ver o resultado.`,
      closesGroup: 'Após o sorteio, ninguém mais entra no grupo. E, assim que alguém ver quem tirou, inclusive você, ele não pode mais ser desfeito.',
      confirm: 'Sortear agora',
      done: 'Sorteio feito!',
      undoTitle: 'Desfazer o sorteio?',
      undoMessage: 'O resultado atual é apagado e o grupo volta a aceitar pessoas. Será preciso sortear de novo.',
      undoConfirm: 'Desfazer',
      undone: 'Sorteio desfeito',
      drawnTitle: 'Sorteio feito!',
      drawnDescription: 'Agora é com a turma: cada um descobre quem tirou pelo próprio link. O segredo está guardado, nem você sabe quem tirou quem.',
      seeMine: 'Ver quem eu tirei',
      locked: 'Como alguém já viu quem tirou (inclusive quem organiza), o sorteio não pode mais ser desfeito.',
      undo: 'Desfazer sorteio',
      redraw: 'Sortear novamente',
      redrawTitle: 'Sortear novamente?',
      redrawMessage: (n: number) =>
        `Todos os ${n} resultados atuais são apagados e um novo sorteio é feito na hora, evitando repetir quem tirou quem. Cada pessoa vai precisar abrir o próprio link de novo para ver quem tirou. Não dá para voltar ao resultado anterior.`,
      redrawConfirm: 'Sortear novamente',
      redrawn: 'Novo sorteio feito! Avise a turma para abrir os links de novo.',
      redrawHint: 'Disponível porque todos já viram quem tiraram.',
      redrawLocked: 'Para sortear novamente, todos precisam ver quem tiraram primeiro.',
      title: 'Sortear',
      missing: (n: number) => `Faltam ${n} ${n === 1 ? 'pessoa' : 'pessoas'} para poder sortear.`,
      ready: 'Quando todos tiverem entrado, faça o sorteio. Você pode desfazer depois, se precisar.',
      run: 'Fazer o sorteio',
    },
    deleteGroup: {
      title: (name: string) => `Excluir "${name}"?`,
      message: 'O grupo, os participantes, as listas de desejos e o sorteio são apagados para sempre. Não dá para desfazer.',
      confirm: 'Excluir grupo',
      done: 'Grupo excluído',
      button: 'Excluir grupo',
    },
  },
  en: {
    eyebrow: 'Organizer panel',
    hello: 'Hi,',
    panelIntro: 'This is your organizer panel',
    closeEdit: 'Done editing',
    edit: 'Edit group',
    panelLink: 'Panel link',
    createdTitle: 'Group created! Now invite everyone',
    privateTitle: 'Your organizer access',
    panelLinkDescription:
      "This link gives full access to the group, so don't send it to the participants. Save it in your notes. If you lose it, just open your wishlist from the button on your row under Participants.",
    copyPanelLink: 'Copy my organizer link',
    panelCopied: "Organizer link copied. Don't share it.",
    gate: {
      title: 'This is the organizer panel',
      message: (name: string) =>
        `This link gives full control over "${name}": adding and removing people, running the draw and deleting the group. If someone sent you this link so you could take part, join through the invite instead.`,
      join: 'Join through the invite',
      confirm: "I'm the organizer",
    },
    infoUpdated: 'Details updated',
    inviteTitle: 'Invite everyone',
    inviteDescription: 'Anyone who opens the link joins the group with their own name. The list below updates on its own.',
    inviteCode: 'Invite code',
    copyInvite: 'Copy invite',
    inviteCopied: 'Invite copied',
    progress: {
      label: 'Progress',
      invite: 'Invite',
      draw: 'Draw',
      allSeen: 'All revealed',
      done: ' (done)',
      current: ' (current step)',
      inviteMore: (n: number) => `Invite at least ${n} more ${n === 1 ? 'person' : 'people'} to run the draw.`,
      ready: "Once everyone's in, just run the draw.",
      notSeen: (pending: number, total: number) => `${pending} of ${total} haven't seen who they got yet.`,
    },
    editTitle: 'Edit details',
    saveChanges: 'Save changes',
    participants: {
      title: 'Participants',
      wishlists: 'Wishlists',
      seen: 'Saw their secret santa',
      of: 'of',
      added: (name: string) => `${name} was added. Send them their link.`,
      removeTitle: (name: string) => `Remove ${name}?`,
      removeMessage: "They'll leave the group and their personal link will stop working.",
      remove: 'Remove',
      removeLabel: (name: string) => `Remove ${name}`,
      removed: (name: string) => `${name} was removed`,
      resetTitle: (name: string) => `Create a new link for ${name}?`,
      resetMessage: 'Their current link will stop working. Send them the new one to open.',
      resetRevealedMessage:
        "Their current link will stop working, and they'll see who they drew again through the new one. It opens only once: if someone opens it first, they'll know.",
      reset: 'Create new link',
      resetLabel: (name: string) => `Create a new link for ${name}`,
      resetDone: (name: string) => `New link created. Send it to ${name}.`,
      you: 'you',
      makeWishlist: 'Make list',
      editWishlist: 'Edit my wishlist',
      wishlistLabel: 'Open my wishlist',
      hasWishlist: 'Has a wishlist',
      noWishlist: 'No wishlist',
      linkActive: 'Link active',
      linkNotOpened: 'Link not opened yet',
      hasPin: 'PIN set',
      noPin: 'No PIN',
      revealed: 'Saw who they got',
      notRevealed: "Hasn't seen yet",
      copyLink: (name: string) => `Copy ${name}'s link`,
      newNameLabel: 'Name of the person you want to add',
      placeholder: 'Example: John Smith',
      add: 'Add',
      addHint:
        "For people who won't open the invite. The link you send works only once: when it's first opened, it becomes their personal link, which not even you can see.",
    },
    exclusions: {
      title: "Who can't draw whom",
      description: "Optional. Handy for couples or for people who already know each other's gift.",
      added: (a: string, b: string) => `${a} and ${b} won't draw each other`,
      pair: (a: string, b: string) => `${a} and ${b}`,
      removed: 'Rule removed',
      removeLabel: (a: string, b: string) => `Remove rule between ${a} and ${b}`,
      first: 'First person',
      second: 'Second person',
      choose: 'Choose someone',
      doesNotDraw: "doesn't draw",
      add: 'Add',
      hint: 'It works both ways: neither of them will draw the other.',
    },
    draw: {
      confirmTitle: (n: number) => `Draw among ${n} people?`,
      withoutWishlist: (n: number) =>
        `${n} ${n === 1 ? "person hasn't" : "people haven't"} made a wishlist yet, but they can do it later. After the draw, no one else can join the group, and it can't be undone once anyone, you included, sees the result.`,
      closesGroup: 'After the draw, no one else can join the group. Once anyone sees who they got, you included, it can no longer be undone.',
      confirm: 'Draw now',
      done: 'Draw complete!',
      undoTitle: 'Undo the draw?',
      undoMessage: "The current result will be erased and the group will accept people again. You'll need to draw again.",
      undoConfirm: 'Undo',
      undone: 'Draw undone',
      drawnTitle: 'Draw complete!',
      drawnDescription: "Now it's everyone's turn: each person finds out who they got through their own link. The secret is safe, not even you know who got whom.",
      seeMine: 'See who I got',
      locked: 'Someone has already seen who they got (organizer included), so the draw can no longer be undone.',
      undo: 'Undo draw',
      redraw: 'Draw again',
      redrawTitle: 'Draw again?',
      redrawMessage: (n: number) =>
        `All ${n} current results will be erased and a new draw will run right away, avoiding repeating who got whom. Everyone will need to open their own link again to see who they got. The previous result can't be restored.`,
      redrawConfirm: 'Draw again',
      redrawn: 'New draw complete! Tell everyone to open their links again.',
      redrawHint: 'Available because everyone has seen who they got.',
      redrawLocked: 'To draw again, everyone needs to see who they got first.',
      title: 'Draw',
      missing: (n: number) => `${n} more ${n === 1 ? 'person' : 'people'} needed to run the draw.`,
      ready: "Once everyone's in, run the draw. You can undo it later if you need to.",
      run: 'Run the draw',
    },
    deleteGroup: {
      title: (name: string) => `Delete "${name}"?`,
      message: "The group, participants, wishlists and draw will be erased for good. This can't be undone.",
      confirm: 'Delete group',
      done: 'Group deleted',
      button: 'Delete group',
    },
  },
})

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Algo deu errado'
}

export function OrganizerPage() {
  const { token = '' } = useParams()
  const view = useResource(() => api.getAdminView(token), token)
  useAutoRefresh(view.reload, 15_000)

  const [trusted, setTrusted] = useState(() => getSavedGroups().some((group) => group.role === 'admin' && group.token === token))
  const groupName = view.data?.group.name
  const inviteCode = view.data?.group.invite_code
  useEffect(() => {
    if (groupName && trusted) saveGroup({ name: groupName, role: 'admin', token, inviteCode })
  }, [groupName, inviteCode, token, trusted])

  const gone = view.status === 'error' && view.error.includes('inválido')
  useEffect(() => {
    if (gone) forgetGroup(token)
  }, [gone, token])

  if (view.status === 'loading') return <LoadingState />
  if (view.status === 'error') return <ErrorState message={view.error} onRetry={view.reload} />
  if (!trusted) return <OrganizerGate groupName={view.data.group.name} inviteCode={view.data.group.invite_code} onConfirm={() => setTrusted(true)} />

  return <OrganizerContent token={token} view={view.data} reload={view.reload} />
}

function OrganizerGate({ groupName, inviteCode, onConfirm }: { groupName: string; inviteCode: string; onConfirm: () => void }) {
  const navigate = useNavigate()
  const t = useCopy(copy)

  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
      <span className="mb-2 inline-flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
        <ShieldAlert className="size-7" aria-hidden />
      </span>
      <h1 className="text-title-2 font-semibold">{t.gate.title}</h1>
      <p className="max-w-md text-body text-label-secondary">{t.gate.message(groupName)}</p>
      <div className="mt-4 flex w-full max-w-xs flex-col gap-3">
        <Button onClick={() => navigate(paths.invite(inviteCode), { replace: true })} block>
          {t.gate.join}
        </Button>
        <Button variant="ghost" onClick={onConfirm} block>
          {t.gate.confirm}
        </Button>
      </div>
    </div>
  )
}

interface ContentProps {
  token: string
  view: AdminView
  reload: () => Promise<void>
}

function OrganizerContent({ token, view, reload }: ContentProps) {
  const location = useLocation()
  const { toast } = useFeedback()
  const { locale } = useLocale()
  const t = useCopy(copy)
  const share = shareMessages(locale)
  const justCreated = (location.state as { justCreated?: boolean } | null)?.justCreated === true
  const { group, participants } = view
  const organizerName = participants.find((p) => p.is_organizer)?.name
  const isOpen = group.status === 'open'
  const [editing, setEditing] = useState(false)
  const [showAdminLink, setShowAdminLink] = useState(justCreated)

  const pill =
    'inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-subhead font-semibold text-accent transition hover:bg-accent/15 active:scale-[0.97] aria-expanded:bg-accent aria-expanded:text-white'

  return (
    <div className="flex flex-col gap-6">
      <section>
        {organizerName ? (
          <p className="text-subhead font-medium">
            {t.hello} <strong className="font-semibold text-accent">{organizerName}</strong>
          </p>
        ) : (
          <p className="text-subhead font-medium text-accent">{t.eyebrow}</p>
        )}
        <h1 className="mt-1 font-display text-large-title font-bold">{group.name}</h1>
        {organizerName && <p className="mt-1 text-subhead text-label-secondary">{t.panelIntro}</p>}
        <div className="mt-4">
          <GroupSummary eventDate={group.event_date} budgetCents={group.budget_cents} participantCount={participants.length} notes={group.notes} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing((v) => !v)} className={pill} aria-expanded={editing}>
            <Pencil className="size-4" aria-hidden />
            {editing ? t.closeEdit : t.edit}
          </button>
          <button type="button" onClick={() => setShowAdminLink((v) => !v)} className={pill} aria-expanded={showAdminLink}>
            <Link2 className="size-4" aria-hidden />
            {t.panelLink}
          </button>
        </div>
      </section>

      {editing && (
        <EditGroup
          token={token}
          view={view}
          onSaved={async () => {
            await reload()
            setEditing(false)
            toast(t.infoUpdated)
          }}
        />
      )}

      <Progress view={view} />

      {isOpen && (
        <Card title={justCreated ? t.createdTitle : t.inviteTitle} description={t.inviteDescription}>
          <div className="flex flex-col gap-3">
            <div className="rounded-field bg-field px-4 py-3 text-center shadow-soft">
              <p className="text-footnote text-label-tertiary">{t.inviteCode}</p>
              <p className="font-mono text-title-2 tracking-[0.25em]">{group.invite_code}</p>
            </div>
            <ShareButtons
              link={links.invite(group.invite_code)}
              message={share.invite(group, group.invite_code)}
              copyLabel={t.copyInvite}
              copiedToast={t.inviteCopied}
            />
          </div>
        </Card>
      )}

      {showAdminLink && <PrivateAccess token={token} />}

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
  const t = useCopy(copy).progress
  const steps = [
    { label: t.invite, done: total >= 3 || drawn },
    { label: t.draw, done: drawn },
    { label: t.allSeen, done: drawn && revealed === total },
  ]
  const current = steps.findIndex((step) => !step.done)
  if (current === -1) return null
  const missing = Math.max(0, 3 - total)

  const next = !drawn
    ? missing > 0
      ? t.inviteMore(missing)
      : t.ready
    : t.notSeen(total - revealed, total)

  return (
    <section aria-label={t.label} className="rounded-card bg-bg-secondary p-5 sm:p-6">
      <ol className="grid grid-cols-3">
        {steps.map((step, index) => {
          const active = index === current
          return (
            <li key={step.label} className="relative flex flex-col items-center gap-2 text-center">
              {index > 0 && (
                <span
                  className={`absolute top-3.5 right-[calc(50%+1.375rem)] left-[calc(-50%+1.375rem)] h-0.5 -translate-y-1/2 rounded-full ${steps[index - 1]?.done ? 'bg-success' : 'bg-separator'}`}
                  aria-hidden
                />
              )}
              <span
                className={`relative inline-flex size-7 items-center justify-center rounded-full text-footnote font-semibold transition ${
                  step.done ? 'bg-success text-white' : active ? 'bg-accent text-white' : 'bg-fill-strong text-label-tertiary'
                }`}
                aria-hidden
              >
                {step.done ? <Check className="size-4" /> : index + 1}
              </span>
              <span className={`text-footnote font-medium ${step.done || active ? 'text-label' : 'text-label-tertiary'}`}>
                {step.label}
                <span className="sr-only">{step.done ? t.done : active ? t.current : ''}</span>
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
  const t = useCopy(copy)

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
    <Card title={t.editTitle}>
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
          {t.saveChanges}
        </Button>
      </form>
    </Card>
  )
}

function Stat({ label, value, total, icon: Icon, tone }: { label: string; value: number; total: number; icon: LucideIcon; tone: string }) {
  const t = useCopy(copy).participants
  const complete = total > 0 && value === total

  return (
    <li className="relative flex items-center gap-3 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[3.75rem] not-first:before:h-px not-first:before:bg-separator/60">
      <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] text-white shadow-soft ${tone}`} aria-hidden>
        <Icon className="size-[1.125rem]" strokeWidth={2.25} />
      </span>
      <span className="min-w-0 flex-1 text-subhead font-medium">{label}</span>
      <span className="inline-flex shrink-0 items-center gap-1 text-subhead text-label-secondary tabular-nums">
        {complete && <Check className="size-4 text-success" strokeWidth={2.5} aria-hidden />}
        <span className="font-semibold text-label">{value}</span> {t.of} {total}
      </span>
    </li>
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
  const { locale } = useLocale()
  const t = useCopy(copy).participants
  const share = shareMessages(locale)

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
      toast(t.added(parsed.data))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setAdding(false)
    }
  }

  async function handleRemove(participant: AdminParticipant) {
    const ok = await confirm({
      title: t.removeTitle(participant.name),
      message: t.removeMessage,
      confirmLabel: t.remove,
      tone: 'danger',
    })
    if (!ok) return
    setBusyId(participant.id)
    setError(null)
    try {
      await api.removeParticipant(token, participant.id)
      await reload()
      toast(t.removed(participant.name))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function handleReset(participant: AdminParticipant) {
    const ok = await confirm({
      title: t.resetTitle(participant.name),
      message: participant.revealed ? t.resetRevealedMessage : t.resetMessage,
      confirmLabel: t.reset,
    })
    if (!ok) return
    setBusyId(participant.id)
    setError(null)
    try {
      await api.resetParticipantLink(token, participant.id)
      await reload()
      toast(t.resetDone(participant.name))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const withWishlist = participants.filter((p) => p.has_wishlist).length
  const revealed = participants.filter((p) => p.revealed).length

  return (
    <Card title={t.title}>
      <ul className="mb-4 rounded-field bg-field shadow-soft">
        <Stat label={t.wishlists} value={withWishlist} total={participants.length} icon={Gift} tone="bg-gradient-to-br from-[#ff5c5c] to-[#ff9f0a]" />
        {!isOpen && <Stat label={t.seen} value={revealed} total={participants.length} icon={Eye} tone="bg-gradient-to-br from-[#0a84ff] to-[#5e5ce6]" />}
      </ul>
      <ul className="flex flex-col divide-y divide-separator/60">
        {participants.map((participant) => (
          <li key={participant.id} className="flex flex-wrap items-center gap-3 py-3">
            <Avatar name={participant.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-headline font-medium">
                {participant.name}
                {participant.is_organizer && <span className="ml-2 text-footnote font-normal text-label-secondary">{t.you}</span>}
              </p>
              <p className="flex flex-wrap gap-x-3 text-footnote text-label-secondary">
                <span className="inline-flex items-center gap-1">
                  {participant.has_wishlist ? <Check className="size-3.5 text-success" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                  {participant.has_wishlist ? t.hasWishlist : t.noWishlist}
                </span>
                {!participant.is_organizer && (
                  <span className="inline-flex items-center gap-1">
                    {participant.claimed ? <KeyRound className="size-3.5 text-success" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
                    {participant.claimed ? t.linkActive : t.linkNotOpened}
                  </span>
                )}
                {(participant.is_organizer || participant.claimed) && (
                  <span className="inline-flex items-center gap-1">
                    {participant.has_pin ? <Lock className="size-3.5 text-success" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                    {participant.has_pin ? t.hasPin : t.noPin}
                  </span>
                )}
                {!isOpen && (
                  <span className="inline-flex items-center gap-1">
                    {participant.revealed ? <Eye className="size-3.5 text-success" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                    {participant.revealed ? t.revealed : t.notRevealed}
                  </span>
                )}
              </p>
            </div>
            {participant.is_organizer && participant.access_token && (
              <Link
                to={paths.participant(participant.access_token)}
                title={t.wishlistLabel}
                className={`inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-4 whitespace-nowrap sm:min-h-10 sm:w-auto sm:shrink-0 sm:px-3.5 text-subhead font-medium transition ${
                  participant.has_wishlist ? 'bg-fill-strong text-label hover:brightness-95 dark:hover:brightness-125' : 'bg-accent text-white hover:bg-accent-hover'
                }`}
              >
                <Gift className="size-4" aria-hidden />
                {participant.has_wishlist ? t.editWishlist : t.makeWishlist}
              </Link>
            )}
            {participant.claim_token && (
              <ShareButtons
                compact
                link={links.claim(participant.claim_token)}
                message={share.claimLink(group.name, participant.name, participant.claim_token, !isOpen)}
                copyLabel={t.copyLink(participant.name)}
              />
            )}
            {participant.claimed && !participant.is_organizer && (
              <button
                type="button"
                onClick={() => handleReset(participant)}
                disabled={busyId === participant.id}
                aria-label={t.resetLabel(participant.name)}
                title={t.reset}
                className="inline-flex size-11 items-center justify-center rounded-full text-label-tertiary transition hover:bg-fill-strong hover:text-label disabled:opacity-50"
              >
                <RefreshCw className="size-5" aria-hidden />
              </button>
            )}
            {isOpen && !participant.is_organizer && (
              <button
                type="button"
                onClick={() => handleRemove(participant)}
                disabled={busyId === participant.id}
                aria-label={t.removeLabel(participant.name)}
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
              {t.newNameLabel}
            </label>
            <input
              id="new-participant"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              placeholder={t.placeholder}
              maxLength={60}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              aria-invalid={error ? true : undefined}
              className="min-w-0 flex-1 rounded-field border border-transparent bg-field px-4 py-3 text-body shadow-soft placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none aria-invalid:border-danger"
            />
            <Button type="submit" variant={name.trim() ? 'primary' : 'secondary'} loading={adding} disabled={!name.trim()} icon={<Plus className="size-5" aria-hidden />}>
              {t.add}
            </Button>
          </div>
          <p className="px-1 text-footnote text-label-tertiary">{t.addHint}</p>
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

function DrawPanel({ token, view, reload }: ContentProps) {
  const { toast, confirm } = useFeedback()
  const { group, participants } = view
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const revealedCount = participants.filter((p) => p.revealed).length
  const locked = participants.some((p) => p.revealed)
  const organizer = participants.find((p) => p.is_organizer)
  const withoutWishlist = participants.filter((p) => !p.has_wishlist).length
  const t = useCopy(copy).draw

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
      title: t.confirmTitle(participants.length),
      message: withoutWishlist > 0 ? t.withoutWishlist(withoutWishlist) : t.closesGroup,
      confirmLabel: t.confirm,
    })
    if (ok) void run(() => api.draw(token), t.done)
  }

  async function handleUndo() {
    const ok = await confirm({
      title: t.undoTitle,
      message: t.undoMessage,
      confirmLabel: t.undoConfirm,
      tone: 'danger',
    })
    if (ok) void run(() => api.undoDraw(token), t.undone)
  }

  async function handleRedraw() {
    const ok = await confirm({
      title: t.redrawTitle,
      message: t.redrawMessage(participants.length),
      confirmLabel: t.redrawConfirm,
      tone: 'danger',
    })
    if (ok) void run(() => api.redraw(token), t.redrawn)
  }

  const allRevealed = participants.length > 0 && revealedCount === participants.length

  if (group.status === 'drawn') {
    return (
      <Card title={t.drawnTitle} description={t.drawnDescription}>
        <div className="flex flex-col gap-4">
          {organizer?.access_token && (
            <Link
              to={paths.participant(organizer.access_token)}
              state={{ focusReveal: true }}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white hover:bg-accent-hover"
            >
              <Gift className="size-5" aria-hidden />
              {t.seeMine}
            </Link>
          )}
          <FormError message={error} />
          {allRevealed ? (
            <div className="flex flex-col gap-2">
              <Button variant="ghost" onClick={handleRedraw} loading={busy} icon={<Shuffle className="size-5" aria-hidden />} className="text-danger! hover:bg-danger-soft!">
                {t.redraw}
              </Button>
              <p className="text-center text-footnote text-label-tertiary">{t.redrawHint}</p>
            </div>
          ) : locked ? (
            <p className="text-center text-footnote text-label-tertiary">
              {t.locked} {t.redrawLocked}
            </p>
          ) : (
            <Button variant="ghost" onClick={handleUndo} loading={busy} icon={<RotateCcw className="size-5" aria-hidden />} className="text-danger! hover:bg-danger-soft!">
              {t.undo}
            </Button>
          )}
        </div>
      </Card>
    )
  }

  const missing = Math.max(0, 3 - participants.length)

  return (
    <Card
      title={t.title}
      description={missing > 0 ? t.missing(missing) : t.ready}
    >
      <div className="flex flex-col gap-3">
        <FormError message={error} />
        <Button onClick={handleDraw} loading={busy} disabled={missing > 0} block icon={<Shuffle className="size-5" aria-hidden />}>
          {t.run}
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
  const t = useCopy(copy).deleteGroup

  async function handleDelete() {
    const ok = await confirm({
      title: t.title(groupName),
      message: t.message,
      confirmLabel: t.confirm,
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    setError(null)
    try {
      await api.deleteGroup(token)
      forgetGroups([token, ...getSavedGroups().filter((group) => group.inviteCode === inviteCode).map((group) => group.token)])
      toast(t.done)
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
        {t.button}
      </button>
      <FormError message={error} />
    </div>
  )
}

function PrivateAccess({ token }: { token: string }) {
  const t = useCopy(copy)
  const { toast } = useFeedback()

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(links.organizer(token))
      toast(t.panelCopied)
    } catch {
      window.prompt(t.copyPanelLink, links.organizer(token))
    }
  }

  return (
    <section className="rounded-card border border-dashed border-separator p-5 sm:p-6">
      <h2 className="inline-flex items-center gap-2 text-headline font-semibold">
        <Lock className="size-4 text-label-secondary" aria-hidden />
        {t.privateTitle}
      </h2>
      <p className="mt-2 text-subhead text-label-secondary">{t.panelLinkDescription}</p>
      <Button variant="secondary" onClick={copyLink} icon={<Copy className="size-5" aria-hidden />} className="mt-4" block>
        {t.copyPanelLink}
      </Button>
    </section>
  )
}
