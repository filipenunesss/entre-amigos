import { rpc } from './_lib/supabase.js'

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    const { ok, status } = await rpc('ping', {}, 10_000)
    return Response.json({ ok, status }, { status: ok ? 200 : 502 })
  } catch {
    return new Response('Missing Supabase configuration', { status: 500 })
  }
}
