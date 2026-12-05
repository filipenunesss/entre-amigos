import { renderOgPng } from './_lib/og-image.js'
import { claimOg, fetchClaimCard, fetchInviteCard, gameImage, inviteOg, parseClaimToken, parseInviteCode, version } from './_lib/invite.js'

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const code = parseInviteCode(params.get('code'))
  const claim = parseClaimToken(params.get('claim'))

  const requested = params.get('v')
  if ((!code && !claim) || !requested || !/^[0-9a-z]{1,8}$/.test(requested)) return fallback(params.get('g'))

  try {
    const og = claim ? await claimCard(claim) : code ? await inviteCard(code) : null
    if (!og) return fallback(params.get('g'))
    const current = version(og)
    if (current !== requested) {
      const target = new URL(request.url)
      target.searchParams.set('v', current)
      return new Response(null, { status: 302, headers: { Location: target.toString(), 'Cache-Control': 'public, max-age=60, s-maxage=60' } })
    }
    const body = await renderOgPng(og)
    return new Response(body, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': claim ? 'public, max-age=600, s-maxage=600' : 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch (error) {
    console.error('og render failed', error)
    return fallback(params.get('g'), 'no-store')
  }
}

async function claimCard(token: string) {
  const card = await fetchClaimCard(token)
  return card && claimOg(card)
}

async function inviteCard(code: string) {
  const card = await fetchInviteCard(code)
  return card && inviteOg(card)
}

function fallback(game: string | null, cache = 'public, max-age=300') {
  return new Response(null, { status: 302, headers: { Location: gameImage(game).url, 'Cache-Control': cache } })
}
