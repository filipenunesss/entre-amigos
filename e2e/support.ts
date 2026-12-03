export async function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY precisam estar definidas')
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(process.env.E2E_TEST_KEY ? { 'x-entramigos-test': process.env.E2E_TEST_KEY } : {}),
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(15_000),
  })
  const text = await response.text()
  const data = text ? (JSON.parse(text) as unknown) : null
  if (!response.ok) throw new Error(`${name}: ${(data as { message?: string } | null)?.message ?? response.status}`)
  return data as T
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
