import { expect, type Page } from '@playwright/test'
import { rpc, chain, signer } from '../../packages/chain/node.ts'
import type { Address } from 'viem'

// Browser receives just an EIP-1193 transport. Anvil signs in its own process.
export async function wallet(
  page: Page,
  index: number,
  options: { chainId?: number; reject?: boolean; language?: 'tr' | 'en' } = {},
) {
  expect(chain.id).toBe(31337)
  expect(await rpc.getChainId()).toBe(31337)
  const { account } = await signer(index)
  if (options.language !== 'tr')
    await page.addInitScript(() => {
      if (!localStorage.getItem('riskin.language')) localStorage.setItem('riskin.language', 'en')
    })
  const calls: string[] = []
  await page.exposeFunction(
    'testRequest',
    async ({ method, params }: { method: string; params: unknown[] }) => {
      calls.push(method)
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [account]
      if (method === 'eth_chainId') return '0x' + (options.chainId ?? 31337).toString(16)
      if (
        !['eth_sendTransaction', 'eth_call', 'eth_getTransactionReceipt', 'eth_getBalance'].includes(method)
      )
        throw Error('Unexpected wallet method')
      if (method === 'eth_sendTransaction') {
        expect((params[0] as { from: Address }).from).toBe(account)
        if (options.reject) return 'rejected'
      }
      return rpc.request({ method, params } as never)
    },
  )
  await page.addInitScript(() => {
    const w = window as unknown as { testRequest: (p: unknown) => Promise<unknown>; ethereum: unknown }
    w.ethereum = {
      on() {},
      removeListener() {},
      request: async (p: unknown) => {
        const result = await w.testRequest(p)
        if (result === 'rejected') throw Object.assign(Error('User rejected'), { code: 4001 })
        return result
      },
    }
  })
  return { account, calls }
}
export function track(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 250))
  })
  return errors
}
export async function connectUI(page: Page, lang: 'en' | 'tr' = 'en') {
  await page
    .locator('header')
    .getByRole('button', { name: lang === 'tr' ? /^(Bağla|Cüzdanı bağla)$/ : /^Connect/ })
    .click()
  await expect(
    page
      .locator('header')
      .getByRole('button', { name: lang === 'tr' ? /^(Bağla|Cüzdanı bağla)$/ : /^Connect/ }),
  ).toHaveCount(0)
}
export async function receipt(page: Page, lang: 'en' | 'tr' = 'en') {
  const modal = page.getByRole('dialog')
  await expect(modal).toContainText(lang === 'tr' ? 'Makbuzlar doğrulandı' : 'Receipts confirmed', {
    timeout: 20000,
  })
  await modal
    .getByRole('button', { name: lang === 'tr' ? 'Kapat' : 'Close', exact: true })
    .last()
    .click()
}
