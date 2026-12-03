import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/field'
import { FormError } from '@/components/ui/states'
import { ratingEmojis } from '@/lib/feedback'
import { api } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useErrorText } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    title: 'Enviar sugestão',
    subtitle: 'Conte o que achou do entramigos, o que faltou ou uma ideia de jogo. Lemos tudo.',
    rate: 'Como está sendo sua experiência?',
    ratings: ['Não curti', 'Foi ok', 'Amei'],
    message: 'Sua mensagem',
    hint: 'Não escreva dados pessoais.',
    send: 'Enviar',
    empty: 'Escolha uma carinha ou escreva uma mensagem.',
    thanksTitle: 'Recebemos, obrigado!',
    thanksText: 'Sua opinião ajuda a deixar o entramigos melhor para todo mundo.',
    back: 'Voltar ao início',
  },
  en: {
    title: 'Send feedback',
    subtitle: 'Tell us what you think of entramigos, what is missing or a game idea. We read everything.',
    rate: 'How is your experience so far?',
    ratings: ['Didn’t like it', 'It was ok', 'Loved it'],
    message: 'Your message',
    hint: 'Don’t include personal details.',
    send: 'Send',
    empty: 'Pick a face or write a message.',
    thanksTitle: 'Got it, thank you!',
    thanksText: 'Your feedback helps make entramigos better for everyone.',
    back: 'Back to home',
  },
})

export function FeedbackPage() {
  const t = useCopy(copy)
  const errorText = useErrorText()
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!rating && !message.trim()) {
      setError(t.empty)
      return
    }
    setSending(true)
    setError(null)
    try {
      await api.submitFeedback({ moment: 'footer', rating: rating ?? undefined, message: message.trim() || undefined })
      setSent(true)
    } catch (err) {
      setError(errorText(err instanceof Error ? err.message : 'Algo deu errado'))
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 pt-10 text-center">
        <span aria-hidden className="text-[3rem] leading-none">
          {rating ? ratingEmojis[rating - 1] : '💌'}
        </span>
        <h1 className="font-display text-title font-bold">{t.thanksTitle}</h1>
        <p className="text-body text-label-secondary">{t.thanksText}</p>
        <Link to="/" className="mt-4 text-headline font-semibold text-accent">
          {t.back}
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 pt-2">
      <section className="text-center">
        <h1 className="font-display text-title font-bold">{t.title}</h1>
        <p className="mt-1 text-body text-label-secondary">{t.subtitle}</p>
      </section>
      <Card>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
          <fieldset className="flex flex-col items-center gap-3">
            <legend className="mb-3 w-full text-center text-subhead font-medium">{t.rate}</legend>
            <div className="flex gap-3">
              {ratingEmojis.map((emoji, index) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setRating(rating === index + 1 ? null : index + 1)}
                  aria-label={t.ratings[index]}
                  aria-pressed={rating === index + 1}
                  className="inline-flex size-14 items-center justify-center rounded-full bg-field text-[1.75rem] shadow-soft transition-[transform,background-color,box-shadow] duration-150 ease-out active:scale-[0.97] aria-pressed:bg-accent-soft aria-pressed:ring-2 aria-pressed:ring-accent"
                >
                  <span aria-hidden>{emoji}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <Textarea label={t.message} hint={t.hint} value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} rows={4} />
          <FormError message={error} />
          <Button type="submit" loading={sending} block>
            {t.send}
          </Button>
        </form>
      </Card>
    </div>
  )
}
