import {
  fetchClaimCard,
  fetchInviteCard,
  parseClaimToken,
  parseInviteCode,
  renderClaimPage,
  renderInvitePage,
  siteUrl,
} from './_lib/invite.js'

const fallbackTemplate = `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Entramigos</title>
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Entramigos" />
    <meta property="og:image" content="${siteUrl}/og-image.jpg?v=4" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:alt" content="Entramigos: Sorteie a diversão da turma. Cartas do amigo secreto, amigo das cores, amigo da onça e roleta de jogos." />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:locale" content="pt_BR" />
    <meta name="twitter:card" content="summary_large_image" />
  </head>
  <body></body>
</html>`

let template: { html: string; expires: number } | null = null

async function loadTemplate(origin: string) {
  if (template && template.expires > Date.now()) return template.html
  try {
    const response = await fetch(new URL('/index.html', origin), { signal: AbortSignal.timeout(3_000) })
    const html = await response.text()
    if (!response.ok || !html.includes('<div id="root">')) return fallbackTemplate
    template = { html, expires: Date.now() + 10 * 60_000 }
    return html
  } catch {
    return fallbackTemplate
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = parseInviteCode(url.searchParams.get('code'))
  const claim = parseClaimToken(url.searchParams.get('claim'))
  const page = await loadTemplate(url.origin)

  if (claim) {
    try {
      const card = await fetchClaimCard(claim)
      return html(card ? renderClaimPage(page, card, claim) : page)
    } catch (error) {
      console.error('claim preview failed', error)
      return html(page)
    }
  }

  if (!code) return html(page)

  try {
    const card = await fetchInviteCard(code)
    return html(card ? renderInvitePage(page, card, code) : page)
  } catch {
    return html(page)
  }
}

function html(body: string) {
  return new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
}
