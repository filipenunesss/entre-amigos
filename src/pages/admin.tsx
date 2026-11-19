import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CalendarCheck, Eye, LoaderCircle, LogOut, Mail, Search, ShieldAlert, Shuffle, Trash2, Users } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { ErrorState, FormError, LoadingState } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { useResource } from '@/hooks/use-resource'
import {
  adminClient,
  deleteGroup,
  getAdminStats,
  GROUPS_PAGE,
  listGroups,
  sendMagicLink,
  type AdminGroup,
  type AdminStats,
  type DayStats,
  type GroupFilter,
  type Metric,
} from '@/lib/admin'

const number = new Intl.NumberFormat('pt-BR')
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

function formatDay(iso: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1).toLocaleDateString('pt-BR', options)
}

const metrics: { key: Metric; label: string; title: string; icon: typeof Users }[] = [
  { key: 'groups_created', label: 'Grupos', title: 'Grupos criados', icon: CalendarCheck },
  { key: 'participants_joined', label: 'Participantes', title: 'Participantes', icon: Users },
  { key: 'draws', label: 'Sorteios', title: 'Sorteios feitos', icon: Shuffle },
  { key: 'reveals', label: 'Resultados', title: 'Resultados vistos', icon: Eye },
]

const ranges = [7, 30, 90]

export function AdminPage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    void adminClient.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = adminClient.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.append(meta)
    return () => meta.remove()
  }, [])

  if (session === undefined) return <LoadingState />
  if (!session) return <Login />
  return <Dashboard email={session.user.email ?? ''} />
}

function Login() {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const value = email.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      setError('Informe um e-mail válido.')
      return
    }
    setSending(true)
    setError(null)
    try {
      await sendMagicLink(value)
      setSentTo(value)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar o link.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 pt-6">
      <section className="text-center">
        <span className="mx-auto inline-flex size-14 items-center justify-center rounded-full bg-accent-soft text-accent">
          <ShieldAlert className="size-7" aria-hidden />
        </span>
        <h1 className="mt-4 font-display text-title font-bold">Painel geral</h1>
        <p className="mt-1 text-body text-label-secondary">Acesso restrito à administração do entramigos.</p>
      </section>

      {sentTo ? (
        <Card>
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
            <div>
              <h2 className="text-headline font-semibold">Confira seu e-mail</h2>
              <p className="mt-1 text-subhead text-label-secondary">
                Enviamos um link de acesso para <span className="font-medium text-label">{sentTo}</span>. Abra o link neste mesmo navegador.
              </p>
              <button type="button" onClick={() => setSentTo(null)} className="mt-3 text-subhead font-medium text-accent">
                Usar outro e-mail
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <Card>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <Input
              label="E-mail"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError(null)
              }}
              autoComplete="email"
              inputMode="email"
              placeholder="voce@exemplo.com"
              required
            />
            <FormError message={error} />
            <Button type="submit" loading={sending} block>
              Enviar link de acesso
            </Button>
          </form>
        </Card>
      )}
    </div>
  )
}

function Dashboard({ email }: { email: string }) {
  const [days, setDays] = useState(30)
  const stats = useResource(() => getAdminStats(days), String(days))

  const signOut = () => void adminClient.auth.signOut()

  if (stats.status === 'error') {
    if (stats.error === 'Acesso restrito') {
      return (
        <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
          <h1 className="text-title-2 font-semibold">Sem acesso</h1>
          <p className="max-w-sm text-body text-label-secondary">
            O e-mail <span className="font-medium text-label">{email}</span> não tem permissão para ver o painel geral.
          </p>
          <Button variant="secondary" onClick={signOut} className="mt-3">
            Sair
          </Button>
        </div>
      )
    }
    return <ErrorState message={stats.error} onRetry={stats.reload} />
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-subhead font-medium text-accent">Painel geral</p>
          <h1 className="mt-1 font-display text-large-title font-bold">
            entr<span className="text-[#ff5c5c]">a</span>migos em números
          </h1>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-fill px-3.5 text-subhead font-medium text-label-secondary transition hover:bg-fill-strong hover:text-label"
        >
          <LogOut className="size-4" aria-hidden />
          Sair
        </button>
      </section>

      <Segmented
        label="Período"
        options={ranges.map((value) => ({ value: String(value), label: `${value} dias` }))}
        value={String(days)}
        onChange={(value) => setDays(Number(value))}
      />

      {stats.status === 'loading' ? <LoadingState /> : <Overview stats={stats.data} days={days} />}

      <GroupsCard onChange={() => void stats.reload()} />
    </div>
  )
}

