import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Gift,
  Hourglass,
  LoaderCircle,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldAlert,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { ErrorState, FormError, LoadingState } from '@/components/ui/states'
import { useFeedback } from '@/hooks/use-feedback'
import { useAutoRefresh } from '@/hooks/use-auto-refresh'
import { useResource } from '@/hooks/use-resource'
import {
  adminClient,
  deleteGroup,
  getAdminStats,
  GROUPS_PAGE,
  listAllGroups,
  listGroups,
  runCleanup,
  sendMagicLink,
  type AdminGroup,
  type AdminStats,
  type DayStats,
  type GroupFilter,
  type GroupSort,
  type Metric,
  type UpcomingGroup,
} from '@/lib/admin'
import { formatBudget, links } from '@/lib/format'

const number = new Intl.NumberFormat('pt-BR')
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })

function formatDay(iso: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1).toLocaleDateString('pt-BR', options)
}

const tones = {
  warm: { tile: 'from-[#ff5c5c] to-[#ff9f0a]', bar: 'from-[#ff9f0a] to-[#ff5c5c]', text: 'text-[#ff6b3d]' },
  blue: { tile: 'from-[#0a84ff] to-[#5e5ce6]', bar: 'from-[#5e5ce6] to-[#0a84ff]', text: 'text-[#2f7bff]' },
  pink: { tile: 'from-[#bf5af2] to-[#ff375f]', bar: 'from-[#ff375f] to-[#bf5af2]', text: 'text-[#e0479e]' },
  green: { tile: 'from-[#34c759] to-[#30b0c7]', bar: 'from-[#30b0c7] to-[#34c759]', text: 'text-[#28a86a]' },
} as const

type Tone = keyof typeof tones

const metrics: { key: Metric; label: string; title: string; icon: LucideIcon; tone: Tone }[] = [
  { key: 'groups_created', label: 'Grupos', title: 'Grupos criados', icon: CalendarCheck, tone: 'warm' },
  { key: 'participants_joined', label: 'Pessoas', title: 'Participantes', icon: Users, tone: 'blue' },
  { key: 'draws', label: 'Sorteios', title: 'Sorteios feitos', icon: Shuffle, tone: 'pink' },
  { key: 'reveals', label: 'Vistos', title: 'Resultados vistos', icon: Eye, tone: 'green' },
]

function todayBr() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
}

function daysUntil(iso: string) {
  const [y1, m1, d1] = todayBr().split('-').map(Number)
  const [y2, m2, d2] = iso.split('-').map(Number)
  return Math.round((Date.UTC(y2 ?? 0, (m2 ?? 1) - 1, d2 ?? 1) - Date.UTC(y1 ?? 0, (m1 ?? 1) - 1, d1 ?? 1)) / 86_400_000)
}

