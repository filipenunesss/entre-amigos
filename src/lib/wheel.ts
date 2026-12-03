import type { AppGame } from '@/lib/colors'
import { defineCopy } from '@/i18n/locale'

const sliceColors = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff2d92']

export const spinDuration = 5200

export function sliceColor(index: number, count: number) {
  const color = sliceColors[index % sliceColors.length] ?? '#0a84ff'
  if (index === count - 1 && count > 1 && index % sliceColors.length === 0) return sliceColors[2] ?? color
  return color
}

export type Rarity = 'normal' | 'hard' | 'legendary'

export const rarityWeight: Record<Rarity, number> = { normal: 6, hard: 2, legendary: 1 }
export const rarityMark: Record<Rarity, string> = { normal: '', hard: '🔥', legendary: '💎' }
export const nextRarity: Record<Rarity, Rarity> = { normal: 'hard', hard: 'legendary', legendary: 'normal' }

export interface SliceSpan {
  start: number
  end: number
}

export function sliceSpans(rarities: Rarity[]): SliceSpan[] {
  const total = rarities.reduce((sum, r) => sum + rarityWeight[r], 0) || 1
  let cursor = 0
  return rarities.map((r) => {
    const start = cursor
    cursor += rarityWeight[r] / total
    return { start, end: cursor }
  })
}

export function chance(rarities: Rarity[], index: number) {
  const total = rarities.reduce((sum, r) => sum + rarityWeight[r], 0)
  const rarity = rarities[index]
  return total && rarity ? Math.round((rarityWeight[rarity] / total) * 100) : 0
}

export function spinTurn(spin: { turn: number | null; option_index: number; option_count: number; landing: number }, spans: SliceSpan[]) {
  if (spin.turn !== null) return spin.turn
  const span = spans[spin.option_index]
  if (span && spans.length === spin.option_count) return span.start + (span.end - span.start) * spin.landing
  return (spin.option_index + spin.landing) / spin.option_count
}

export function restingRotation(turn: number) {
  return (((-turn * 360) % 360) + 360) % 360
}

export function spinRotation(from: number, turn: number) {
  const target = restingRotation(turn)
  const current = ((from % 360) + 360) % 360
  return from + 6 * 360 + ((target - current + 360) % 360)
}

export const maxOptions = 12

export const wheelCopy = defineCopy({
  pt: {
    games: { secret: 'Amigo secreto', colors: 'Amigo das cores' } as Record<AppGame, string>,
    title: 'Roleta',
    description: 'Coloque as opções e gire quando a turma estiver pronta. Quem estiver com a página aberta vê ao vivo.',
    appGames: 'Jogos do entramigos',
    appGamesHint: 'Se a roleta cair em um deles, o grupo segue no jogo com as mesmas pessoas.',
    optionsLabel: (n: number) => `${n} de ${maxOptions} opções`,
    newOption: 'Nova opção',
    newOptionPlaceholder: 'Exemplo: Bingo',
    add: 'Adicionar',
    remove: (label: string) => `Remover ${label}`,
    duplicate: 'Essa opção já está na roleta',
    full: `A roleta já tem ${maxOptions} opções. Remova uma para adicionar outra.`,
    needTwo: 'Coloque pelo menos 2 opções para girar.',
    spin: 'Girar a roleta',
    spinAgain: 'Girar de novo',
    spinning: 'Girando…',
    resultLabel: 'A roleta escolheu',
    continue: (game: string) => `Começar o ${game.toLowerCase()}`,
    continueTitle: (game: string) => `Começar o ${game.toLowerCase()}?`,
    continueMessage: 'O grupo vira esse jogo com as mesmas pessoas e os mesmos links. A roleta sai do painel.',
    continueConfirm: 'Começar',
    continued: (game: string) => `Agora o grupo é ${game.toLowerCase()}`,
    saved: 'Roleta atualizada',
    wheelTitle: 'Roleta com as opções do grupo',
    rarities: { normal: 'Normal', hard: 'Difícil', legendary: 'Lendária' } as Record<Rarity, string>,
    rarityLabel: (label: string, rarity: string, chance: number) => `${label}: ${rarity}, ${chance}% de chance. Toque para trocar o nível`,
    rarityHint: 'Toque no nível de uma opção para deixá-la mais difícil de cair. A fatia fica do tamanho da chance.',
    legendaryHit: 'Caiu a lendária!',
    hardHit: 'Caiu a difícil!',
  },
  en: {
    games: { secret: 'Secret santa', colors: 'Color exchange' } as Record<AppGame, string>,
    title: 'Wheel',
    description: 'Add the options and spin when everyone is ready. Whoever has the page open watches live.',
    appGames: 'entramigos games',
    appGamesHint: 'If the wheel lands on one of them, the group carries on in that game with the same people.',
    optionsLabel: (n: number) => `${n} of ${maxOptions} options`,
    newOption: 'New option',
    newOptionPlaceholder: 'Example: Bingo',
    add: 'Add',
    remove: (label: string) => `Remove ${label}`,
    duplicate: 'That option is already on the wheel',
    full: `The wheel already has ${maxOptions} options. Remove one to add another.`,
    needTwo: 'Add at least 2 options to spin.',
    spin: 'Spin the wheel',
    spinAgain: 'Spin again',
    spinning: 'Spinning…',
    resultLabel: 'The wheel picked',
    continue: (game: string) => `Start the ${game.toLowerCase()}`,
    continueTitle: (game: string) => `Start the ${game.toLowerCase()}?`,
    continueMessage: 'The group becomes this game with the same people and links. The wheel leaves the panel.',
    continueConfirm: 'Start',
    continued: (game: string) => `The group is now a ${game.toLowerCase()}`,
    saved: 'Wheel updated',
    wheelTitle: "Wheel with the group's options",
    rarities: { normal: 'Normal', hard: 'Hard', legendary: 'Legendary' } as Record<Rarity, string>,
    rarityLabel: (label: string, rarity: string, chance: number) => `${label}: ${rarity}, ${chance}% chance. Tap to change the level`,
    rarityHint: 'Tap an option’s level to make it harder to land. The slice matches the chance.',
    legendaryHit: 'The legendary one landed!',
    hardHit: 'The hard one landed!',
  },
})

export function optionLabel(option: { label: string | null; game: AppGame | null }, games: Record<AppGame, string>) {
  return option.game ? games[option.game] : (option.label ?? '')
}

export const foods = {
  pt: ['🍕 Pizza', '🍔 Hambúrguer', '🍣 Japonês', '🥩 Churrasco', '🥟 Pastel', '🍝 Macarrão'],
  en: ['🍕 Pizza', '🍔 Burgers', '🍣 Sushi', '🥩 BBQ', '🥟 Dumplings', '🍝 Pasta'],
}

export function weightedPick(rarities: Rarity[]) {
  const spans = sliceSpans(rarities)
  const roll = Math.random()
  const index = Math.max(0, spans.findIndex((span) => roll < span.end))
  const span = spans[index] ?? { start: 0, end: 1 }
  return { index, turn: span.start + (span.end - span.start) * (0.15 + Math.random() * 0.7) }
}
