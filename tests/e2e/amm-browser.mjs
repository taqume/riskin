// Exercise the V3 or V4 API after the Python test, without a browser wallet or any stored token.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const baseURL = 'http://127.0.0.1:14187'
const state = await (await fetch(baseURL + '/api/state')).json()
assert.equal(state.chainId, 31337)
assert.ok(state.amm)
const b = await chromium.launch()
try {
  for (const [width, height] of [
    [1440, 900],
    [1920, 1080],
    [390, 844],
  ]) {
    const p = await b.newPage({
      baseURL,
      viewport: { width, height },
      colorScheme: width === 1440 ? 'light' : 'dark',
    })
    p.setDefaultTimeout(8000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.name))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.type())
    })
    async function capture(name) {
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await p.evaluate(() => document.fonts.ready)
      await p.screenshot({ animations:'disabled', path: '.coordination/' + name + width + '.png' })
    }
    await p.goto('/')
    await p.locator('.mech-flow strong').filter({ hasText: '84,00' }).waitFor()
    await p.getByLabel('Varsayımsal getiri yüzdesi').fill('20')
    await p.locator('.mech-flow strong').filter({ hasText: '116,00' }).waitFor()
    await p.goto('/create')
    await p.getByRole('button', { name: /Agentını bağla/ }).click()
    await p.getByRole('heading', { name: 'Agentını bağla', exact: true }).waitFor()
    await capture('connect')
    await p.goto('/discover?tab=agents')
    const card = p.locator('.agent-card').filter({ hasText: 'External integration' }).first()
    await card.waitFor()
    await capture('registry')
    await card.click()
    await p.locator('main h1').waitFor()
    if (state.liquidity) await p.locator('main .asset-line').filter({hasText:'Uniswap V2 Core'}).first().waitFor()
    const personal = state.vaults.find(v=>v.personal && v.external)
    const trade = personal.activity.find(a=>a.source==='External' && a.status==='Confirmed')
    assert.ok(trade?.hash)
    await p.locator('.tl [title^="'+trade.hash+'"]').first().waitFor()
    await capture('personal')
    const pool = state.vaults.find((v) => !v.personal)
    await p.goto('/pools/' + pool.address + '/settlement')
    await p.locator('main h1').waitFor()
    await capture('settlement')
    assert.deepEqual(errors, [])
    console.log('Browser verified', width)
    await p.close()
  }
} finally {
  await b.close()
}
