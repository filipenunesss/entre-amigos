import { describe, expect, it } from 'vitest'
import { escapeHtml, inviteMeta, parseInviteCode, renderInvitePage, type InviteCard } from './invite.js'

const card: InviteCard = {
  name: 'Amigo secreto da firma',
  event_date: '2026-12-20',
  budget_cents: 10000,
  status: 'open',
  organizer_name: 'Ana',
  participant_count: 8,
}

const template = `<html><head>
    <meta name="description" content="Genérica" />
    <link rel="canonical" href="https://www.entramigos.com.br/" />
    <meta property="og:title" content="Entramigos" />
    <meta property="og:description" content="Genérica" />
    <meta property="og:url" content="https://www.entramigos.com.br/" />
    <title>Entramigos</title>
  </head><body><div id="root"></div></body></html>`

describe('parseInviteCode', () => {
  it('aceita códigos de 8 caracteres', () => {
    expect(parseInviteCode(' k7m2qx9a ')).toBe('K7M2QX9A')
  })

  it('rejeita códigos inválidos', () => {
    expect(parseInviteCode('ABC')).toBeNull()
    expect(parseInviteCode('<script>')).toBeNull()
    expect(parseInviteCode(null)).toBeNull()
  })
})

describe('inviteMeta', () => {
  it('fala do amigo das cores e do valor por presente', () => {
    expect(inviteMeta({ ...card, game: 'colors', budget_cents: 2000 }).description).toBe(
      'Troca em 20/12 · até R$\u00a020 por presente · 8 pessoas no grupo. Entre pelo link para participar do amigo das cores.',
    )
  })

  it('monta título e descrição com os detalhes do grupo', () => {
    expect(inviteMeta(card)).toEqual({
      title: 'Ana te convidou para Amigo secreto da firma 🎁',
      description: 'Troca em 20/12 · até R$\u00a0100 · 8 pessoas no grupo. Entre pelo link e escreva sua lista de desejos.',
    })
  })

  it('omite o que não foi definido', () => {
    const meta = inviteMeta({ ...card, event_date: null, budget_cents: 4990, organizer_name: null, participant_count: 1 })
    expect(meta.title).toBe('Convite para Amigo secreto da firma 🎁')
    expect(meta.description).toBe('até R$\u00a049,90 · 1 pessoa no grupo. Entre pelo link e escreva sua lista de desejos.')
  })

  it('avisa quando o sorteio já foi feito', () => {
    expect(inviteMeta({ ...card, status: 'drawn' }).description).toContain('O sorteio já foi feito')
  })
})

describe('renderInvitePage', () => {
  it('substitui as tags de prévia', () => {
    const html = renderInvitePage(template, card, 'K7M2QX9A')
    expect(html).toContain('<title>Ana te convidou para Amigo secreto da firma 🎁</title>')
    expect(html).toContain('<meta property="og:title" content="Ana te convidou para Amigo secreto da firma 🎁" />')
    expect(html).toContain('<meta property="og:url" content="https://www.entramigos.com.br/invite/K7M2QX9A" />')
    expect(html).toContain('<link rel="canonical" href="https://www.entramigos.com.br/invite/K7M2QX9A" />')
    expect(html).toContain('<meta name="twitter:title"')
    expect(html).not.toContain('Genérica')
    expect(html).toContain('<div id="root"></div>')
  })

  it('escapa o nome do grupo', () => {
    const html = renderInvitePage(template, { ...card, name: '"><script>alert(1)</script>' }, 'K7M2QX9A')
    expect(html).not.toContain('<script>')
    expect(escapeHtml('<a href="x">')).toBe('&#60;a href=&#34;x&#34;&#62;')
  })
})
