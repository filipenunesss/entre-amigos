import { paths } from '@/lib/routes'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBudget(cents: number | null) {
  if (cents === null) return null
  return currency.format(cents / 100)
}

function parseIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)
}

export function formatEventDate(isoDate: string | null) {
  if (!isoDate) return null
  return parseIsoDate(isoDate).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function daysUntil(isoDate: string | null) {
  if (!isoDate) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((parseIsoDate(isoDate).getTime() - today.getTime()) / 86_400_000)
}

export function formatCountdown(isoDate: string | null) {
  const days = daysUntil(isoDate)
  if (days === null) return null
  if (days < 0) return 'já passou'
  if (days === 0) return 'é hoje'
  if (days === 1) return 'amanhã'
  return `em ${days} dias`
}

export function todayIso() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function parseBudget(value: string): number | null {
  const clean = value.replace(/[^\d,.]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')
  if (!clean) return null
  const amount = Number(clean)
  return Number.isFinite(amount) ? Math.round(amount * 100) : null
}

const moneyInput = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMoneyInput(raw: string) {
  const cents = Number(raw.replace(/\D/g, '').replace(/^0+/, '').slice(0, 8))
  return cents ? moneyInput.format(cents / 100) : ''
}

export function budgetToInput(cents: number | null) {
  if (cents === null) return ''
  return moneyInput.format(cents / 100)
}

export function normalizeInviteCode(raw: string) {
  const fromLink = raw.match(/(?:invite|convite)\/([A-Za-z0-9]+)/)?.[1] ?? raw
  return fromLink.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

const appUrl = window.location.origin

export const links = {
  invite: (code: string) => `${appUrl}${paths.invite(code)}`,
  participant: (token: string) => `${appUrl}${paths.participant(token)}`,
  organizer: (token: string) => `${appUrl}${paths.organizer(token)}`,
}

export function whatsappUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}

interface GroupInfo {
  name: string
  event_date: string | null
  budget_cents: number | null
}

function groupDetails(group: GroupInfo) {
  const details = [formatEventDate(group.event_date), formatBudget(group.budget_cents) && `até ${formatBudget(group.budget_cents)}`]
  return details.filter(Boolean).join(' · ')
}

export const messages = {
  invite: (group: GroupInfo, code: string) => {
    const details = groupDetails(group)
    return `Você foi convidado para o amigo secreto "${group.name}"${details ? ` (${details})` : ''}. Entre pelo link e escreva sua lista de desejos: ${links.invite(code)}`
  },
  personalLink: (groupName: string, personName: string, token: string) =>
    `${personName}, este é o seu link pessoal do amigo secreto "${groupName}". Guarde-o: é por ele que você vai ver quem tirou. ${links.participant(token)}`,
  reminder: (groupName: string, personName: string, token: string) =>
    `${personName}, o sorteio do amigo secreto "${groupName}" já foi feito! Abra seu link para ver quem você tirou: ${links.participant(token)}`,
}
