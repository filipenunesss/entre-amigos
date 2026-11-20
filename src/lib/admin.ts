import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'

export const adminClient = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, {
  auth: {
    flowType: 'pkce',
    storageKey: 'entramigos:admin',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

const day = z.object({
  day: z.string(),
  groups_created: z.number(),
  participants_joined: z.number(),
  draws: z.number(),
  reveals: z.number(),
})

const sums = z.object({
  groups_created: z.number(),
  participants_joined: z.number(),
  draws: z.number(),
  reveals: z.number(),
})

const upcoming = z.object({
  id: z.string(),
  name: z.string(),
  event_date: z.string(),
  status: z.enum(['open', 'drawn']),
  participants: z.number(),
  revealed: z.number(),
})

const stats = z.object({
  totals: sums.extend({ since: z.string().nullable() }),
  previous: sums,
  active: z.object({
    groups: z.number(),
    open: z.number(),
    drawn: z.number(),
    participants: z.number(),
    wishlists: z.number(),
    revealed: z.number(),
    drawn_participants: z.number(),
    avg_group_size: z.number(),
    avg_budget_cents: z.number(),
    with_date: z.number(),
    expiring: z.number(),
  }),
  upcoming: z.array(upcoming),
  cleanup: z.object({ last_run: z.string().nullable(), last_status: z.string().nullable() }),
  days: z.array(day),
})

export type AdminStats = z.infer<typeof stats>
export type DayStats = z.infer<typeof day>
export type UpcomingGroup = z.infer<typeof upcoming>
export type Metric = Exclude<keyof DayStats, 'day'>

export async function sendMagicLink(email: string) {
  const { error } = await adminClient.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/admin`, shouldCreateUser: false },
  })
  if (!error || error.code === 'otp_disabled' || error.code === 'user_not_found' || error.status === 422) return
  throw new Error(error.status === 429 ? 'Muitas tentativas. Aguarde alguns minutos.' : 'Não foi possível enviar o link.')
}

export async function getAdminStats(days: number) {
  const { data, error } = await adminClient.rpc('get_admin_stats', { p_days: days })
  if (error) throw new Error(error.message.includes('Acesso restrito') ? 'Acesso restrito' : 'Não foi possível carregar os números.')
  return stats.parse(data)
}

const adminGroup = z.object({
  id: z.string(),
  name: z.string(),
  invite_code: z.string(),
  status: z.enum(['open', 'drawn']),
  event_date: z.string().nullable(),
  budget_cents: z.number().nullable(),
  created_at: z.string(),
  drawn_at: z.string().nullable(),
  expires_on: z.string(),
  participants: z.number(),
  wishlists: z.number(),
  revealed: z.number(),
})

const groupList = z.object({ total: z.number(), groups: z.array(adminGroup) })

export type AdminGroup = z.infer<typeof adminGroup>
export type GroupFilter = 'all' | 'open' | 'drawn' | 'expiring'
export type GroupSort = 'recent' | 'exchange' | 'size' | 'expiring'

export const GROUPS_PAGE = 20

export async function listGroups(search: string, filter: GroupFilter, sort: GroupSort, offset: number, limit = GROUPS_PAGE) {
  const { data, error } = await adminClient.rpc('admin_list_groups', {
    p_search: search || null,
    p_status: filter === 'all' ? null : filter,
    p_limit: limit,
    p_offset: offset,
    p_sort: sort,
  })
  if (error) throw new Error(error.message.includes('Acesso restrito') ? 'Acesso restrito' : 'Não foi possível carregar os grupos.')
  return groupList.parse(data)
}

export async function deleteGroup(id: string) {
  const { error } = await adminClient.rpc('admin_delete_group', { p_group_id: id })
  if (error) throw new Error('Não foi possível excluir o grupo.')
}

export async function runCleanup() {
  const { data, error } = await adminClient.rpc('admin_run_cleanup')
  if (error) throw new Error('Não foi possível executar a limpeza.')
  return z.object({ groups: z.number(), rate_limits: z.number() }).parse(data)
}

export async function listAllGroups(search: string, filter: GroupFilter, sort: GroupSort) {
  const all: AdminGroup[] = []
  for (let offset = 0; offset < 5000; offset += 100) {
    const page = await listGroups(search, filter, sort, offset, 100)
    all.push(...page.groups)
    if (all.length >= page.total || page.groups.length === 0) break
  }
  return all
}
