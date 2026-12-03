import { Link } from 'react-router'
import { ChevronRight, KeyRound } from 'lucide-react'
import { paths } from '@/lib/routes'
import type { AdminView } from '@/services/api'
import { defineCopy } from '@/i18n/locale'
import { useCopy } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: {
    title: 'Crie um PIN para recuperar este painel',
    text: 'Se perder o link, o PIN traz você de volta sem precisar de cadastro.',
  },
  en: {
    title: 'Set a PIN to recover this panel',
    text: 'If you lose the link, the PIN brings you back, no sign-up needed.',
  },
})

export function PinReminder({ view }: { view: AdminView }) {
  const t = useCopy(copy)
  const organizer = view.participants.find((participant) => participant.is_organizer)
  if (!organizer?.access_token || organizer.has_pin) return null

  return (
    <Link
      to={paths.participant(organizer.access_token)}
      state={{ focusPin: true }}
      className="flex items-center gap-4 rounded-card bg-accent-soft p-4 transition active:scale-[0.98] sm:p-5"
    >
      <span aria-hidden className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-white">
        <KeyRound className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-headline font-semibold">{t.title}</span>
        <span className="block text-subhead text-label-secondary">{t.text}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-accent" aria-hidden />
    </Link>
  )
}
