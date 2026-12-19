import { test, expect } from '@playwright/test'
import type { State } from '../../packages/shared/types.ts'
import { track, wallet } from './wallet.ts'

test('public navigation, draft, theme and account isolation', async ({ page }) => {
  const errors = track(page)
  const { account, calls } = await wallet(page, 6, { language: 'tr' })
  await page.addInitScript(() => {
    const w = window as unknown as { ethereum: { on: (k: string, fn: () => void) => void } }
    w.ethereum.on = (k, fn) => window.addEventListener('mock:' + k, fn)
  })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/create')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('nav a[href="/portfolio"]')).toHaveCount(0)
  await page.getByLabel('Agent adı').fill('Kişisel taslak')
  await page.getByLabel('Tema', { exact: true }).selectOption('light')
  await page.locator('header .btn-primary').click()
  await expect(page.locator('header [aria-haspopup]')).toBeVisible()
  await expect(page.getByLabel('Agent adı')).toHaveValue('Kişisel taslak')
  await expect(page.locator('nav a[href="/portfolio"]')).toHaveCount(2)
  await page.getByLabel('Tema', { exact: true }).selectOption('dark')
  await expect(page.locator('header [aria-haspopup]')).toBeVisible()
  await page.evaluate(() => window.dispatchEvent(new Event('mock:accountsChanged')))
  await expect(page.locator('nav a[href="/portfolio"]')).toHaveCount(0)
  await expect(page.getByLabel('Agent adı')).toHaveValue('')
  await page.locator('header .btn-primary').click()
  await page.getByLabel('Tema', { exact: true }).selectOption('light')
  await page.locator('header [aria-haspopup]').click()
  await page.getByRole('button', { name: 'Bağlantıyı kes', exact: true }).click()
  await expect(page.locator('header [aria-haspopup]')).toHaveCount(0)
  await page.goto('/profiles/' + account)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.locator('.identicon')).toBeVisible()
  await expect(page.locator('nav a[href="/profile"]')).toHaveCount(0)
  expect(calls).not.toContain('eth_sendTransaction')
  expect(errors).toEqual([])
})

test('expired personal vault keeps revoke and cannot invite new orders', async ({ page, request }) => {
  const { account } = await wallet(page, 5)
  const state = (await (await request.get('/api/state')).json()) as State
  const v = state.vaults.find((v) => v.personal)!
  Object.assign(v, { owner: account, state: 'ACTIVE', endsAt: state.now - 10 })
  await page.route('**/api/state*', (r) => r.fulfill({ json: state }))
  await page.goto('/agents/' + v.address)
  await page.locator('header .btn-primary').click()
  await expect(page.getByRole('button', { name: 'Revoke', exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: /Pause agent|Start agent|Re-authorize|Deposit/i }),
  ).toHaveCount(0)
  await expect(page.locator('main')).toContainText('Expired')
})

test('empty discovery and independent wallet menu at six widths in both themes', async ({
  page,
  request,
}) => {
  const errors = track(page)
  await wallet(page, 4)
  const state = (await (await request.get('/api/state')).json()) as State
  await page.route('**/api/state*', (r) => r.fulfill({ json: { ...state, vaults: [] } }))
  await page.goto('/discover')
  await expect(page.getByText('No community pools yet')).toBeVisible()
  await page.locator('header .btn-primary').click()
  for (const width of [1440, 1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 800 })
    for (const theme of ['dark', 'light']) {
      await page.getByLabel('Theme', { exact: true }).selectOption(theme)
      await page.locator('header [aria-haspopup]').click()
      const pop = page.locator('.popover')
      await expect(pop).toBeVisible()
      const rect = await pop.boundingBox()
      expect(rect!.x).toBeGreaterThanOrEqual(0)
      expect(rect!.width + rect!.x).toBeLessThanOrEqual(width)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.keyboard.press('Escape')
      await expect(pop).toHaveCount(0)
    }
  }
  expect(errors).toEqual([])
})

test('showcase links, shared loss calculation and interactive steps', async ({ page }) => {
  const errors = track(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/create')
  await page.locator('header a[href="/#how"]').click()
  await expect(page.locator('#how .sc-head')).toBeInViewport()
  await expect(page.locator('#how .sc-head')).toHaveAttribute('data-in', 'true')
  await page.locator('#how button').first().click()
  const models = page.locator('.sc-model')
  await expect(models.first()).toContainText('60,00')
  await expect(models.last()).toContainText('68,00')
  await expect(models.last()).toContainText('+8,00')
  await expect(page.locator('.mech-flow')).toContainText('68,00')
  await page.getByLabel('Tema', { exact: true }).selectOption('light')
  await expect(page.locator('.mech-flow')).toContainText('68,00')
  for (const i of [0, 1, 2, 1, 0]) {
    const step = page.locator('.walk button').nth(i)
    await step.click()
    await expect(step).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.walk .fig-' + ['create', 'trade', 'share'][i])).toBeVisible()
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(page.locator('#how .sc-head')).toBeInViewport()
  await expect(page.locator('.sc-final')).toHaveCSS('opacity', '1')
  expect(errors).toEqual([])
})

test('each closed chapter fits above navigation in both languages', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.showcase>section')).toHaveCount(6)
  for (const lang of ['TR', 'EN']) {
    await page.locator('.languages').getByText(lang, { exact: true }).click()
    for (const [width, height] of [
      [1470, 780],
      [1280, 690],
      [1024, 720],
      [768, 940],
      [390, 844],
      [360, 720],
      [346, 750],
    ]) {
      await page.setViewportSize({ width, height })
      for (const step of [0, 1, 2]) {
        await page.locator('.walk button').nth(step).click()
        const overflow = await page.evaluate(() => {
          const limit =
            innerHeight -
            document.querySelector<HTMLElement>('.topbar')!.offsetHeight -
            document.querySelector<HTMLElement>('.bottom-nav')!.offsetHeight
          return Array.from(
            document.querySelectorAll<HTMLElement>('.showcase>section'),
            (s) => s.offsetHeight - limit,
          )
        })
        expect(Math.max(...overflow), lang + width + ' step ' + step + ' ' + overflow).toBeLessThanOrEqual(0)
      }
    }
  }
})
test('local preview does not ask a Monad wallet to change networks', async ({ page }) => {
  const { calls } = await wallet(page, 6, { language: 'tr', chainId: 10143 })
  await page.setViewportSize({ width: 346, height: 750 })
  await page.goto('/')
  await page.locator('header .btn-primary').click()
  await expect(page.locator('.banner').first()).toContainText('Cüzdanın Monad Testnet’te kalsın')
  await expect(page.locator('.banner').first()).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.querySelector('.sc-hero')!.getBoundingClientRect().bottom
    <= document.querySelector('.bottom-nav')!.getBoundingClientRect().top)).toBe(true)
  expect(calls).not.toContain('eth_sendTransaction')
})
