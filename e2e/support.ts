import { rpc as call } from '../api/_lib/supabase.ts'

export async function rpc<T = unknown>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const response = await call<T>(name, args, 15_000)
  if (!response.ok) throw new Error(`${name}: ${(response.data as { message?: string } | null)?.message ?? response.status}`)
  return response.data as T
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
