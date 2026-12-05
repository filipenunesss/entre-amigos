import { describe, expect, it } from 'vitest'
import { claimMeta, escapeHtml, inviteMeta, parseClaimToken, parseInviteCode, renderClaimPage, renderInvitePage, type InviteCard } from './invite.js'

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

  it('troca a versão da imagem quando o grupo muda', () => {
    const a = renderInvitePage(template, card, 'K7M2QX9A').match(/v=(\w+)/)?.[1]
    const b = renderInvitePage(template, { ...card, participant_count: 9 }, 'K7M2QX9A').match(/v=(\w+)/)?.[1]
    expect(a).toBeTruthy()
    expect(a).not.toBe(b)
  })

  it('usa a imagem do jogo do grupo', () => {
    const html = renderInvitePage(template, { ...card, game: 'onca' }, 'K7M2QX9A')
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/www\.entramigos\.com\.br\/api\/og\?code=K7M2QX9A&#38;g=onca&#38;v=\w+" \/>/)
    expect(html).toContain('<meta name="twitter:image" content="https://www.entramigos.com.br/api/og?code=K7M2QX9A')
    expect(html).toContain('<meta property="og:image:alt" content="Entramigos: convite para Amigo secreto da firma, amigo da onça." />')
    expect(html).not.toContain('og:image:type')
  })

  it('escapa o nome do grupo', () => {
    const html = renderInvitePage(template, { ...card, name: '"><script>alert(1)</script>' }, 'K7M2QX9A')
    expect(html).not.toContain('<script>')
    expect(escapeHtml('<a href="x">')).toBe('&#60;a href=&#34;x&#34;&#62;')
  })
})

describe('claimMeta', () => {
  const claim = { ...card, person_name: 'Julia', name: 'Onça da firma', game: 'onca' as const }

  it('chama a pessoa pelo nome e avisa que o link é pessoal', () => {
    expect(claimMeta(claim)).toEqual({
      title: 'Julia, este é o seu link do Onça da firma',
      description: 'Amigo da onça organizado por Ana. Toque para entrar no grupo. Não repasse: o link é só seu.',
    })
  })

  it('avisa quando o sorteio já foi feito', () => {
    expect(claimMeta({ ...claim, status: 'drawn' }).description).toContain('O sorteio já foi feito')
  })

  it('usa a imagem do jogo e não indexa', () => {
    const html = renderClaimPage(template, claim, '3f2a0000-0000-4000-8000-000000000000')
    expect(html).toContain('api/og?claim=3f2a0000-0000-4000-8000-000000000000&#38;g=onca')
    expect(html).toContain('<meta name="robots" content="noindex" />')
    expect(html).toContain('https://www.entramigos.com.br/claim/3f2a0000-0000-4000-8000-000000000000')
  })
})

describe('parseClaimToken', () => {
  it('aceita só uuid', () => {
    expect(parseClaimToken(' 3F2A0000-0000-4000-8000-000000000000 ')).toBe('3f2a0000-0000-4000-8000-000000000000')
    expect(parseClaimToken('abc')).toBeNull()
  })
})