function relativeDays(iso: string) {
  const diff = daysUntil(iso)
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'amanhã'
  if (diff === -1) return 'ontem'
  return diff > 0 ? `em ${diff} dias` : `há ${-diff} dias`
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function IconTile({ icon: Icon, tone, size = 'md' }: { icon: LucideIcon; tone: Tone; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center bg-gradient-to-br text-white shadow-soft ${tones[tone].tile} ${
        size === 'sm' ? 'size-7 rounded-[8px]' : 'size-9 rounded-[10px]'
      }`}
    >
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} strokeWidth={2.25} />
    </span>
  )
}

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
                Se <span className="font-medium text-label">{sentTo}</span> tiver acesso ao painel, você vai receber um link de entrada. Abra o link neste mesmo navegador.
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
  const { toast } = useFeedback()
  const [days, setDays] = useState(30)
  const [refreshing, setRefreshing] = useState(false)
  const [version, setVersion] = useState(0)
  const stats = useResource(() => getAdminStats(days), String(days))

  useAutoRefresh(stats.reload, 60_000)

  const signOut = () => void adminClient.auth.signOut()

  async function refresh() {
    setRefreshing(true)
    await stats.reload()
    setVersion((value) => value + 1)
    setRefreshing(false)
    toast('Dados atualizados')
  }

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

  const action =
    'inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-subhead font-semibold text-accent transition hover:bg-accent/15 active:scale-[0.97] disabled:opacity-60'

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-subhead font-medium text-label-secondary">Painel geral</p>
            <h1 className="mt-1 font-display text-large-title font-bold">
              entr<span className="text-[#ff5c5c]">a</span>migos em números
            </h1>
            <p className="mt-1 truncate text-footnote text-label-tertiary">Conectado como {email}</p>
          </div>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sair"
            title="Sair"
            className="group -mr-1 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-label-secondary transition hover:text-label"
          >
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-fill-strong transition group-hover:brightness-95 dark:group-hover:brightness-125">
              <LogOut className="size-4" aria-hidden />
            </span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="Período"
            options={ranges.map((value) => ({ value: String(value), label: `${value} dias` }))}
            value={String(days)}
            onChange={(value) => setDays(Number(value))}
          />
          <button type="button" onClick={() => void refresh()} disabled={refreshing} className={`${action} sm:ml-auto`}>
            <RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
            Atualizar
          </button>
        </div>
      </section>

      {stats.status === 'loading' ? (
        <LoadingState />
      ) : (
        <Overview stats={stats.data} days={days} onCleanup={() => void stats.reload()} />
      )}

      <GroupsCard key={version} onChange={() => void stats.reload()} />
    </div>
  )
}

function delta(current: number, previous: number) {
  if (current === 0 && previous === 0) return null
  if (previous === 0) return { label: 'novo', up: true }
  const change = Math.round(((current - previous) / previous) * 100)
  return { label: `${change > 0 ? '+' : ''}${change}%`, up: change >= 0 }
}

function Sparkline({ values, tone }: { values: number[]; tone: Tone }) {
  const max = Math.max(...values, 1)
  const points = values.map((value, index) => `${(index / Math.max(values.length - 1, 1)) * 100},${28 - (value / max) * 26}`).join(' ')
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden className={`h-8 w-full ${tones[tone].text}`}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Overview({ stats, days, onCleanup }: { stats: AdminStats; days: number; onCleanup: () => void }) {
  const [metric, setMetric] = useState<Metric>('groups_created')
  const current = metrics.find((item) => item.key === metric) ?? metrics[0]!
  const sumInRange = (key: Metric) => stats.days.reduce((total, day) => total + day[key], 0)
  const { active } = stats
  const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0)

  return (
    <>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ key, title, icon, tone }) => {
          const inRange = sumInRange(key)
          const change = delta(inRange, stats.previous[key])
          return (
            <li key={key} className="flex flex-col rounded-card bg-bg-secondary p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <IconTile icon={icon} tone={tone} size="sm" />
                {change && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-footnote font-semibold tabular-nums ${
                      change.up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger'
                    }`}
                  >
                    {change.up ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
                    {change.label}
                  </span>
                )}
              </div>
              <p className="mt-3 text-footnote font-medium text-label-secondary">{title}</p>
              <p className="font-display text-title font-bold tabular-nums">{number.format(stats.totals[key])}</p>
              <Sparkline values={stats.days.map((day) => day[key])} tone={tone} />
              <p className="mt-1 text-footnote text-label-tertiary">
                <span className="font-semibold text-label-secondary tabular-nums">+{number.format(inRange)}</span> em {days} dias
              </p>
            </li>
          )
        })}
      </ul>

      <Card title={`${current.title} por dia`} description={`Últimos ${days} dias, no horário de Brasília.`}>
        <Segmented
          label="Métrica"
          options={metrics.map(({ key, label }) => ({ value: key, label }))}
          value={metric}
          onChange={(value) => setMetric(value as Metric)}
          stretch
        />
        <div className="mt-5">
          <BarChart data={stats.days} metric={metric} label={current.title} tone={current.tone} />
        </div>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card title="Engajamento" description="Grupos que existem hoje no sistema.">
          <ul className="rounded-field bg-field shadow-soft">
            <ProgressRow icon={Shuffle} tone="pink" label="Grupos já sorteados" value={active.drawn} total={active.groups} />
            <ProgressRow icon={Gift} tone="warm" label="Participantes com lista" value={active.wishlists} total={active.participants} />
            <ProgressRow icon={Eye} tone="green" label="Já viram quem tiraram" value={active.revealed} total={active.drawn_participants} />
            <ProgressRow icon={CalendarCheck} tone="blue" label="Grupos com data da troca" value={active.with_date} total={active.groups} />
          </ul>
          <p className="mt-3 px-1 text-footnote text-label-tertiary">
            {percent(active.revealed, active.drawn_participants)}% de quem participa de um grupo sorteado já descobriu quem tirou.
          </p>
        </Card>

        <UpcomingCard groups={stats.upcoming} />
      </div>

      <Card title="Agora no sistema" description="Cada grupo é apagado 90 dias depois da troca. Os totais acima continuam contando.">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Grupos ativos', value: number.format(active.groups) },
            { label: 'Aguardando sorteio', value: number.format(active.open) },
            { label: 'Já sorteados', value: number.format(active.drawn) },
            { label: 'Participantes', value: number.format(active.participants) },
            { label: 'Média por grupo', value: decimal.format(active.avg_group_size) },
            { label: 'Orçamento médio', value: active.avg_budget_cents ? (formatBudget(active.avg_budget_cents) ?? '—') : '—' },
            { label: 'Com data da troca', value: number.format(active.with_date) },
            { label: 'Apagam em 14 dias', value: number.format(active.expiring) },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col rounded-field bg-field px-4 py-3 shadow-soft">
              <dt className="text-footnote text-label-secondary">{label}</dt>
              <dd className="mt-auto pt-1 text-title-2 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {stats.totals.since && (
          <p className="mt-4 px-1 text-footnote text-label-tertiary">
            Contagem desde {formatDay(stats.totals.since, { day: 'numeric', month: 'long', year: 'numeric' })}.
          </p>
        )}
      </Card>

      <MaintenanceCard cleanup={stats.cleanup} expiring={active.expiring} onDone={onCleanup} />
    </>
  )
}

