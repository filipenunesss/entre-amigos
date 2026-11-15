import { Calendar, Users, Wallet } from 'lucide-react'
import { formatBudget, formatCountdown, formatEventDate } from '@/lib/format'

interface GroupSummaryProps {
  eventDate: string | null
  budgetCents: number | null
  participantCount: number
}

export function GroupSummary({ eventDate, budgetCents, participantCount }: GroupSummaryProps) {
  const date = formatEventDate(eventDate)
  const countdown = formatCountdown(eventDate)
  const budget = formatBudget(budgetCents)
  const chip = 'inline-flex items-center gap-1.5 rounded-full bg-fill px-3 py-1.5'

  return (
    <ul className="flex flex-wrap gap-2 text-subhead text-label-secondary">
      <li className={chip}>
        <Users className="size-4" aria-hidden />
        {participantCount} {participantCount === 1 ? 'pessoa' : 'pessoas'}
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
          Até {budget}
        </li>
      )}
    </ul>
  )
}
