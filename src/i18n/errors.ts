import type { Locale } from './locale'

const en: Record<string, string> = {
  'Sem conexão. Verifique sua internet e tente de novo.': 'No connection. Check your internet and try again.',
  'Este link é inválido.': 'This link is invalid.',
  'Escolha uma nota ou escreva uma mensagem': 'Pick a rating or write a message',
  'A mensagem pode ter no máximo 1000 caracteres': 'The message can have up to 1000 characters',
  'Feedback inválido': 'Invalid feedback',
  'Algo deu errado. Tente de novo.': 'Something went wrong. Please try again.',
  'Algo deu errado': 'Something went wrong',
  'Link de organizador inválido': 'Invalid organizer link',
  'Link de participante inválido': 'Invalid participant link',
  'Convite não encontrado': 'Invite not found',
  'O sorteio já foi feito. Desfaça o sorteio para alterar o grupo': 'The draw has already happened. Undo the draw to change the group',
  'O grupo atingiu o limite de 100 participantes': 'This group has reached the limit of 100 participants',
  'Já existe alguém com esse nome no grupo': 'There is already someone with this name in the group',
  'Participante não encontrado': 'Participant not found',
  'Escolha duas pessoas diferentes': 'Choose two different people',
  'São necessárias pelo menos 3 pessoas para o sorteio': 'At least 3 people are needed for the draw',
  'Não foi possível sortear com as restrições atuais. Remova alguma restrição e tente de novo':
    'The draw is not possible with the current restrictions. Remove a restriction and try again',
  'O sorteio ainda não foi feito': 'The draw has not happened yet',
  'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo': 'Too many attempts. Wait a few minutes and try again',
  'Alguém já viu quem tirou. Para manter o sorteio justo, ele não pode mais ser desfeito':
    'Someone has already seen who they drew. To keep it fair, the draw can no longer be undone',
  'Este link já foi usado. Se não foi você, peça para quem organiza gerar um novo':
    'This link has already been used. If it was not you, ask the organizer to create a new one',
  'Este link não é de quem organiza o grupo': 'This link does not belong to the group organizer',
  'Todos precisam ver quem tiraram antes de sortear de novo': 'Everyone needs to see who they drew before drawing again',
  'O PIN precisa ter de 4 a 6 números': 'The PIN must have 4 to 6 digits',
  'Informe o nome': 'Enter the name',
  'Nome inválido': 'Invalid name',
  'Use no máximo 60 caracteres': 'Use at most 60 characters',
  'Use no máximo 80 caracteres': 'Use at most 80 characters',
  'Use no máximo 1000 caracteres': 'Use at most 1000 characters',
  'Dê um nome ao grupo': 'Give the group a name',
  'Valor inválido': 'Invalid amount',
  'O grupo atingiu o limite de 30 participantes': 'This group has reached the limit of 30 participants',
  'O amigo das cores aceita até 30 participantes': 'The color exchange allows up to 30 participants',
  'Faltam cores para sortear. A paleta precisa de uma cor para cada pessoa':
    'Not enough colors to draw. The palette needs one color per person',
  'A paleta pode ter no máximo 30 cores': 'The palette can have at most 30 colors',
  'A paleta tem cores repetidas': 'The palette has repeated colors',
  'Paleta inválida': 'Invalid palette',
  'Este grupo não é de amigo das cores': 'This group is not a color exchange',
  'Este grupo não é de roleta': 'This group is not a game wheel',
  'A roleta precisa de pelo menos 2 opções': 'The wheel needs at least 2 options',
  'A roleta pode ter no máximo 12 opções': 'The wheel can have at most 12 options',
  'A roleta tem opções repetidas': 'The wheel has repeated options',
  'Opções inválidas': 'Invalid options',
  'A roleta não caiu em um jogo do entramigos': 'The wheel did not land on an entramigos game',
  'A roleta não tem sorteio de pessoas. Gire a roleta para escolher o jogo': 'The wheel has no person draw. Spin the wheel to pick the game',
}

export function translateError(message: string, locale: Locale) {
  return locale === 'en' ? (en[message] ?? message) : message
}
