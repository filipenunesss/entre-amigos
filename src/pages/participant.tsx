import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Check, CloudOff, Gift, Hourglass, LoaderCircle, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/field'
import { Avatar } from '@/components/ui/avatar'
import { ShareButtons } from '@/components/ui/share-buttons'
import { ErrorState, LoadingState } from '@/components/ui/states'
import { GroupSummary } from '@/components/features/group-summary'
import { useAutoRefresh } from '@/hooks/use-auto-refresh'
import { useResource } from '@/hooks/use-resource'
import { formatBudget, formatCountdown, links, messages } from '@/lib/format'
import { forgetGroup, saveGroup } from '@/lib/saved-groups'
import { api, type Match, type ParticipantView } from '@/services/api'

export function ParticipantPage() {
  const { token = '' } = useParams()
  const view = useResource(() => api.getParticipantView(token), token)
  useAutoRefresh(view.reload)

  const groupName = view.data?.group.name
  const inviteCode = view.data?.group.invite_code
  useEffect(() => {
    if (groupName) saveGroup({ name: groupName, role: 'participant', token, inviteCode })
  }, [groupName, inviteCode, token])

  const gone = view.status === 'error' && view.error.includes('inválido')
  useEffect(() => {
    if (gone) forgetGroup(token)
  }, [gone, token])

  if (view.status === 'loading') return <LoadingState />
  if (view.status === 'error') return <ErrorState message={view.error} onRetry={view.reload} />

  return <ParticipantContent token={token} view={view.data} />
}

function ParticipantContent({ token, view }: { token: string; view: ParticipantView }) {
  const location = useLocation()
  const justJoined = (location.state as { justJoined?: boolean } | null)?.justJoined === true
  const { group, me } = view
  const isOpen = group.status === 'open'
  const organizer = group.organizer_name && !me.is_organizer ? group.organizer_name : null

  return (
    <div className="flex flex-col gap-6">
      <section>
        <p className="text-subhead font-medium text-accent">Olá, {me.name}</p>
        <h1 className="mt-1 font-display text-large-title font-bold">{group.name}</h1>
        {organizer && <p className="mt-1 text-subhead text-label-secondary">Organizado por {organizer}</p>}
        <div className="mt-4">
          <GroupSummary eventDate={group.event_date} budgetCents={group.budget_cents} participantCount={view.participants.length} />
        </div>
        {group.notes && (
          <p className="mt-4 rounded-field bg-bg-secondary px-4 py-3 text-body whitespace-pre-line text-label-secondary">{group.notes}</p>
        )}
      </section>

      {justJoined && (
        <Card
          title="Pronto, você entrou!"
          description="Guarde este link: é por ele que você vai ver quem tirou. Mande para você mesmo no WhatsApp para não perder."
        >
          <ShareButtons link={links.participant(token)} message={messages.personalLink(group.name, me.name, token)} copyLabel="Copiar meu link" />
        </Card>
      )}

      {isOpen ? (
        <section className="flex items-start gap-4 rounded-card bg-bg-secondary p-5 sm:p-6">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Hourglass className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-headline font-semibold">Aguardando o sorteio</h2>
            <p className="mt-1 text-subhead text-label-secondary">
              Quando {organizer ?? 'quem organiza'} fizer o sorteio, é só voltar a este link para descobrir quem você tirou. Enquanto isso, capriche
              na sua lista de desejos.
            </p>
          </div>
        </section>
      ) : (
        <Reveal token={token} alreadyRevealed={me.revealed} budgetCents={group.budget_cents} eventDate={group.event_date} />
      )}

      <Wishlist token={token} initial={me.wishlist ?? ''} autoFocus={justJoined && !me.wishlist} />

      <Card title="Quem participa" description={`${view.participants.length} ${view.participants.length === 1 ? 'pessoa' : 'pessoas'} no grupo`}>
        <ul className="flex flex-wrap gap-2">
          {view.participants.map((name) => (
            <li key={name} className="inline-flex items-center gap-2 rounded-full bg-field py-1 pr-3.5 pl-1 text-subhead shadow-soft">
              <Avatar name={name} size="sm" />
              {name}
              {name === me.name && <span className="text-label-tertiary">(você)</span>}
            </li>
          ))}
        </ul>
        {isOpen && (
          <div className="mt-5 border-t border-separator/60 pt-5">
            <p className="mb-3 inline-flex items-center gap-2 text-subhead font-medium">
              <UserPlus className="size-4 text-accent" aria-hidden />
              Falta alguém? Mande o convite
            </p>
            <ShareButtons
              link={links.invite(group.invite_code)}
              message={messages.invite(group, group.invite_code)}
              copyLabel="Copiar convite"
              copiedToast="Convite copiado"
            />
          </div>
        )}
      </Card>
    </div>
  )
}

