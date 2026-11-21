export interface RpcResponse<T> {
  ok: boolean
  status: number
  data: T | null
}

export async function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}, timeoutMs = 5_000): Promise<RpcResponse<T>> {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY precisam estar definidas')

  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(timeoutMs),
  })
  const text = await response.text()
  return { ok: response.ok, status: response.status, data: text ? (JSON.parse(text) as T) : null }
}
