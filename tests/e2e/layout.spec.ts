import { test, expect } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { track } from './wallet.ts'
import type { State } from '../../packages/shared/types.ts'
import { previewOutcome } from '../../packages/shared/economy.ts'
const widths = [1440, 1280, 1024, 768, 390, 360]
test('anonymous navigation, responsive layouts and simulator on controlled history', async ({
  page,
  request,
}) => {
  test.setTimeout(120000)
  const state = (await (await request.get('/api/state')).json()) as State
  expect(state.chainId).toBe(31337)
  const pool = state.vaults.find(
    (v) => v.state === 'SETTLED' && !v.personal && v.name === 'Rehearsal' && !v.up,
  )!
  expect(pool).toBeTruthy()
  const errors = track(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'English', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  mkdirSync('.coordination/shots', { recursive: true })
  for (const [name, path] of Object.entries({
    home: '/',
    discover: '/discover',
    studio: '/create',
    pool: '/pools/' + pool.address,
    activity: '/pools/' + pool.address + '/live',
    settlement: '/pools/' + pool.address + '/settlement',
    portfolio: '/portfolio',
    agents: '/agents',
  })) {
    await page.goto(path)
    await expect(page.locator('main h1').first().or(page.locator('main h2').first()).first()).toBeVisible()
    await expect(page.getByText('Local network', { exact: false }).first()).toBeAttached()
    await expect(page.locator('.env-strip')).toContainText('Local Anvil')
    if (name === 'activity') await expect(page.getByText(/Historical simulation at block/)).toBeVisible()
    if (name === 'settlement') {
      await expect(page.getByRole('region', { name: 'Historical payouts' })).toContainText('84 tUSDC')
      await expect(page.locator('main')).toContainText('840.00')
      await expect(page.locator('main')).toContainText('160.00')
      await expect(page.locator('main')).toContainText('40.00')
    }
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 500 ? 844 : 960 })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(110)
      if (name === 'home' && width < 500) {
        const scale = await page.locator('.range-scale').boundingBox()
        const nav = await page.locator('.bottom-nav').boundingBox()
        expect(scale!.y + scale!.height).toBeLessThanOrEqual(nav!.y)
      }
      const clipped = await page
        .locator('.pool-row,.tabs,.tl-reason')
        .evaluateAll((nodes) =>
          nodes.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className),
        )
      expect.soft(clipped, name + ' clipped at ' + width).toEqual([])
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect.soft(overflow, name + ' at ' + width).toBeLessThanOrEqual(0)
      if (['home', 'pool', 'discover', 'studio'].includes(name) || width === 390)
        await page.screenshot({
          path: '.coordination/shots/' + name + width + '.png',
          animations: 'disabled',
        })
    }
    if (name === 'home') {
      const field = page.getByLabel('Hypothetical return in percent').first()
      for (const n of [100, 80, 20, 0, -20, -50, -80, -100]) {
        await field.fill(String(n))
        const result = previewOutcome({
          total: 1000n * 1000000n,
          amount: 100n * 1000000n,
          feeBps: 2000n,
          lossBps: 2000n,
          collateral: 200n * 1000000n,
          returnBps: BigInt(n) * 100n,
        })
        await expect(page.locator('.mech-flow')).toContainText(String(result.claim / 1000000n) + '.00')
      }
      await page.getByRole('slider').first().press('Home')
      await expect(page.getByRole('slider').first()).toHaveValue('-100')
    }
  }
  const profit = state.vaults.find(
    (v) => v.state === 'SETTLED' && !v.personal && v.name === 'Rehearsal' && v.up,
  )!
  await page.goto('/pools/' + profit.address + '/settlement')
  await expect(page.getByRole('region', { name: 'Historical payouts' })).toContainText('116 tUSDC')
  await expect(page.locator('main')).toContainText('1,160.00')
  await page.setViewportSize({ width: 1280, height: 950 })
  await page.screenshot({ path: '.coordination/shots/payout1280.png', fullPage: true })
  expect(errors).toEqual([])
})