interface RevealProps {
  token: string
  alreadyRevealed: boolean
  budgetCents: number | null
  eventDate: string | null
}

function Reveal({ token, alreadyRevealed, budgetCents, eventDate }: RevealProps) {
  const [match, setMatch] = useState<Match | null>(null)
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const budget = formatBudget(budgetCents)
  const countdown = formatCountdown(eventDate)

  async function reveal() {
    setLoading(true)
    setError(null)
    try {
      setMatch(match ?? (await api.revealMatch(token)))
      setVisible(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Algo deu errado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="overflow-hidden rounded-card bg-label p-6 text-bg sm:p-8" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        {visible && match ? (
          <motion.div
            key="match"
            initial={{ opacity: 0, scale: 0.92, filter: 'blur(8px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
            className="text-center"
          >
            <p className="text-subhead opacity-70">Você tirou</p>
            <p className="mt-2 font-display text-large-title font-bold sm:text-hero">{match.name}</p>
            {(budget || countdown) && (
              <p className="mt-2 text-subhead opacity-70">
                {[budget && `Presente de até ${budget}`, countdown && `troca ${countdown}`].filter(Boolean).join(' · ')}
              </p>
            )}
            <div className="mx-auto mt-5 max-w-md rounded-field bg-bg/10 p-4 text-left">
              <p className="text-footnote font-medium opacity-70">Lista de desejos de {match.name}</p>
              <p className="mt-1 text-body whitespace-pre-line">
                {match.wishlist ?? `${match.name} ainda não escreveu nada. Volte mais tarde para conferir.`}
              </p>
            </div>
            <button type="button" onClick={() => setVisible(false)} className="mt-5 min-h-11 px-4 text-subhead font-medium opacity-70 hover:opacity-100">
              Esconder
            </button>
          </motion.div>
        ) : (
          <motion.div key="hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="text-center">
            <Gift className="mx-auto size-10" aria-hidden />
            <h2 className="mt-3 text-title-2 font-semibold">O sorteio foi feito!</h2>
            <p className="mx-auto mt-1 max-w-sm text-subhead opacity-70">
              {alreadyRevealed ? 'Você já viu, mas pode conferir de novo quando quiser.' : 'Garanta que ninguém está olhando a sua tela.'}
            </p>
            <Button onClick={reveal} loading={loading} className="mt-5 bg-bg! text-label! hover:opacity-90">
              Ver quem eu tirei
            </Button>
            {error && <p className="mt-3 text-subhead text-danger">{error}</p>}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function Wishlist({ token, initial, autoFocus }: { token: string; initial: string; autoFocus: boolean }) {
  const [value, setValue] = useState(initial)
  const [state, setState] = useState<SaveState>('idle')
  const lastSaved = useRef(initial)
  const timer = useRef<number | undefined>(undefined)

  async function save(text: string) {
    window.clearTimeout(timer.current)
    if (text.trim() === lastSaved.current.trim()) return
    setState('saving')
    try {
      await api.updateWishlist(token, text)
      lastSaved.current = text
      setState('saved')
    } catch {
      setState('error')
    }
  }

  function handleChange(text: string) {
    setValue(text)
    setState('idle')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void save(text), 900)
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const status = {
    idle: null,
    saving: (
      <span className="inline-flex items-center gap-1.5">
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> Salvando…
      </span>
    ),
    saved: (
      <span className="inline-flex items-center gap-1.5 text-success">
        <Check className="size-3.5" aria-hidden /> Salvo
      </span>
    ),
    error: (
      <span className="inline-flex flex-wrap items-center gap-1.5 text-danger">
        <CloudOff className="size-3.5" aria-hidden /> Não foi possível salvar.
        <button type="button" className="font-medium underline" onClick={() => void save(value)}>
          Tentar de novo
        </button>
      </span>
    ),
  }[state]

  return (
    <Card title="Sua lista de desejos" description="Quem te tirou vai ver isto. Salva automaticamente enquanto você escreve.">
      <Textarea
        label="O que você gostaria de ganhar"
        placeholder={'Exemplo:\n• Livro de ficção científica\n• Camiseta tamanho M, cores escuras\n• Nada de chocolate'}
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onBlur={() => void save(value)}
        maxLength={2000}
        autoFocus={autoFocus}
        hint={<span aria-live="polite">{status ?? 'Dica: tamanhos, cores e o que você não gosta ajudam muito.'}</span>}
        className="min-h-36"
      />
    </Card>
  )
}