function Overview({ stats, days }: { stats: AdminStats; days: number }) {
  const [metric, setMetric] = useState<Metric>('groups_created')
  const current = metrics.find((item) => item.key === metric) ?? metrics[0]!
  const sumInRange = (key: Metric) => stats.days.reduce((total, day) => total + day[key], 0)

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ key, title, icon: Icon }) => (
          <li key={key} className="flex flex-col rounded-card bg-bg-secondary p-5">
            <p className="flex items-start gap-1.5 text-subhead text-label-secondary">
              <Icon className="mt-[0.1875rem] size-4 shrink-0" aria-hidden />
              {title}
            </p>
            <p className="mt-auto pt-2 font-display text-title font-bold tabular-nums">{number.format(stats.totals[key])}</p>
            <p className="mt-1 text-footnote text-label-tertiary">
              <span className="font-medium text-label-secondary tabular-nums">+{number.format(sumInRange(key))}</span> em {days} dias
            </p>
          </li>
        ))}
      </ul>

      <Card title={`${current.title} por dia`} description={`Últimos ${days} dias, no horário de Brasília.`}>
        <Segmented
          label="Métrica"
          options={metrics.map(({ key, label }) => ({ value: key, label }))}
          value={metric}
          onChange={(value) => setMetric(value as Metric)}
        />
        <div className="mt-5">
          <BarChart data={stats.days} metric={metric} label={current.title} />
        </div>
      </Card>

      <Card title="Agora no sistema" description="Grupos ativos. Cada grupo é apagado 60 dias depois da troca; os totais acima continuam contando.">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-5">
          {[
            { label: 'Grupos ativos', value: number.format(stats.active.groups) },
            { label: 'Aguardando sorteio', value: number.format(stats.active.open) },
            { label: 'Já sorteados', value: number.format(stats.active.drawn) },
            { label: 'Participantes', value: number.format(stats.active.participants) },
            { label: 'Média por grupo', value: decimal.format(stats.active.avg_group_size) },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col">
              <dt className="mb-auto text-footnote text-label-secondary">{label}</dt>
              <dd className="mt-1 text-title-2 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {stats.totals.since && (
          <p className="mt-5 text-footnote text-label-tertiary">
            Contagem desde {formatDay(stats.totals.since, { day: 'numeric', month: 'long', year: 'numeric' })}.
          </p>
        )}
      </Card>
    </>
  )
}

interface SegmentedProps {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}

function Segmented({ label, options, value, onChange }: SegmentedProps) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-fill p-1">
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-h-9 shrink-0 rounded-full px-3.5 text-subhead font-medium transition ${
              active ? 'bg-bg-elevated text-label shadow-soft' : 'text-label-secondary hover:text-label'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

function niceMax(value: number) {
  if (value <= 4) return 4
  const power = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * power >= value) ?? 10
  return step * power
}

