import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ArrowRight, Eye, Gift, ListChecks } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { AvatarStack } from '@/components/ui/avatar'
import { ErrorState, LoadingState } from '@/components/ui/states'
import { GroupSummary } from '@/components/features/group-summary'
import { useResource } from '@/hooks/use-resource'
import { findSavedByInvite, saveGroup } from '@/lib/saved-groups'
import { paths } from '@/lib/routes'
import { api, type GroupPreview } from '@/services/api'
import { personName } from '@/validation/forms'

const howItWorks = [
  { icon: ListChecks, text: 'Você entra com seu nome e escreve o que gostaria de ganhar.' },
  { icon: Gift, text: 'Quem organiza faz o sorteio quando todos tiverem entrado.' },
  { icon: Eye, text: 'Você volta pelo seu link e descobre quem tirou. Só você vê.' },
]

export function JoinPage() {
  const { code = '' } = useParams()
  const inviteCode = code.toUpperCase()
  const preview = useResource(() => api.getGroupPreview(inviteCode), inviteCode)

  if (preview.status === 'loading') return <LoadingState />
  if (preview.status === 'error') {
    return <ErrorState title="Convite não encontrado" message="Confira o código ou peça um novo link para quem organiza o grupo." />
  }

  return <JoinContent inviteCode={inviteCode} group={preview.data} />
}

function JoinContent({ inviteCode, group }: { inviteCode: string; group: GroupPreview }) {
  const navigate = useNavigate()
  const [saved] = useState(() => findSavedByInvite(inviteCode))
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [duplicate, setDuplicate] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const parsed = personName.safeParse(name)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Nome inválido')
      return
    }
    setError(null)
    setDuplicate(false)
    setSubmitting(true)
    try {
      const result = await api.joinGroup(inviteCode, parsed.data)
      saveGroup({ name: group.name, role: 'participant', token: result.participant_token, inviteCode })
      navigate(paths.participant(result.participant_token), { replace: true, state: { justJoined: true } })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Algo deu errado'
      setError(message)
      setDuplicate(message.includes('Já existe alguém com esse nome'))
      setSubmitting(false)
    }
  }

  const invitedBy = group.organizer_name ? `${group.organizer_name} te convidou para` : 'Você foi convidado para'
  const alreadyIn = saved.participant ?? saved.admin

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-subhead font-medium text-accent">{invitedBy}</p>
        <h1 className="mt-1 font-display text-large-title font-bold">{group.name}</h1>
        <div className="mt-4">
          <GroupSummary eventDate={group.event_date} budgetCents={group.budget_cents} participantCount={group.participants.length} />
        </div>
        {group.participants.length > 0 && (
          <div className="mt-5 flex items-center gap-3">
            <AvatarStack names={group.participants} />
            <p className="text-subhead text-label-secondary">
              {group.participants.slice(0, 2).join(', ')}
              {group.participants.length > 2 ? ` e mais ${group.participants.length - 2}` : ''} já {group.participants.length === 1 ? 'está' : 'estão'} no
              grupo
            </p>
          </div>
        )}
      </section>

      {alreadyIn ? (
        <Card title="Você já está neste grupo" description="Encontramos sua participação salva neste aparelho.">
          <Link
            to={saved.participant ? paths.participant(saved.participant.token) : paths.organizer(saved.admin?.token ?? '')}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-button bg-accent px-5 text-headline font-semibold text-white hover:bg-accent-hover"
          >
            {saved.participant ? 'Abrir minha participação' : 'Abrir painel do organizador'}
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </Card>
      ) : group.status === 'drawn' ? (
        <Card title="O sorteio já aconteceu">
          <p className="text-body text-label-secondary">
            Este grupo não aceita mais pessoas. Se você já participa, abra o link pessoal que recebeu. Se não, fale com{' '}
            {group.organizer_name ?? 'quem organiza'}.
          </p>
        </Card>
      ) : (
        <Card title="Entrar no grupo" description="Use o nome pelo qual a turma te conhece.">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <Input
              label="Seu nome"
              placeholder="Exemplo: Marina"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setError(null)
              }}
              error={error ?? undefined}
              hint={
                duplicate
                  ? undefined
                  : 'Se houver duas pessoas com o mesmo nome, inclua o sobrenome.'
              }
              maxLength={60}
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="go"
              required
            />
            {duplicate && (
              <p className="rounded-field bg-fill px-4 py-3 text-subhead text-label-secondary">
                Se você já entrou antes, abra o link pessoal que apareceu quando entrou. Se é outra pessoa, adicione o sobrenome.
              </p>
            )}
            <Button type="submit" loading={submitting} block>
              Participar
            </Button>
          </form>
        </Card>
      )}

      <section aria-labelledby="how-title" className="px-1">
        <h2 id="how-title" className="text-headline font-semibold">
          Como funciona
        </h2>
        <ol className="mt-3 flex flex-col gap-3">
          {howItWorks.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3 text-subhead text-label-secondary">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="pt-1.5">{text}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
