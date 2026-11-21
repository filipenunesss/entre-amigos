const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY

export async function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!url || !key) throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY precisam estar definidas')
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  const text = await response.text()
  const body = text ? JSON.parse(text) : null
  if (!response.ok) throw new Error(`${name}: ${(body as { message?: string } | null)?.message ?? response.status}`)
  return body as T
}

export async function rpcError(name: string, args: Record<string, unknown> = {}) {
  try {
    await rpc(name, args)
  } catch (error) {
    return error instanceof Error ? error.message : String(error)
  }
  throw new Error(`${name} deveria ter falhado`)
}

export function testGroupName(label: string) {
  return `Teste E2E ${label} ${Date.now().toString(36)}`
}
