import { useState, type FormEvent } from 'react'
import { Mail, ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { FormError } from '@/components/ui/states'
import { linkErrorFromUrl, rememberEmail, rememberedEmail, sendMagicLink } from '@/lib/admin'

export function Login() {
  const [email, setEmail] = useState(rememberedEmail)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(linkErrorFromUrl)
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
      rememberEmail(value)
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
                Se <span className="font-medium text-label">{sentTo}</span> tiver acesso ao painel, você vai receber um link de entrada. Pode abrir o link em qualquer aparelho.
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
