import { test, expect } from '@playwright/test'
import { type Address, type Abi, parseEventLogs, keccak256, toHex } from 'viem'
import { rpc, manifest, signer, confirmed } from '../../packages/chain/node.ts'
import { FactoryAbi, TestAssetAbi, VaultAbi } from '../../packages/chain/abi.ts'
import { connectUI, receipt, track, wallet } from './wallet.ts'

for (const lang of ['en', 'tr'] as const)
  test(lang + ' mobile wallet: approve, join, independent closure, claim and reload', async ({ page }) => {
    const tr = lang === 'tr'
    const errors = track(page)
    await page.setViewportSize({ width: 390, height: 844 })
    const { account, calls } = await wallet(page, 7, { language: lang })
    const { factory, usdc } = await manifest()
    const leader = await signer(2),
      participant = await signer(7),
      other = await signer(4),
      worker = await signer(1)
    async function send(
      who: typeof leader,
      address: Address,
      abi: Abi,
      functionName: string,
      args: unknown[] = [],
    ) {
      const { request } = await rpc.simulateContract({
        account: who.account,
        address,
        abi,
        functionName,
        args,
      })
      return confirmed(await who.wallet.writeContract(request))
    }
    const balance = () =>
      rpc.readContract({ address: usdc, abi: TestAssetAbi, functionName: 'balanceOf', args: [account] })
    await rpc.request({ method: 'evm_mine' } as never)
    const now = (await rpc.getBlock()).timestamp
    const version = keccak256(toHex('Browser rehearsal ' + now))
    const created = (r: Awaited<ReturnType<typeof send>>) =>
      parseEventLogs({ abi: FactoryAbi, logs: r.logs, eventName: 'VaultCreated' })[0].args.vault
    for (const who of [leader, participant, other]) await send(who, factory, FactoryAbi, 'faucet')
    const source = created(
      await send(leader, factory, FactoryAbi, 'create', [
        'Browser rehearsal',
        version,
        {
          maxBuy: 400000000n,
          maxSell: 400n * 10n ** 18n,
          dailyBudget: 400000000n,
          dailyTrades: 3n,
          slippageBps: 50n,
        },
        now + 900n,
        0n,
      ]),
    )
    await send(leader, usdc, TestAssetAbi, 'approve', [factory, 200000000n])
    const terms = {
      startsAt: now + 300n,
      endsAt: now + 480n,
      minTotal: 300000000n,
      maxTotal: 1000000000n,
      minWallet: 25000000n,
      maxWallet: 900000000n,
      collateral: 200000000n,
      lossBps: 2000n,
      feeBps: 2000n,
      feeCapBps: 3000n,
      up: false,
    }
    const v = created(await send(leader, factory, FactoryAbi, 'publish', [source, terms]))
    await send(other, usdc, TestAssetAbi, 'approve', [v, 900000000n])
    await send(other, v, VaultAbi, 'join', [900000000n])
    const before = await balance()
    await page.goto('/pools/' + v)
    await connectUI(page, lang)
    const history = page.getByRole('region', { name: tr ? 'Lider geçmişi' : 'Creator track record' })
    await expect(history).toBeVisible()
    await expect(history).toContainText(tr ? '1 kârlı' : '1 profitable')
    await expect(history).toContainText(tr ? 'zararlı' : 'loss-making')
    await history.locator('summary').click()
    await expect(history).toContainText(tr ? 'En kötü dönem' : 'Worst round')
    await expect(history.locator('a[href$="/settlement"]')).toHaveCount(2)
    await expect(page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).resolves.toBe(0)
    await history.locator('summary').click()
    await page
      .getByRole('textbox', { name: tr ? /Tutar/ : /amount/i })
      .first()
      .fill('100')
    await expect(
      page
        .locator('.sim-result')
        .getByText(tr ? '84,00' : '84.00', { exact: false })
        .first(),
    ).toBeVisible()
    await page.getByRole('checkbox').first().check()
    if (tr) {
      await page.getByText('Hesap dökümü ve kapasite').click()
      await expect(page.getByRole('table', { name: 'Örnek hak ediş dökümü' })).toContainText('84,00')
      await expect(page.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).resolves.toBe(0)
      await page.getByText('Hesap dökümü ve kapasite').click()
      await expect(page.locator('.join-terms').first()).toContainText('Sabit parite')
      await expect(page.locator('.join-terms').first()).toContainText('en çok 200 tUSDC')
      await page
        .locator('#join-h')
        .evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }))
      await page.evaluate(() => window.scrollBy(0, -88))
      await page.screenshot({ path: '.coordination/shots/tr-join390.png', animations: 'disabled' })
      await page.getByText('Sabit koşullar ve yetkiler').click()
      await expect(page.getByText('Yasak işlemler')).toBeVisible()
      await page.getByText('Sabit koşullar ve yetkiler').click()
    }
    const field = page.getByRole('textbox', { name: tr ? /Tutar/ : /amount/i }).first()
    await field.fill('99,999999')
    await expect(page.getByRole('checkbox').first()).not.toBeChecked({ timeout: 1500 })
    await expect(
      page.getByRole('button', { name: tr ? /Onayla ve katıl/ : /Approve & join/i }),
    ).toBeDisabled()
    await field.fill('100')
    await page.getByRole('checkbox').first().check()
    await page.getByRole('button', { name: tr ? /Onayla ve katıl/ : /Approve & join/i }).click()
    await receipt(page, lang)
    expect(calls.filter((x) => x === 'eth_sendTransaction')).toHaveLength(2)
    expect(await balance()).toBe(before - 100000000n)
    const advance = async (n: bigint) =>
      rpc.request({ method: 'evm_setNextBlockTimestamp', params: [Number(n)] } as never)
    await advance(terms.startsAt)
    await rpc.request({ method: 'evm_mine' } as never)
    await send(other, v, VaultAbi, 'activate')
    await send(worker, v, VaultAbi, 'executeSwap', [
      true,
      400000000n,
      400n * 10n ** 18n,
      terms.startsAt + 90n,
      0n,
      version,
    ])
    await advance(terms.endsAt)
    await rpc.request({ method: 'evm_mine' } as never)
    await send(other, v, VaultAbi, 'close')
    await page.goto('/pools/' + v + '/settlement')
    await connectUI(page, lang)
    await page
      .getByRole('button', { name: tr ? /^Al$/ : /^Claim( |$)/i })
      .first()
      .click()
    await receipt(page, lang)
    expect(await balance()).toBe(before - 16000000n)
    await page.reload()
    await connectUI(page, lang)
    await expect(page.getByText(tr ? /Zaten alındı|Alındı/ : /claimed|paid/i).first()).toBeVisible()
    expect(errors).toEqual([])
  })
