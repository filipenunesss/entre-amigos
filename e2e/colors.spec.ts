import { expect, test, type Browser } from '@playwright/test'
import { rpc, testGroupName } from './support.ts'

const adminTokens: string[] = []

test.afterAll(async () => {
  for (const token of adminTokens.splice(0)) await rpc('delete_group', { p_admin_token: token })
})

async function join(browser: Browser, inviteCode: string, name: string) {
  const page = await (await browser.newContext()).newPage()
  await page.goto(`/invite/${inviteCode}`)
  await expect(page.getByText(/te convidou para o amigo das cores/)).toBeVisible()
  await page.getByLabel('Seu nome').fill(name)
  await page.getByRole('button', { name: 'Participar' }).click()
  await expect(page).toHaveURL(/\/participant\//)
  await expect(page.getByText('Pronto, você entrou!')).toBeVisible()
  await expect(page.getByLabel('O que você gostaria de ganhar')).toHaveCount(0)
  return page
}

test('amigo das cores: criar, montar a paleta, sortear e ver as cores da turma', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /^Amigo das cores/ }).click()
  await expect(page).toHaveURL(/\/create\?game=colors/)
  await expect(page.getByLabel(/Valor máximo do presente/)).toBeVisible()
  await page.getByLabel('Nome do grupo').fill(testGroupName('cores'))
  await page.getByLabel('Seu nome').fill('Ana')
  await page.getByRole('button', { name: 'Criar grupo' }).click()

  await expect(page).toHaveURL(/\/organizer\//)
  const adminToken = page.url().split('/organizer/')[1]!
  adminTokens.push(adminToken)
  const { group } = await rpc<{ group: { invite_code: string } }>('get_admin_view', { p_admin_token: adminToken })

  await expect(page.getByRole('heading', { name: 'Cores', exact: true })).toBeVisible()
  await expect(page.getByText('1 pessoa · 15 cores')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quem não pode tirar quem' })).toHaveCount(0)

  await page.getByRole('button', { name: /Pastel/ }).click()
  await expect(page.getByText('1 pessoa · 9 cores')).toBeVisible()

  await page.getByLabel('Nome da cor').fill('Verde-Palmeiras')
  await expect(page.getByRole('button', { name: 'Adicionar', exact: true })).toHaveCount(1)
  await page.getByLabel('Tom da cor').fill('#006437')
  await page.getByRole('button', { name: 'Adicionar', exact: true }).last().click()
  await expect(page.getByText('1 pessoa · 10 cores')).toBeVisible()

  const bruno = await join(browser, group.invite_code, 'Bruno')
  await join(browser, group.invite_code, 'Carla')

  await page.reload()
  await page.getByRole('button', { name: 'Fazer o sorteio' }).click()
  await page.getByRole('button', { name: 'Sortear agora' }).click()
  await expect(page.getByRole('heading', { name: 'Sorteio feito!' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Quem ficou com cada cor' })).toHaveCount(0)

  await bruno.reload()
  await bruno.getByRole('button', { name: 'Ver minha cor' }).click()
  await expect(bruno.getByText('Sua cor é')).toBeVisible()
  await expect(bruno.getByRole('heading', { name: 'Cores da turma' })).toBeVisible({ timeout: 5_000 })
  await expect(bruno.getByText('2 presentes nessa cor, um para cada colega')).toBeVisible()
  await expect(bruno.getByText('Você', { exact: true })).toBeVisible()

  await bruno.getByRole('button', { name: 'Salvar cartão' }).click()
  await expect(bruno.getByRole('img', { name: /Cartão do amigo das cores: sua cor é/ })).toBeVisible({ timeout: 15_000 })
  await bruno.getByRole('button', { name: 'Fechar' }).click()

  await bruno.reload()
  await expect(bruno.getByText('Você já viu a sua cor, mas pode conferir de novo quando quiser.')).toBeVisible()
  await expect(bruno.getByRole('heading', { name: 'Cores da turma' })).toHaveCount(0)
  await bruno.getByRole('button', { name: 'Ver minha cor' }).click()
  await expect(bruno.getByRole('heading', { name: 'Cores da turma' })).toBeVisible()

  await page.getByRole('link', { name: 'Ver minha cor' }).click()
  await page.getByRole('button', { name: 'Ver minha cor' }).click()
  await expect(page.getByRole('heading', { name: 'Cores da turma' })).toBeVisible({ timeout: 5_000 })
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Quem ficou com cada cor' })).toBeVisible()
  await expect(page.getByText('As cores estão ocultas. Toque no olho para ver.')).toBeVisible()
  await expect(page.getByText('Oculta', { exact: true })).toHaveCount(2)
  await page.getByRole('button', { name: 'Mostrar as cores' }).click()
  await expect(page.getByText('Oculta', { exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Desfazer sorteio' }).click()
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Fazer o sorteio' })).toBeVisible()
})