function BarChart({ data, metric, label }: { data: DayStats[]; metric: Metric; label: string }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((day) => day[metric])))
  const ticks = [max, max / 2, 0]
  const labelEvery = Math.ceil(data.length / 6)
  const hovered = active === null ? null : data[active]

  return (
    <figure>
      <div className="relative" onPointerLeave={() => setActive(null)}>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 bottom-6">
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 flex h-0 items-center gap-2" style={{ top: `${100 - (tick / max) * 100}%` }}>
              <span className="w-8 text-right text-footnote text-label-tertiary tabular-nums">{number.format(tick)}</span>
              <span className={`h-px flex-1 ${tick === 0 ? 'bg-separator' : 'bg-separator/50'}`} />
            </div>
          ))}
        </div>

        <div aria-hidden className="ml-10 flex h-52 items-end gap-0.5 pb-6">
          {data.map((day, index) => {
            const value = day[metric]
            const height = value ? Math.max((value / max) * 100, 2) : 0
            return (
              <div
                key={day.day}
                onPointerEnter={() => setActive(index)}
                onPointerDown={() => setActive(index)}
                className="relative flex h-full flex-1 items-end"
              >
                <div
                  className={`w-full rounded-t-[4px] bg-accent transition-opacity ${active !== null && active !== index ? 'opacity-40' : ''}`}
                  style={{ height: `${height}%` }}
                />
                {index % labelEvery === 0 && (
                  <span className="absolute top-full mt-1.5 left-1/2 -translate-x-1/2 text-footnote whitespace-nowrap text-label-tertiary">
                    {formatDay(day.day)}
                  </span>
                )}
              </div>
            )
          })}
        </div>

        {hovered && active !== null && (
          <div
            aria-hidden
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-field bg-label px-3 py-2 text-footnote whitespace-nowrap text-bg shadow-raised"
            style={{ left: `calc(2.5rem + (100% - 2.5rem) * ${(active + 0.5) / data.length})` }}
          >
            <p className="opacity-70">{formatDay(hovered.day, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
            <p className="font-semibold tabular-nums">
              {number.format(hovered[metric])} {label.toLowerCase()}
            </p>
          </div>
        )}
      </div>

      <table className="sr-only">
        <caption>{label} por dia</caption>
        <thead>
          <tr>
            <th scope="col">Dia</th>
            <th scope="col">{label}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((day) => (
            <tr key={day.day}>
              <td>{formatDay(day.day, { day: 'numeric', month: 'long' })}</td>
              <td>{day[metric]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

const filters: { value: GroupFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'open', label: 'Aguardando' },
  { value: 'drawn', label: 'Sorteados' },
]

function GroupsCard({ onChange }: { onChange: () => void }) {
  const { toast, confirm } = useFeedback()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<GroupFilter>('all')
  const [result, setResult] = useState<{ key: string; groups: AdminGroup[]; total: number; error: boolean } | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const key = `${filter}:${query}`
  const loading = result?.key !== key
  const groups = loading ? [] : result.groups
  const total = loading ? 0 : result.total

  useEffect(() => {
    let active = true
    listGroups(query, filter, 0).then(
      (page) => active && setResult({ key, groups: page.groups, total: page.total, error: false }),
      () => active && setResult({ key, groups: [], total: 0, error: true }),
    )
    return () => {
      active = false
    }
  }, [key, query, filter])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const page = await listGroups(query, filter, groups.length)
      setResult((current) => current && { ...current, groups: [...current.groups, ...page.groups], total: page.total })
    } catch {
      toast('Não foi possível carregar mais grupos.')
    } finally {
      setLoadingMore(false)
    }
  }

  async function handleDelete(group: AdminGroup) {
    const ok = await confirm({
      title: `Excluir "${group.name}"?`,
      message: 'O grupo, os participantes e o sorteio são apagados para sempre, e os links deixam de funcionar. Os totais do painel continuam contando.',
      confirmLabel: 'Excluir grupo',
      tone: 'danger',
    })
    if (!ok) return
    setDeleting(group.id)
    try {
      await deleteGroup(group.id)
      setResult((current) => current && { ...current, groups: current.groups.filter((item) => item.id !== group.id), total: current.total - 1 })
      toast('Grupo excluído')
      onChange()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível excluir o grupo.')
    } finally {
      setDeleting(null)
    }
  }

  return (
    <Card title="Grupos" description="Nome, código e números de cada grupo. Participantes, listas e resultados não aparecem aqui.">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Buscar por nome ou código</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-label-tertiary" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nome ou código"
            className="w-full rounded-field border border-transparent bg-field py-3 pr-4 pl-11 text-body shadow-soft placeholder:text-placeholder focus:border-accent focus:ring-4 focus:ring-accent-soft focus:outline-none"
          />
        </label>
        <Segmented label="Situação" options={filters} value={filter} onChange={(value) => setFilter(value as GroupFilter)} />
      </div>

      <div className="mt-5" aria-live="polite">
        {loading ? (
          <div className="flex justify-center py-10">
            <LoaderCircle className="size-6 animate-spin text-label-tertiary" aria-hidden />
          </div>
        ) : result.error ? (
          <p className="py-8 text-center text-subhead text-label-secondary">Não foi possível carregar os grupos.</p>
        ) : groups.length === 0 ? (
          <p className="py-8 text-center text-subhead text-label-secondary">Nenhum grupo encontrado.</p>
        ) : (
          <>
            <p className="mb-3 px-1 text-footnote text-label-tertiary">
              {number.format(total)} {total === 1 ? 'grupo' : 'grupos'}
            </p>
            <ul className="flex flex-col gap-2">
              {groups.map((group) => (
                <GroupRow key={group.id} group={group} deleting={deleting === group.id} onDelete={() => void handleDelete(group)} />
              ))}
            </ul>
            {groups.length < total && (
              <Button variant="ghost" block onClick={() => void loadMore()} loading={loadingMore} className="mt-3">
                Carregar mais {Math.min(GROUPS_PAGE, total - groups.length)}
              </Button>
            )}
          </>
        )}
      </div>
    </Card>
  )
}

function GroupRow({ group, deleting, onDelete }: { group: AdminGroup; deleting: boolean; onDelete: () => void }) {
  const created = formatDay(group.created_at.slice(0, 10))
  const exchange = group.event_date ? formatDay(group.event_date) : null
  const drawn = group.status === 'drawn'

  return (
    <li className="flex items-center gap-3 rounded-field bg-field p-3 pr-2 shadow-soft sm:p-4 sm:pr-3">
      <Avatar name={group.name} className="max-sm:hidden" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-headline font-semibold">{group.name}</p>
        <p className="mt-0.5 truncate text-footnote text-label-tertiary">
          <span className="font-mono">{group.invite_code}</span> · criado em {created}
          {exchange && ` · troca em ${exchange}`}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-footnote">
          <span className="inline-flex items-center gap-1 rounded-full bg-fill px-2.5 py-1 text-label-secondary">
            <Users className="size-3.5" aria-hidden />
            {group.participants} {group.participants === 1 ? 'pessoa' : 'pessoas'}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${drawn ? 'bg-success-soft text-success' : 'bg-fill text-label-secondary'}`}
          >
            {drawn ? <Shuffle className="size-3.5" aria-hidden /> : <CalendarCheck className="size-3.5" aria-hidden />}
            {drawn ? `Sorteado · ${group.revealed}/${group.participants} viram` : 'Aguardando sorteio'}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onDelete}
        disabled={deleting}
        aria-label={`Excluir ${group.name}`}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-label-tertiary transition hover:bg-danger-soft hover:text-danger disabled:opacity-50"
      >
        {deleting ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Trash2 className="size-5" aria-hidden />}
      </button>
    </li>
  )
}
