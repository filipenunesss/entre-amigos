import { Calendar, MessageSquareText, Users, Wallet } from 'lucide-react'
import { formatBudget, formatCountdown, formatEventDate } from '@/lib/format'
import { defineCopy } from '@/i18n/locale'
import { useCopy, useLocale } from '@/i18n/use-locale'

const copy = defineCopy({
  pt: { people: (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`, upTo: (value: string) => `Até ${value}`, perGift: (value: string) => `Até ${value} por presente` },
  en: { people: (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`, upTo: (value: string) => `Up to ${value}`, perGift: (value: string) => `Up to ${value} per gift` },
})

interface GroupSummaryProps {
  eventDate: string | null
  budgetCents: number | null
  participantCount: number
  notes?: string | null
  perGift?: boolean
}

export function GroupSummary({ eventDate, budgetCents, participantCount, notes, perGift = false }: GroupSummaryProps) {
  const { locale } = useLocale()
  const t = useCopy(copy)
  const date = formatEventDate(eventDate, locale)
  const countdown = formatCountdown(eventDate, locale)
  const budget = formatBudget(budgetCents)
  const chip = 'inline-flex items-center gap-1.5 rounded-full bg-fill px-3 py-1.5'

  return (
    <ul className="flex flex-wrap gap-2 text-subhead text-label-secondary">
      <li className={chip}>
        <Users className="size-4" aria-hidden />
        {t.people(participantCount)}
      </li>
      {date && (
        <li className={chip}>
          <Calendar className="size-4" aria-hidden />
          <span className="first-letter:uppercase">{date}</span>
          {countdown && <span className="font-medium text-label">· {countdown}</span>}
        </li>
      )}
      {budget && (
        <li className={chip}>
          <Wallet className="size-4" aria-hidden />
          {perGift ? t.perGift(budget) : t.upTo(budget)}
        </li>
      )}
      {notes && (
        <li className="inline-flex max-w-full items-start gap-1.5 rounded-[18px] bg-fill px-3 py-1.5">
          <MessageSquareText className="mt-[0.1875rem] size-4 shrink-0" aria-hidden />
          <span className="min-w-0 break-words whitespace-pre-line">{notes}</span>
        </li>
      )}
    </ul>
  )
}
