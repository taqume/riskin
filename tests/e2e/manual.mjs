import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const browser = await chromium.launch()
try {
  for (const approved of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.name))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.type())
    })
    const from = '0x' + '1'.repeat(40),
      to = '0x' + '2'.repeat(40),
      hash = '0x' + 'a'.repeat(64)
    const order = {
      id: 'demo',
      from,
      to,
      expires: Date.now() + 45000,
      amount: '10 tUSDC',
      label: 'tMON al',
      minimum: '10 tMON',
      data: '0xaaaa',
    }
    let result
    await page.route('http://127.0.0.1:8792/**', async (route) => {
      if (route.request().method() === 'GET') return route.continue()
      const path = new URL(route.request().url()).pathname
      if (path === '/poll')
        return route.fulfill({ json: { order: result ? undefined : order, account: from } })
      assert.equal(route.request().postDataJSON().id, order.id)
      if (path === '/take') return route.fulfill({ json: order })
      result = path
      if (path === '/sent') assert.equal(route.request().postDataJSON().hash, hash)
      return route.fulfill({ json: {} })
    })
    await page.addInitScript(
      ({ from, approved, hash }) => {
        window.ethereum = {
          isMetaMask: true,
          request: async ({ method, params }) => {
            if (method === 'eth_chainId') return '0x279f'
            if (method === 'eth_sendTransaction') {
              window.sent = params[0]
              if (!approved) throw { code: 4001 }
              return hash
            }
            return [from]
          },
        }
      },
      { from, approved, hash },
    )
    page.setDefaultTimeout(5000)
    await page.goto('http://127.0.0.1:8792/')
    await page.getByText(/En az 10 tMON/).waitFor()
    await page.locator('#connect').click()
    assert.ok(!(await page.evaluate(() => window.sent)))
    await page.locator('#sign').click()
    await page.getByText(approved ? /Gönderildi/ : /imzalanmadı/).waitFor()
    assert.equal(result, approved ? '/sent' : '/decline')
    assert.deepEqual(await page.evaluate(() => window.sent), {
      chainId: '0x279f',
      from,
      to,
      value: '0x0',
      data: '0xaaaa',
    })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0)
    assert.deepEqual(errors, [])
    console.log(approved ? 'Mock signature' : 'Mock rejection', 'passed')
    await page.close()
  }
} finally {
  await browser.close()
}
