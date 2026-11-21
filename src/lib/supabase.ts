const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY precisam estar definidas no .env')
}

export interface RpcResult {
  data: unknown
  error: { message: string; code?: string } | null
}

export async function rpc(name: string, args: Record<string, unknown> = {}, options: { keepalive?: boolean } = {}): Promise<RpcResult> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    keepalive: options.keepalive,
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  const text = await response.text()
  const body: unknown = text ? JSON.parse(text) : null
  if (!response.ok) {
    const error = (body ?? {}) as { message?: string; code?: string }
    return { data: null, error: { message: error.message ?? '', code: error.code } }
  }
  return { data: body, error: null }
}
