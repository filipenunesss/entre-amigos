import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUp, Check, LoaderCircle, X } from 'lucide-react'
import { useFeedback } from '@/hooks/use-feedback'
import { ratingEmojis } from '@/lib/feedback'
import { api, type FeedbackMoment } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useErrorText } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    ask: 'Curtiu jogar?',
    ratings: ['Não curti', 'Foi ok', 'Amei'],
    questions: ['O que deu errado?', 'O que faria ser incrível?', 'O que você mais gostou?'],
    close: 'Agora não',
    message: 'Sua mensagem',
    hint: 'Opcional. Não escreva dados pessoais.',
    send: 'Enviar',
    thanks: 'Recebido, obrigado!',
  },
  en: {
    ask: 'Enjoyed playing?',
    ratings: ['Didn’t like it', 'It was ok', 'Loved it'],
    questions: ['What went wrong?', 'What would make it great?', 'What did you like most?'],
    close: 'Not now',
    message: 'Your message',
    hint: 'Optional. Don’t include personal details.',
    send: 'Send',
    thanks: 'Got it, thank you!',
  },
})

const storageKey = (token: string) => `entramigos:feedback:${token}`

function readDone(token: string) {
  try {
    return localStorage.getItem(storageKey(token)) !== null
  } catch {
    return false
  }
}

function markDone(token: string, value: string) {
  try {
    localStorage.setItem(storageKey(token), value)
  } catch {
    return
  }
}

type Stage = 'ask' | 'write' | 'thanks' | 'hidden'

const ease = [0.23, 1, 0.32, 1] as const
const askDuration = 15_000
const thanksDuration = 2_200
const closeButton =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-bg/55 transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:text-bg'

export function FeedbackPrompt({ token, moment }: { token: string; moment: FeedbackMoment }) {
  const t = useCopy(copy)
  const errorText = useErrorText()
  const { toast } = useFeedback()
  const reduce = useReducedMotion()
  const [stage, setStage] = useState<Stage>(() => (readDone(token) ? 'hidden' : 'ask'))
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (stage !== 'ask' && stage !== 'thanks') return
    const timer = window.setTimeout(
      () => {
        if (stage === 'ask') markDone(token, 'dismissed')
        setStage('hidden')
      },
      stage === 'ask' ? askDuration : thanksDuration,
    )
    return () => window.clearTimeout(timer)
  }, [stage, token])

  function rate(value: number) {
    setRating(value)
    setStage('write')
    markDone(token, 'rated')
    api.submitFeedback({ moment, token, rating: value }).catch(() => undefined)
  }

  function close() {
    if (stage === 'ask') markDone(token, 'dismissed')
    setStage('hidden')
  }

  async function send() {
    if (!message.trim() || sending) return
    setSending(true)
    try {
      await api.submitFeedback({ moment, token, rating: rating ?? undefined, message })
      setStage('thanks')
    } catch (err) {
      toast(errorText(err instanceof Error ? err.message : 'Algo deu errado'))
    } finally {
      setSending(false)
    }
  }

  const swap = {
    initial: reduce ? { opacity: 0 } : { opacity: 0, filter: 'blur(4px)' },
    animate: { opacity: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, transition: { duration: 0.12, ease } },
    transition: { duration: 0.2, ease },
  }

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <AnimatePresence>
        {stage !== 'hidden' && (
          <motion.div
            key="feedback"
            role="dialog"
            aria-label={t.ask}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0, transition: { duration: 0.15 } } : { opacity: 0, y: 12, scale: 0.97, transition: { duration: 0.18, ease } }}
            transition={{ duration: 0.3, delay: 0.8, ease }}
            className="pointer-events-auto w-full max-w-md overflow-hidden rounded-[26px] bg-label text-bg shadow-raised"
          >
            <AnimatePresence mode="wait" initial={false}>
              {stage === 'ask' && (
                <motion.section key="ask" {...swap} className="flex items-center gap-2 py-2 pr-2 pl-5">
                  <h2 className="min-w-0 flex-1 text-subhead font-semibold">{t.ask}</h2>
                  <div className="flex gap-0.5">
                    {ratingEmojis.map((emoji, index) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => rate(index + 1)}
                        aria-label={t.ratings[index]}
                        className="inline-flex size-10 items-center justify-center rounded-full text-[1.375rem] transition-[transform,background-color] duration-150 ease-out active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-bg/10"
                      >
                        <span aria-hidden>{emoji}</span>
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={close} aria-label={t.close} className={closeButton}>
                    <X className="size-4" strokeWidth={2.25} aria-hidden />
                  </button>
                </motion.section>
              )}
              {stage === 'write' && rating && (
                <motion.section key="write" {...swap} className="flex flex-col gap-2 p-3">
                  <div className="flex items-center gap-2 pl-2">
                    <span aria-hidden className="text-[1.125rem] leading-6">
                      {ratingEmojis[rating - 1]}
                    </span>
                    <h2 className="min-w-0 flex-1 text-subhead font-semibold">{t.questions[rating - 1]}</h2>
                    <button type="button" onClick={close} aria-label={t.close} className={`${closeButton} -my-1`}>
                      <X className="size-4" strokeWidth={2.25} aria-hidden />
                    </button>
                  </div>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault()
                      void send()
                    }}
                    className="flex items-end gap-2 rounded-[18px] bg-bg/12 py-1.5 pr-1.5 pl-3.5 focus-within:ring-2 focus-within:ring-accent"
                  >
                    <textarea
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      aria-label={t.message}
                      aria-describedby={`feedback-hint-${moment}`}
                      maxLength={1000}
                      rows={1}
                      className="field-sizing-content max-h-32 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-body text-bg outline-none"
                    />
                    <button
                      type="submit"
                      aria-label={t.send}
                      disabled={!message.trim() || sending}
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-[transform,opacity] duration-150 ease-out active:scale-[0.97] disabled:opacity-40"
                    >
                      {sending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-4" strokeWidth={2.5} aria-hidden />}
                    </button>
                  </form>
                  <p id={`feedback-hint-${moment}`} className="px-2 text-footnote text-bg/60">
                    {t.hint}
                  </p>
                </motion.section>
              )}
              {stage === 'thanks' && (
                <motion.p key="thanks" {...swap} aria-live="polite" className="flex h-14 items-center gap-2.5 px-5 text-subhead font-medium">
                  <span className="inline-flex size-[1.375rem] shrink-0 items-center justify-center rounded-full bg-success text-white">
                    <Check className="size-3" strokeWidth={3} aria-hidden />
                  </span>
                  {t.thanks}
                </motion.p>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  )
}
