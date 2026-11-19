import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CalendarCheck, Eye, LogOut, Mail, ShieldAlert, Shuffle, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { ErrorState, FormError, LoadingState } from '@/components/ui/states'
import { useResource } from '@/hooks/use-resource'
import { adminClient, getAdminStats, sendMagicLink, type AdminStats, type DayStats, type Metric } from '@/lib/admin'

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
