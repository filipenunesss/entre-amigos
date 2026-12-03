import { expect, test, type Browser, type Page } from '@playwright/test'
import { rpc, testGroupName } from './support.ts'

const adminTokens: string[] = []

test.afterAll(async () => {
  for (const token of adminTokens.splice(0)) await rpc('delete_group', { p_admin_token: token })
})

async function newPage(browser: Browser) {
  const context = await browser.newContext()
  return context.newPage()
}

async function join(browser: Browser, inviteCode: string, name: string) {
  const page = await newPage(browser)
  await page.goto(`/invite/${inviteCode}`)
  await page.getByLabel('Seu nome').fill(name)
  await page.getByRole('button', { name: 'Participar' }).click()
  await expect(page).toHaveURL(/\/participant\//)
  await expect(page.getByText('Pronto, você entrou!')).toBeVisible()
  return page
}

async function reveal(page: Page) {
  await page.reload()
  await page.getByRole('button', { name: 'Ver quem eu tirei' }).click()
  const name = page.locator('p', { hasText: 'Parabéns, você tirou' }).locator('xpath=following-sibling::p[1]')
  await expect(name).toBeVisible()
  return (await name.textContent())?.trim() ?? ''
}

test('criar grupo, convidar, sortear, ver o resultado e recuperar com PIN', async ({ page, browser }) => {
  const groupName = testGroupName('fluxo')

  await page.goto('/')
  await page.getByRole('link', { name: /^Amigo secreto/ }).click()
  await expect(page).toHaveURL(/\/create\?game=secret/)
  await expect(page.getByRole('button', { name: 'Criar grupo' })).toHaveCount(0)
  await page.getByLabel('Nome do grupo').fill(groupName)
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByLabel('Data da troca').fill('2026-12-20')
  await page.getByRole('button', { name: 'Criar grupo' }).click()

  await expect(page).toHaveURL(/\/organizer\//)
  const adminToken = page.url().split('/organizer/')[1]!
  adminTokens.push(adminToken)
  await expect(page.getByText('Grupo criado! Agora convide a turma')).toBeVisible()

  const { group } = await rpc<{ group: { invite_code: string } }>('get_admin_view', { p_admin_token: adminToken })
  await expect(page.getByText(group.invite_code)).toBeVisible()

  const bruno = await join(browser, group.invite_code, 'Bruno')
  const carla = await join(browser, group.invite_code, 'Carla')

  await bruno.getByLabel('Seu PIN').fill('4321')
  await bruno.getByRole('button', { name: 'Criar PIN' }).click()
  await expect(bruno.getByText('Link protegido com PIN')).toBeVisible()
  await expect(bruno.getByRole('link', { name: 'Adicionar à agenda' })).toHaveAttribute('href', /\/api\/calendar\?token=/)

  await page.reload()
  await expect(page.getByRole('paragraph').filter({ hasText: /^Bruno$/ })).toBeVisible()
  await expect(page.getByRole('paragraph').filter({ hasText: /^Carla$/ })).toBeVisible()
  await page.getByRole('button', { name: 'Fazer o sorteio' }).click()
  await page.getByRole('button', { name: 'Sortear agora' }).click()
  await expect(page.getByText('Sorteio feito!').first()).toBeVisible()

  const drawnByBruno = await reveal(bruno)
  const drawnByCarla = await reveal(carla)
  expect(drawnByBruno).not.toBe('Bruno')
  expect(drawnByCarla).not.toBe('Carla')
  expect(drawnByBruno).not.toBe(drawnByCarla)

  const lost = await newPage(browser)
  await lost.goto(`/recover?code=${group.invite_code}`)
  await lost.getByRole('radio', { name: 'Bruno' }).click()
  await lost.getByLabel('Seu PIN').fill('4321')
  await lost.getByRole('button', { name: 'Recuperar link' }).click()
  await expect(lost).toHaveURL(/\/participant\//)
  expect(await reveal(lost)).toBe(drawnByBruno)
})

test('lista de desejos é salva ao sair da página logo depois de digitar', async ({ page }) => {
  const group = await rpc<{ admin_token: string; participant_token: string }>('create_group', {
    p_name: testGroupName('lista'),
    p_organizer_name: 'Ana',
  })
  adminTokens.push(group.admin_token)

  await page.goto(`/participant/${group.participant_token}`)
  await page.getByLabel('O que você gostaria de ganhar').fill('Livro de ficção científica')
  await page.goto('/')

  await expect
    .poll(async () => {
      const view = await rpc<{ me: { wishlist: string | null } }>('get_participant_view', { p_token: group.participant_token })
      return view.me.wishlist
    })
    .toBe('Livro de ficção científica')
})

test('painel geral abre na tela de login', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Painel geral' })).toBeVisible()
  await expect(page.getByPlaceholder('voce@exemplo.com')).toBeVisible()
})