function ProgressRow({ icon, tone, label, value, total }: { icon: LucideIcon; tone: Tone; label: string; value: number; total: number }) {
  const ratio = total ? value / total : 0
  return (
    <li className="relative flex flex-col gap-2 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[3.75rem] not-first:before:h-px not-first:before:bg-separator/60">
      <div className="flex items-center gap-3">
        <IconTile icon={icon} tone={tone} size="sm" />
        <span className="min-w-0 flex-1 text-subhead font-medium">{label}</span>
        <span className="shrink-0 text-subhead text-label-secondary tabular-nums">
          <span className="font-semibold text-label">{number.format(value)}</span> de {number.format(total)}
        </span>
      </div>
      <div
        className="ml-10 h-1.5 overflow-hidden rounded-full bg-fill-strong"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div className={`h-full rounded-full bg-gradient-to-r ${tones[tone].bar}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </li>
  )
}

function UpcomingCard({ groups }: { groups: UpcomingGroup[] }) {
  return (
    <Card title="Próximas trocas" description="Os próximos grupos com data marcada.">
      {groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-field bg-field px-4 py-8 text-center shadow-soft">
          <CalendarClock className="size-6 text-label-tertiary" aria-hidden />
          <p className="text-subhead text-label-secondary">Nenhuma troca marcada por enquanto.</p>
        </div>
      ) : (
        <ul className="rounded-field bg-field shadow-soft">
          {groups.map((group) => {
            const [, month, day] = group.event_date.split('-').map(Number)
            const monthName = new Date(2000, (month ?? 1) - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
            return (
              <li
                key={group.id}
                className="relative flex items-center gap-3 px-4 py-3 not-first:before:absolute not-first:before:top-0 not-first:before:right-0 not-first:before:left-[4.25rem] not-first:before:h-px not-first:before:bg-separator/60"
              >
                <span aria-hidden className="flex w-10 shrink-0 flex-col items-center overflow-hidden rounded-[10px] bg-bg-secondary text-center shadow-soft">
                  <span className="w-full bg-[#ff5c5c] py-0.5 text-[0.625rem] leading-none font-bold tracking-wide text-white uppercase">{monthName}</span>
                  <span className="py-1 text-headline leading-none font-semibold tabular-nums">{day}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-subhead font-semibold">{group.name}</p>
                  <p className="text-footnote text-label-secondary">
                    {relativeDays(group.event_date)} · {group.participants} {group.participants === 1 ? 'pessoa' : 'pessoas'}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-footnote font-medium tabular-nums ${
                    group.status === 'drawn' ? 'bg-success-soft text-success' : 'bg-fill-strong text-label-secondary'
                  }`}
                >
                  {group.status === 'drawn' ? `${group.revealed}/${group.participants} viram` : 'Sem sorteio'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function MaintenanceCard({
  cleanup,
  expiring,
  onDone,
}: {
  cleanup: AdminStats['cleanup']
  expiring: number
  onDone: () => void
}) {
  const { toast, confirm } = useFeedback()
  const [running, setRunning] = useState(false)
  const ok = cleanup.last_status === 'succeeded'

  async function handleRun() {
    const confirmed = await confirm({
      title: 'Executar a limpeza agora?',
      message: 'Os grupos que já passaram do prazo são apagados para sempre, como acontece todo dia às 3h. Os totais do painel continuam contando.',
      confirmLabel: 'Executar limpeza',
      tone: 'danger',
    })
    if (!confirmed) return
    setRunning(true)
    try {
      const result = await runCleanup()
      toast(result.groups ? `${result.groups} ${result.groups === 1 ? 'grupo apagado' : 'grupos apagados'}` : 'Nenhum grupo para apagar')
      onDone()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Não foi possível executar a limpeza.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <Card title="Manutenção" description="A limpeza automática roda todo dia às 3h (Brasília).">
      <ul className="rounded-field bg-field shadow-soft">
        <li className="flex items-center gap-3 px-4 py-3">
          <IconTile icon={Sparkles} tone="blue" size="sm" />
          <span className="min-w-0 flex-1 text-subhead font-medium">Última limpeza</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-subhead text-label-secondary">
            {cleanup.last_run ? (
              <>
                <span className={`size-2 rounded-full ${ok ? 'bg-success' : 'bg-danger'}`} aria-hidden />
                {formatDateTime(cleanup.last_run)}
                <span className="sr-only">{ok ? 'concluída' : 'com falha'}</span>
              </>
            ) : (
              'Nunca'
            )}
          </span>
        </li>
        <li className="relative flex items-center gap-3 px-4 py-3 before:absolute before:top-0 before:right-0 before:left-[3.75rem] before:h-px before:bg-separator/60">
          <IconTile icon={Hourglass} tone="warm" size="sm" />
          <span className="min-w-0 flex-1 text-subhead font-medium">Grupos que apagam em 14 dias</span>
          <span className="shrink-0 text-subhead font-semibold tabular-nums">{number.format(expiring)}</span>
        </li>
      </ul>
      <Button variant="secondary" block onClick={() => void handleRun()} loading={running} icon={<Sparkles className="size-5" aria-hidden />} className="mt-4">
        Executar limpeza agora
      </Button>
    </Card>
  )
}

interface SegmentedProps {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
  stretch?: boolean
}

function Segmented({ label, options, value, onChange, stretch = false }: SegmentedProps) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`gap-1 rounded-full bg-fill-strong/70 p-1 ${
        stretch ? 'grid w-full auto-cols-fr grid-flow-col sm:flex sm:w-fit' : 'flex w-fit max-w-full overflow-x-auto'
      }`}
    >
      {options.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={`min-h-9 shrink-0 rounded-full font-medium whitespace-nowrap transition ${
              stretch ? 'px-1.5 text-footnote sm:px-3.5 sm:text-subhead' : 'px-3.5 text-subhead'
            } ${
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

function BarChart({ data, metric, label, tone }: { data: DayStats[]; metric: Metric; label: string; tone: Tone }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((day) => day[metric])))
  const ticks = [max, max / 2, 0]
  const labelEvery = Math.ceil(data.length / 4)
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
                  className={`w-full rounded-t-[4px] bg-gradient-to-t transition-[opacity,height] duration-500 ease-standard ${tones[tone].bar} ${
                    active !== null && active !== index ? 'opacity-40' : ''
                  }`}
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
  { value: 'open', label: 'Abertos' },
  { value: 'drawn', label: 'Sorteados' },
  { value: 'expiring', label: 'Expirando' },
]

const sorts: { value: GroupSort; label: string }[] = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'exchange', label: 'Troca mais próxima' },
  { value: 'size', label: 'Mais participantes' },
  { value: 'expiring', label: 'Apagam primeiro' },
]

function csvCell(value: string | number | null) {
  const text = value === null ? '' : String(value)
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function GroupsCard({ onChange }: { onChange: () => void }) {
  const { toast, confirm } = useFeedback()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<GroupFilter>('all')
  const [sort, setSort] = useState<GroupSort>('recent')
  const [result, setResult] = useState<{ key: string; groups: AdminGroup[]; total: number; error: boolean } | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const key = `${filter}:${sort}:${query}`
  const loading = result?.key !== key
  const groups = loading ? [] : result.groups
  const total = loading ? 0 : result.total

  useEffect(() => {
    let active = true
    listGroups(query, filter, sort, 0).then(
      (page) => active && setResult({ key, groups: page.groups, total: page.total, error: false }),
      () => active && setResult({ key, groups: [], total: 0, error: true }),
    )
    return () => {
      active = false
    }
  }, [key, query, filter, sort])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const page = await listGroups(query, filter, sort, groups.length)
      setResult((current) => current && { ...current, groups: [...current.groups, ...page.groups], total: page.total })
    } catch {
      toast('Não foi possível carregar mais grupos.')
    } finally {
      setLoadingMore(false)
    }
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const all = await listAllGroups(query, filter, sort)
      const header = ['Nome', 'Código', 'Situação', 'Criado em', 'Sorteado em', 'Troca', 'Orçamento (R$)', 'Participantes', 'Com lista', 'Já viram', 'Apagado em']
      const rows = all.map((group) => [
        group.name,
        group.invite_code,
        group.status === 'drawn' ? 'Sorteado' : 'Aguardando sorteio',
        group.created_at.slice(0, 10),
        group.drawn_at?.slice(0, 10) ?? null,
        group.event_date,
        group.budget_cents === null ? null : (group.budget_cents / 100).toFixed(2).replace('.', ','),
        group.participants,
        group.wishlists,
        group.revealed,
        group.expires_on,
      ])
      const csv = [header, ...rows].map((row) => row.map(csvCell).join(';')).join('\n')
      const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `entramigos-grupos-${todayBr()}.csv`
      anchor.click()
      URL.revokeObjectURL(url)
      toast(`${number.format(all.length)} ${all.length === 1 ? 'grupo exportado' : 'grupos exportados'}`)
    } catch {
      toast('Não foi possível exportar os grupos.')
    } finally {
      setExporting(false)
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

  async function copy(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast(message)
    } catch {
      window.prompt('Copie:', text)
    }
  }

  return (
    <Card
      title="Grupos"
      description="Nome, código e números de cada grupo. Nomes de participantes, listas e resultados não aparecem aqui."
      action={
        <button
          type="button"
          onClick={() => void exportCsv()}
          disabled={exporting || loading || total === 0}
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-subhead font-semibold text-accent transition hover:bg-accent/15 active:scale-[0.97] disabled:opacity-50"
        >
          {exporting ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Download className="size-4" aria-hidden />}
          <span className="max-sm:sr-only">Exportar</span>
        </button>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="relative">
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
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Situação" options={filters} value={filter} onChange={(value) => setFilter(value as GroupFilter)} stretch />
          <label className="relative sm:ml-auto">
            <span className="sr-only">Ordenar</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as GroupSort)}
              className="min-h-10 appearance-none rounded-full bg-fill-strong/70 py-2 pr-9 pl-3.5 text-subhead font-medium text-label focus:ring-4 focus:ring-accent-soft focus:outline-none"
            >
              {sorts.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-label-secondary" aria-hidden />
          </label>
        </div>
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
            <p className="mb-2 px-1 text-footnote text-label-tertiary">
              {number.format(total)} {total === 1 ? 'grupo' : 'grupos'}
            </p>
            <ul className="overflow-hidden rounded-field bg-field shadow-soft">
              {groups.map((group) => (
                <GroupRow
                  key={group.id}
                  group={group}
                  open={expanded === group.id}
                  deleting={deleting === group.id}
                  onToggle={() => setExpanded((current) => (current === group.id ? null : group.id))}
                  onCopyCode={() => void copy(group.invite_code, 'Código copiado')}
                  onCopyLink={() => void copy(links.invite(group.invite_code), 'Link do convite copiado')}
                  onDelete={() => void handleDelete(group)}
                />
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

interface GroupRowProps {
  group: AdminGroup
  open: boolean
  deleting: boolean
  onToggle: () => void
  onCopyCode: () => void
  onCopyLink: () => void
  onDelete: () => void
}

function GroupRow({ group, open, deleting, onToggle, onCopyCode, onCopyLink, onDelete }: GroupRowProps) {
  const drawn = group.status === 'drawn'
  const expiresSoon = daysUntil(group.expires_on) <= 14
  const detailId = `group-${group.id}`
  const pill = 'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-footnote font-semibold transition active:scale-[0.97]'

  const fullDate = (iso: string) =>
    formatDay(iso, iso.slice(0, 4) === todayBr().slice(0, 4) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })

  const details: { label: string; value: string; hint?: string }[] = [
    { label: 'Criado', value: fullDate(group.created_at.slice(0, 10)) },
    { label: 'Sorteado', value: group.drawn_at ? fullDate(group.drawn_at.slice(0, 10)) : '—' },
    { label: 'Troca', value: group.event_date ? fullDate(group.event_date) : 'Sem data', hint: group.event_date ? relativeDays(group.event_date) : undefined },
    { label: 'Orçamento', value: formatBudget(group.budget_cents) ?? 'Livre' },
    { label: 'Listas de desejos', value: `${group.wishlists} de ${group.participants}` },
    { label: 'Já viram', value: drawn ? `${group.revealed} de ${group.participants}` : '—' },
    { label: 'Apagado em', value: fullDate(group.expires_on), hint: relativeDays(group.expires_on) },
  ]

  return (
    <li className="border-separator/60 not-first:border-t">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={detailId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-fill/60"
      >
        <Avatar name={group.name} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-headline font-semibold">{group.name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-footnote text-label-secondary">
            <span className="font-mono tracking-wide">{group.invite_code}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden />
              {group.participants}
            </span>
            <span className={`inline-flex items-center gap-1 ${drawn ? 'text-success' : ''}`}>
              {drawn ? <Check className="size-3.5" aria-hidden /> : <CalendarCheck className="size-3.5" aria-hidden />}
              {drawn ? `Sorteado · ${group.revealed}/${group.participants} viram` : 'Aguardando sorteio'}
            </span>
            {expiresSoon && (
              <span className="inline-flex items-center gap-1 text-danger">
                <Hourglass className="size-3.5" aria-hidden />
                apaga {relativeDays(group.expires_on)}
              </span>
            )}
          </span>
        </span>
        <ChevronDown className={`size-5 shrink-0 text-label-tertiary transition-transform duration-300 ease-standard ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <div id={detailId} className="animate-toast-in px-4 pb-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 rounded-field bg-bg-secondary p-4 sm:grid-cols-2">
            {details.map(({ label, value, hint }) => (
              <div key={label} className="flex items-baseline justify-between gap-3 sm:block">
                <dt className="shrink-0 text-footnote text-label-secondary">{label}</dt>
                <dd className="text-right text-subhead font-medium sm:mt-0.5 sm:text-left">
                  {value}
                  {hint && <span className="font-normal text-label-secondary"> · {hint}</span>}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onCopyCode} className={`${pill} bg-accent-soft text-accent hover:bg-accent/15`}>
              <Copy className="size-4" aria-hidden />
              Copiar código
            </button>
            <button type="button" onClick={onCopyLink} className={`${pill} bg-accent-soft text-accent hover:bg-accent/15`}>
              <Copy className="size-4" aria-hidden />
              Copiar convite
            </button>
            {!drawn && (
              <a href={links.invite(group.invite_code)} target="_blank" rel="noreferrer" className={`${pill} bg-accent-soft text-accent hover:bg-accent/15`}>
                <ExternalLink className="size-4" aria-hidden />
                Abrir convite
              </a>
            )}
            <button type="button" onClick={onDelete} disabled={deleting} className={`${pill} bg-danger-soft text-danger hover:brightness-95 disabled:opacity-50 sm:ml-auto`}>
              {deleting ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Trash2 className="size-4" aria-hidden />}
              Excluir
            </button>
          </div>
        </div>
      )}
    </li>
  )
}
