import { describe, expect, it } from 'vitest'
import { buildCalendar, type CalendarGroup } from './calendar.js'

const group: CalendarGroup = {
  name: 'Família, Natal; 2026',
  event_date: '2026-12-31',
  budget_cents: 15000,
  notes: 'Na casa da vó\nLevar sobremesa',
  invite_code: 'K7M2QX9A',
}

const now = new Date('2026-11-21T12:00:00Z')

function unfold(ics: string) {
  return ics.replace(/\r\n /g, '')
}

describe('buildCalendar', () => {
  it('cria um evento de dia inteiro na data da troca', () => {
    const ics = unfold(buildCalendar(group, 'pt', now))
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n')
    expect(ics).toContain('DTEND;VALUE=DATE:20270101\r\n')
    expect(ics).toContain('DTSTAMP:20261121T120000Z\r\n')
    expect(ics).toContain('UID:k7m2qx9a@entramigos.com.br\r\n')
    expect(ics).toContain('TRIGGER:-PT15H\r\n')
  })

  it('escapa texto e inclui valor e observações', () => {
    const ics = unfold(buildCalendar(group, 'pt', now))
    expect(ics).toContain('SUMMARY:Amigo secreto: Família\\, Natal\\; 2026 🎁\r\n')
    expect(ics).toContain('Presente de até R$\u00a0150\\n\\nNa casa da vó\\nLevar sobremesa\\n\\n')
  })

  it('não inclui o nome de quem a pessoa tirou nem o link pessoal', () => {
    const ics = buildCalendar(group, 'pt', now)
    expect(ics).not.toContain('/participant/')
  })

  it('quebra linhas longas em até 75 bytes', () => {
    const ics = buildCalendar({ ...group, notes: 'á'.repeat(200) }, 'en', now)
    const encoder = new TextEncoder()
    for (const line of ics.split('\r\n')) expect(encoder.encode(line).length).toBeLessThanOrEqual(75)
    expect(unfold(ics)).toContain('á'.repeat(200))
    expect(ics).toContain('Secret santa')
  })

  it('termina com CRLF', () => {
    expect(buildCalendar(group, 'pt', now).endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
})
