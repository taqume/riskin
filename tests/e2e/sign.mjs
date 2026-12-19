import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const url = 'http://127.0.0.1:8791'
const browser = await chromium.launch()
try {
  for (const mode of ['missing', 'wrong', 'rejected', 'success', 'pending']) {
    const page = await browser.newPage({ viewport: { width: mode === 'success' ? 1200 : 360, height: 880 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.name))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.type())
    })
    const account = '0x' + '1'.repeat(40),
      executor = '0x' + '2'.repeat(40),
      hash = '0x' + '3'.repeat(64)
    let reserved = 0,
      cancelled = 0
    await page.route(url + '/**', async (route) => {
      const req = route.request()
      if (req.method() === 'GET') return route.continue()
      const endpoint = new URL(req.url()).pathname
      if (endpoint === '/state')
        return route.fulfill({
          json: {
            from: account,
            executor,
            cost: '1',
            digest: hash,
            quote: { nonce: 1, cost: '0.53' },
            pending: mode === 'pending' ? {} : undefined,
          },
        })
      if (endpoint === '/reserve') {
        reserved++
        return route.fulfill({ json: { data: '0xabcd' } })
      }
      if (endpoint === '/cancel') {
        cancelled++
        return route.fulfill({ json: { cancelled: true } })
      }
      assert.equal(endpoint, '/verify')
      return route.fulfill({ json: { done: { hash, factory: executor } } })
    })
    await page.addInitScript(
      ({ account, mode, hash }) => {
        if (mode === 'missing') return
        window.ethereum = {
          isMetaMask: true,
          request: async ({ method, params }) => {
            if (method === 'eth_chainId') return mode === 'wrong' ? '0x8f' : '0x279f'
            if (method === 'wallet_switchEthereumChain') throw { code: 4001 }
            if (method === 'eth_sendTransaction') {
              window.sent = params[0]
              if (mode === 'rejected') throw { code: 4001 }
              return hash
            }
            return [account]
          },
        }
      },
      { account, mode, hash },
    )
    await page.goto(url)
    page.setDefaultTimeout(3500)
    if (mode === 'pending') await page.locator('#recovery').waitFor()
    else await page.click('#connect')
    if (mode === 'success' || mode === 'rejected') {
      await page.locator('#sign').waitFor()
      assert.ok(await page.isDisabled('#send'))
      await page.check('#agree')
      await page.click('#send')
      if (mode === 'success') {
        await page.getByText(/Dağıtım doğrulandı/).waitFor()
        assert.deepEqual(await page.evaluate(() => window.sent), {
          chainId: '0x279f',
          from: account,
          value: '0x0',
          data: '0xabcd',
        })
      } else {
        await page.locator('#connect').waitFor()
        assert.equal(cancelled, 1)
      }
      assert.equal(reserved, 1)
    } else {
      assert.equal(reserved, 0)
      assert.ok(await page.isHidden('#send'))
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    console.log(mode, 'passed')
    await page.close()
  }
} finally {
  await browser.close()
}
