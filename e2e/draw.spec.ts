import { expect, test } from '@playwright/test'
import { rpc, rpcError, testGroupName } from './support.ts'

interface Created {
  admin_token: string
  invite_code: string
  participant_token: string
}

interface AdminView {
  participants: { id: string; name: string; access_token: string | null; claim_token: string | null }[]
}

test.describe.configure({ mode: 'serial' })

let group: Created

test.afterAll(async () => {
  if (group) await rpc('delete_group', { p_admin_token: group.admin_token })
})

test('sorteio respeita as regras e não muda depois de visto', async () => {
  group = await rpc<Created>('create_group', { p_name: testGroupName('sorteio'), p_organizer_name: 'Ana' })
  const names = ['Bruno', 'Carla', 'Diego', 'Elisa', 'Fábio']
  const tokens = new Map<string, string>([['Ana', group.participant_token]])
  for (const name of names) {
    const joined = await rpc<{ participant_token: string }>('join_group', { p_invite_code: group.invite_code, p_name: name })
    tokens.set(name, joined.participant_token)
  }

  const duplicate = await rpcError('join_group', { p_invite_code: group.invite_code, p_name: 'Bruno' })
  expect(duplicate).toContain('Já existe alguém com esse nome')

  const view = await rpc<AdminView>('get_admin_view', { p_admin_token: group.admin_token })
  const id = (name: string) => view.participants.find((p) => p.name === name)!.id
  const exclusions: [string, string][] = [
    ['Ana', 'Bruno'],
    ['Carla', 'Diego'],
  ]
  for (const [a, b] of exclusions) {
    await rpc('add_exclusion', { p_admin_token: group.admin_token, p_participant_a: id(a), p_participant_b: id(b) })
  }

  await rpc('draw', { p_admin_token: group.admin_token })
  expect(await rpcError('join_group', { p_invite_code: group.invite_code, p_name: 'Gabi' })).toBeTruthy()

  const matches = new Map<string, string>()
  for (const [name, token] of tokens) {
    const match = await rpc<{ name: string }>('reveal_match', { p_token: token })
    matches.set(name, match.name)
  }

  for (const [giver, receiver] of matches) {
    expect(receiver, `${giver} não pode tirar a si mesmo`).not.toBe(giver)
    for (const [a, b] of exclusions) {
      expect([giver, receiver].sort(), `${a} e ${b} não podem se tirar`).not.toEqual([a, b].sort())
    }
  }
  expect(new Set(matches.values()).size, 'cada pessoa é tirada uma única vez').toBe(tokens.size)
  expect([...matches.values()].sort()).toEqual([...tokens.keys()].sort())

  for (const [name, token] of tokens) {
    const again = await rpc<{ name: string }>('reveal_match', { p_token: token })
    expect(again.name, `resultado de ${name} não muda`).toBe(matches.get(name))
  }

  expect(await rpcError('undo_draw', { p_admin_token: group.admin_token })).toContain('não pode mais ser desfeito')
})

test('sorteio exige pelo menos 3 pessoas', async () => {
  const small = await rpc<Created>('create_group', { p_name: testGroupName('pequeno'), p_organizer_name: 'Ana' })
  try {
    await rpc('join_group', { p_invite_code: small.invite_code, p_name: 'Bruno' })
    expect(await rpcError('draw', { p_admin_token: small.admin_token })).toContain('pelo menos 3')
  } finally {
    await rpc('delete_group', { p_admin_token: small.admin_token })
  }
})
