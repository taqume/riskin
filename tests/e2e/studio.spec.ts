import { test, expect, type Page } from '@playwright/test'
import { connectUI, receipt, track, wallet } from './wallet.ts'
import { rpc, manifest } from '../../packages/chain/node.ts'
import { TestAssetAbi } from '../../packages/chain/abi.ts'
import { details } from '../../packages/chain/read.ts'
import type { Address } from 'viem'
async function walletMenu(page: Page, lang: 'en' | 'tr' = 'en') {
  await connectUI(page, lang)
  await page.locator('header [aria-haspopup="dialog"]').click()
  return page.getByRole('button', { name: lang === 'tr' ? /2\.000 test tUSDC al/ : /Get 2,000/ })
}
test('wrong network and rejected signature cannot move funds', async ({ page }) => {
  const options = { chainId: 143, reject: true }
  const { calls, account } = await wallet(page, 8, options)
  const { usdc } = await manifest()
  const balance = () =>
    rpc.readContract({ address: usdc, abi: TestAssetAbi, functionName: 'balanceOf', args: [account] })
  const before = await balance()
  await page.goto('/discover')
  await expect(await walletMenu(page)).toBeDisabled()
  expect(calls).not.toContain('eth_sendTransaction')
  options.chainId = 31337
  await page.reload()
  await (await walletMenu(page)).click()
  await expect(page.getByRole('dialog')).toContainText(/rejected/i)
  expect(await balance()).toBe(before)
})
for (const lang of ['en', 'tr'] as const)
  test(
    lang +
      ' Studio validates, registers, approves and funds a personal vault, publishes and admits another wallet',
    async ({ page, browser }) => {
      const errors = track(page)
      const tr = lang === 'tr'
      const text = (en: string, turkish: string) => (tr ? turkish : en)
      const { account, calls } = await wallet(page, 8, { language: lang })
      await page.goto('/create')
      await (await walletMenu(page, lang)).click()
      await receipt(page, lang)
      const cloud = page.getByRole('checkbox', { name: /Gemini 3.5 Flash-Lite/ })
      const enabled = (await (await page.request.get('/api/state')).json()).geminiEnabled
      if (enabled) {
        await expect(cloud).not.toBeChecked()
        if (tr) await cloud.check()
      }
      await page.getByLabel(text('Agent name', 'Agent adı')).fill('E2E Wave')
      await page
        .getByLabel(text('Goal and style', 'Stratejin'))
        .fill(
          text(
            'Buy on a dip. Use at most 20 USDC per trade.',
            'Fiyat düştüğünde al. Tek işlemde en çok 20 tUSDC kullan.',
          ),
        )
      await page.getByRole('button', { name: text('Analyze description', 'Sınırları çıkar') }).click()
      await expect(page.getByLabel(text('Max buy per trade', 'Tek alım sınırı'))).toHaveValue('20')
      for (const [label, value] of Object.entries({
        [text('Capital to deposit', 'Başlangıç tutarı')]: '100',
        [text('Daily buy budget', 'Günlük alım bütçesi')]: '10',
        [text('Max sell per trade', 'Tek satış sınırı')]: '20',
        [text('Trades per day', 'Günlük işlem sayısı')]: '4',
        [text('Max slippage', 'Azami fiyat kayması')]: text('0.5', '0,5'),
        [text('Authorization period', 'Yetki süresi')]: '60',
      }))
        await page.getByRole('textbox', { name: label }).fill(value)
      await page.getByRole('button', { name: text('15 min', '15 dk'), exact: true }).click()
      await page.getByRole('button', { name: text('Review permissions', 'Yetkileri incele') }).click()
      await expect(
        page.getByRole('button', { name: text('Sign & create agent', 'İmzala ve agentı oluştur') }),
      ).toHaveCount(0)
      await page.getByRole('textbox', { name: text('Daily buy budget', 'Günlük alım bütçesi') }).fill('40')
      await page.getByRole('button', { name: text('Review permissions', 'Yetkileri incele') }).click()
      await expect(page.getByRole('heading', { name: 'E2E Wave', exact: true })).toBeVisible()
      await expect(
        page.getByText(tr && enabled ? 'Gemini 3.5 Flash-Lite' : 'Apple Foundation Models', { exact: true }),
      ).toBeVisible()
      if (tr) await page.screenshot({ path: '.coordination/shots/tr-review.png', animations: 'disabled' })
      await page.getByRole('checkbox').check()
      await page
        .getByRole('button', { name: text('Sign & create agent', 'İmzala ve agentı oluştur') })
        .click()
      await receipt(page, lang)
      await page.getByRole('button', { name: text('Approve & deposit', 'Onayla ve yatır') }).click()
      await receipt(page, lang)
      const address = (await page
        .getByRole('link', { name: text('Open agent', 'Agentı aç') })
        .getAttribute('href'))!
        .split('/')
        .pop() as Address
      const result = await details(address, await rpc.getBlockNumber())
      expect(result.a.owner).toBe(account)
      expect(result.a.rules.maxBuy).toBe(20000000n)
      expect(result.l.cash).toBe(100000000n)
      expect(calls.filter((x) => x === 'eth_sendTransaction')).toHaveLength(4)
      await page.getByRole('link', { name: text('Open agent', 'Agentı aç') }).click()
      await page.getByRole('button', { name: tr ? 'Agentı başlat' : /^Resume$|^Start agent$/ }).click()
      await receipt(page, lang)
      await page.getByRole('button', { name: text('Pause agent', 'Agentı duraklat') }).click()
      await receipt(page, lang)
      await page.getByRole('button', { name: text('Revoke', 'Yetkiyi kaldır'), exact: true }).click()
      await receipt(page, lang)
      await expect(
        page.getByRole('heading', { name: text('Revoked permissions', 'İşlem yetkisi · Yetki kaldırıldı') }),
      ).toBeVisible({ timeout: 2500 })
      await expect(
        page.getByRole('heading', { name: text('Active permissions', 'İşlem yetkisi · Aktif') }),
      ).toHaveCount(0)
      await expect(page.getByText(/Waiting \(WAIT\)/)).toHaveCount(0)
      await page
        .getByRole('link', { name: text('Publish pool', 'Havuz yayınla') })
        .first()
        .click()
      const bond = page.getByRole('textbox', { name: text('Collateral to lock', 'Kilitlenecek teminat') })
      const cap = page.getByRole('textbox', { name: text('Maximum pool capacity', 'Azami havuz kapasitesi') })
      const loss = page.getByRole('textbox', { name: text('Loss share covered', 'Karşılanan zarar payı') })
      const beforePublish = calls.filter((x) => x === 'eth_sendTransaction').length
      const submit = page.getByRole('button', {
        name: tr ? 'Onayla ve teminatı kilitle' : /Approve & lock collateral/,
      })
      await expect(bond).toHaveValue('200')
      await loss.fill('10')
      await expect(
        page.getByText(text('Fee is above the loss share.', 'Ücret zarar payından yüksek.')),
      ).toBeVisible()
      await expect(submit).toBeDisabled()
      await expect(bond).toHaveValue('200')
      await loss.fill('20')
      await cap.fill('1000.000001')
      await expect(
        page.getByText(text('Required minimum', 'Gereken en az teminat')).locator('..'),
      ).toContainText(text('200.000001', '200,000001'))
      await expect(submit).toBeDisabled()
      await cap.fill('1000')
      await bond.fill('199.999999')
      await expect(submit).toBeDisabled()
      await page.getByRole('button', { name: text('Use minimum', 'En azı kullan') }).click()
      await expect(bond).toHaveValue('200')
      expect(calls.filter((x) => x === 'eth_sendTransaction')).toHaveLength(beforePublish)
      if (tr) {
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.screenshot({ path: '.coordination/shots/v2-publish.png', animations: 'disabled' })
        await page.setViewportSize({ width: 360, height: 820 })
        await expect(page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).resolves.toBe(0)
        await page.screenshot({ path: '.coordination/shots/v2-publish360.png', animations: 'disabled' })
        await page.setViewportSize({ width: 1280, height: 900 })
      }
      await page.getByRole('checkbox').check()
      await page
        .getByRole('button', { name: tr ? 'Onayla ve teminatı kilitle' : /Approve & lock collateral/ })
        .click()
      await receipt(page, lang)
      await expect(page).toHaveURL(/pools\/0x[0-9a-f]+$/i)
      const round = page.url().split('/').pop() as Address
      const roundInfo = await details(round, await rpc.getBlockNumber())
      expect(roundInfo.personal).toBe(false)
      expect(roundInfo.a.version).toBe(result.a.version)
      expect(roundInfo.t.collateral).toBe(200000000n)
      expect((await details(address, await rpc.getBlockNumber())).l.cash).toBe(100000000n)
      const second = await browser.newPage({ viewport: { width: 360, height: 800 } })
      const secondErrors = track(second)
      await wallet(second, 3, { language: lang })
      await second.goto(page.url())
      await (await walletMenu(second, lang)).click()
      await receipt(second, lang)
      await expect(second.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).resolves.toBe(0)
      await second.getByRole('checkbox').check()
      await second.getByRole('button', { name: tr ? 'Onayla ve katıl' : /Approve & join/ }).click()
      await receipt(second, lang)
      expect((await details(round, await rpc.getBlockNumber())).l.total).toBe(100000000n)
      await second.getByRole('button', { name: text('Cancel before start', 'Başlamadan iptal et') }).click()
      await receipt(second, lang)
      expect((await details(round, await rpc.getBlockNumber())).l.total).toBe(0n)
      await second.close()
      expect(secondErrors).toEqual([])
      expect(errors).toEqual([])
    },
  )

test('TR keeps the pending transaction visible if the network changes before the receipt', async ({
  page,
}) => {
  const { calls } = await wallet(page, 7, { language: 'tr' })
  await page.goto('/')
  const mint = await walletMenu(page, 'tr')
  await page.evaluate(() => {
    const provider = (
      window as unknown as { ethereum: { request: (arg: { method: string }) => Promise<unknown> } }
    ).ethereum
    const request = provider.request
    let sent = false
    provider.request = async (arg) => {
      if (sent && arg.method === 'eth_chainId') return '0x279f'
      const result = await request(arg)
      if (arg.method === 'eth_sendTransaction') sent = true
      return result
    }
  })
  await mint.click()
  await expect(page.getByRole('dialog')).toContainText('Makbuz bekleniyor')
  await page.getByRole('dialog').getByRole('button', { name: 'Kapat', exact: true }).last().click()
  await page.reload()
  await expect(page.locator('.banner').filter({ hasText: 'Önceki işlemin' })).toBeVisible()
  expect(calls.filter((x) => x === 'eth_sendTransaction')).toHaveLength(1)
})
