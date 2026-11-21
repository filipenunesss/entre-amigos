import { buildCalendar, type CalendarGroup } from './_lib/calendar.js'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const token = params.get('token') ?? ''
  const lang = params.get('lang') === 'en' ? 'en' : 'pt'
  if (!uuid.test(token)) return new Response('Not found', { status: 404 })

  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) return new Response('Missing Supabase configuration', { status: 500 })

  const response = await fetch(`${url}/rest/v1/rpc/get_participant_view`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token }),
    signal: AbortSignal.timeout(5_000),
  })
  if (!response.ok) return new Response('Not found', { status: 404 })

  const view = (await response.json()) as { group: Omit<CalendarGroup, 'event_date'> & { event_date: string | null } }
  const { event_date } = view.group
  if (!event_date) return new Response('Not found', { status: 404 })

  return new Response(buildCalendar({ ...view.group, event_date }, lang), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="amigo-secreto.ics"',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
