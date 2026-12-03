import { expect, test } from '@playwright/test'
import { rpc, testGroupName } from './support.ts'

const adminTokens: string[] = []

test.use({ reducedMotion: 'reduce' })

test.afterAll(async () => {
  for (const token of adminTokens.splice(0)) await rpc('delete_group', { p_admin_token: token })
})

test('roleta: criar, montar as opções, girar ao vivo e seguir no jogo sorteado', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /^Roleta de jogos/ }).click()
  await expect(page).toHaveURL(/\/create\?game=wheel/)
  await expect(page.getByLabel(/Valor máximo do presente/)).toHaveCount(0)
  await page.getByLabel('Nome do grupo').fill(testGroupName('roleta'))
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByRole('button', { name: 'Criar grupo' }).click()

  await expect(page).toHaveURL(/\/organizer\//)
  const adminToken = page.url().split('/organizer/')[1]!
  adminTokens.push(adminToken)
  const { group } = await rpc<{ group: { invite_code: string } }>('get_admin_view', { p_admin_token: adminToken })

  await expect(page.getByRole('heading', { name: 'Roleta', exact: true })).toBeVisible()
  await expect(page.getByText('2 de 12 opções')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fazer o sorteio' })).toHaveCount(0)

  await page.getByLabel('Nova opção').fill('Bingo')
  await page.getByLabel('Nova opção').press('Enter')
  await expect(page.getByText('3 de 12 opções')).toBeVisible()
  await page.getByLabel('Nova opção').fill('bingo')
  await page.getByLabel('Nova opção').press('Enter')
  await expect(page.getByText('Essa opção já está na roleta')).toBeVisible()

  const carla = await (await browser.newContext({ reducedMotion: 'reduce' })).newPage()
  await carla.goto(`/invite/${group.invite_code}`)
  await expect(carla.getByText(/te convidou para a roleta de jogos/)).toBeVisible()
  await carla.getByLabel('Seu nome').fill('Carla')
  await carla.getByRole('button', { name: 'Participar' }).click()
  await expect(carla).toHaveURL(/\/participant\//)
  await expect(carla.getByRole('heading', { name: 'Roleta', exact: true })).toBeVisible()
  await expect(carla.getByLabel('O que você gostaria de ganhar')).toHaveCount(0)
  await expect(carla.getByText('Ao vivo')).toBeVisible({ timeout: 15_000 })

  await page.getByRole('button', { name: 'Girar a roleta' }).click()
  await expect(page.getByText('A roleta escolheu')).toBeVisible()
  await expect(carla.getByText('A roleta escolheu')).toBeVisible({ timeout: 10_000 })

  let landed = false
  for (let attempt = 0; attempt < 20 && !landed; attempt++) {
    const wheel = await rpc<{ spin: { game: string | null } }>('spin_wheel', { p_admin_token: adminToken })
    landed = wheel.spin.game === 'secret'
  }
  expect(landed).toBe(true)

  await page.reload()
  await page.getByRole('button', { name: 'Começar o amigo secreto' }).click()
  await page.getByRole('button', { name: 'Começar', exact: true }).click()
  await expect(page.getByText('Agora o grupo é amigo secreto')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Roleta', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Fazer o sorteio' })).toBeVisible()

  await expect(carla.getByLabel('O que você gostaria de ganhar')).toBeVisible({ timeout: 10_000 })
})
