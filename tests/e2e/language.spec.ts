import { test, expect } from '@playwright/test'
import { wallet, track } from './wallet.ts'
import type { State } from '../../packages/shared/types.ts'

test('TR default, EN persists, switching keeps live amounts, connected wallet and Studio input', async ({
  page,
}) => {
  const errors = track(page)
  const { calls } = await wallet(page, 8, { language: 'tr' })
  const en = page.getByRole('button', { name: 'English', exact: true })
  const tr = page.getByRole('button', { name: 'Türkçe', exact: true })
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
  await expect(tr).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.mech-flow strong')).toHaveText('84,00')
  await page.getByLabel('Varsayımsal getiri yüzdesi').fill('20')
  await expect(page.locator('.mech-flow strong')).toHaveText('116,00')
  await en.click()
  await expect(page.locator('.mech-flow strong')).toHaveText('116.00')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('link', { name: 'Create an agent' }).click()
  await page.getByLabel('Agent name').fill('İzci 26')
  await page.getByRole('button', { name: 'Connect wallet' }).click()
  await expect(page.locator('header [aria-haspopup="dialog"]')).toBeVisible()
  await tr.click()
  await expect(page.getByLabel('Agent adı')).toHaveValue('İzci 26')
  await expect(page.locator('header [aria-haspopup="dialog"]')).toBeVisible()
  await page.getByRole('button', { name: 'Örnek kullan' }).click()
  await page.getByRole('button', { name: 'Sınırları çıkar' }).click()
  const input = page.getByRole('textbox', { name: 'Tek alım sınırı' })
  await expect(input).toHaveValue('20')
  await input.fill('1,5')
  await en.click()
  await expect(page.getByRole('textbox', { name: 'Max buy per trade' })).toHaveValue('1,5')
  expect(calls).not.toContain('eth_sendTransaction')
  expect(errors).toEqual([])
})

test('TR screens fit six sizes, show actual history and filter pools', async ({ page, request }) => {
  test.setTimeout(90000)
  const errors = track(page)
  const state = (await (await request.get('/api/state')).json()) as State
  const loss = state.vaults.find((v) => v.name === 'Rehearsal' && !v.personal && !v.up)!
  for (const [name, path] of Object.entries({
    home: '/',
    discover: '/discover',
    studio: '/create',
    pool: '/pools/' + loss.address,
    live: '/pools/' + loss.address + '/live',
    settlement: '/pools/' + loss.address + '/settlement',
    portfolio: '/portfolio',
    agents: '/agents',
    profile: '/profiles/' + loss.owner,
  })) {
    await page.goto(path)
    await expect(page.locator('.env-strip')).toHaveCount(0)
    await expect(page.locator('header .btn-primary')).toHaveAttribute('title', 'Yerel Anvil (31337)')
    await expect(page.locator('main h1,main h2').first()).toBeVisible()
    if (name === 'discover') {
      await page.getByRole('searchbox').fill('Rehearsal')
      const rows = page.locator('.pool-row')
      await expect(rows.first()).toBeVisible()
      for (const row of await rows.all()) await expect(row.locator('.pr-name')).toContainText(/rehearsal/i)
      await page.getByRole('searchbox').fill(loss.address)
      await expect(rows).toHaveCount(1)
      await expect(rows).toHaveAttribute('href', '/pools/' + loss.address)
      await expect(rows.locator('.pr-name')).toHaveText('Rehearsal')
      await page.getByRole('searchbox').fill('no-pool-xyz')
      await expect(page.getByText('Eşleşen havuz yok')).toBeVisible()
      await page.getByRole('button', { name: 'Tümünü göster' }).click()
      await page.locator('.filters button').last().click()
      await expect(page.locator('.pool-row').first()).toBeVisible()
    }
    if (name === 'live') await expect(page.locator('main')).toContainText('Geçmiş simülasyon')
    if (name === 'settlement') await expect(page.locator('main')).toContainText('840,00')
    for (const width of [1440, 1280, 1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 960 })
      await page.evaluate(() => document.fonts.ready)
      if (name === 'home' && width < 500) {
        const scale = await page.locator('.range-scale').boundingBox()
        const nav = await page.locator('.bottom-nav').boundingBox()
        expect(scale!.y + scale!.height).toBeLessThanOrEqual(nav!.y)
      }
      const clipped = await page
        .locator('html,.pool-row,.tabs,.topbar-in,.tl-reason,.btn,.kv,.ledger')
        .evaluateAll((els) =>
          els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className || el.tagName),
        )
      expect.soft(clipped, name + ' ' + width).toEqual([])
      if ([1440, 390, 360].includes(width))
        await page.screenshot({
          path: '.coordination/shots/tr-' + name + width + '.png',
          animations: 'disabled',
        })
    }
  }
  expect(errors).toEqual([])
})

test('keyboard navigation, return controls and language switch under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const en = page.getByRole('button', { name: 'English', exact: true })
  await en.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  const slider = page.getByRole('slider')
  await slider.focus()
  await page.keyboard.press('Home')
  await expect(page.locator('.mech-flow strong')).toHaveText('20.00')
  await page.keyboard.press('End')
  await expect(page.locator('.mech-flow strong')).toHaveText('180.00')
  await page.getByRole('button', { name: 'Reset to neutral 0%' }).focus()
  await page.keyboard.press('Space')
  await expect(page.locator('.mech-flow strong')).toHaveText('100.00')
  await page.getByText('How is the result calculated?').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.example p')).toBeVisible()
})

test('a missing creator record is never described as a new creator', async ({ page }) => {
  const errors = track(page)
  const state = (await (await page.request.get('/api/state')).json()) as State
  const loss = state.vaults.find((v) => v.name === 'Rehearsal' && !v.personal && !v.up)!
  state.creators[loss.owner.toLowerCase()] = null
  await page.route('**/api/state*', (route) => route.fulfill({ json: state }))
  await page.goto('/pools/' + loss.address)
  const history = page.getByRole('region', { name: 'Lider geçmişi' })
  await expect(history).toContainText('Performans geçmişi alınamadı.')
  await expect(history).not.toContainText('Yeni lider')
  expect(errors).toEqual([])
})
