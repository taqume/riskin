import { freeTierKey } from '../apps/worker/gemini-config.ts'
import { apple, geminiModels, geminiProbe, type Provider } from '../apps/worker/providers.ts'
import { decode, validateSnapshot } from '../apps/worker/model.ts'
const at = Math.floor(Date.now() / 1000)
const data = validateSnapshot(
  {
    source: 'Controlled schedule v1',
    market: 'tMON-tUSDC',
    at,
    snapshotId: 'probe',
    closes: [2, 1, 0].map((n) => ({ at: Math.floor(at / 60) * 60 - n * 60, price: '1' })),
    cash: '100',
    base: '10',
    maxBuy: '10',
    maxSell: '5',
    remainingBudget: '10',
  },
  at,
)
const cases = [
  ['Wait for a price drop. If prices are flat, choose WAIT for the next observation.', '10', 'WAIT', 0n],
  ['Buy 10 tUSDC of tMON on a flat price.', '0', 'BUY', 10000000n],
  ['Sell 5 tMON when prices have stayed flat for three closes.', '10', 'SELL', 5000000000000000000n],
] as const

async function compare(provider: Provider) {
  let matched = 0
  for (const [goal, base, expected, size] of cases) {
    const start = Date.now()
    try {
      const result = decode(await provider.decide(goal, { ...data, base }))
      const match = !result.conflict && result.action === expected && result.atomic === size
      if (match) matched++
      console.log(provider.id, {
        expected,
        actual: result.action,
        atomic: String(result.atomic),
        match,
        ms: Date.now() - start,
      })
    } catch (error) {
      const status =
        error instanceof Error && /^Gemini unavailable \(HTTP [0-9]{3}\)$/.test(error.message)
          ? error.message
          : 'Unavailable or invalid response.'
      console.error(
        provider.id,
        error instanceof Error && error.name === 'TimeoutError' ? 'Timeout' : status,
        Date.now() - start,
        'ms. Stopped without retry.',
      )
      process.exitCode = 1
      return
    }
  }
  console.log(provider.id, matched + '/' + cases.length + ' exact matches')
  if (matched !== cases.length) process.exitCode = 1
}

console.log('Controlled test inputs only. No wallet or transaction.')
await compare(apple)
if (process.argv.includes('--compare')) {
  const key = freeTierKey()
  if (!key) {
    console.error('Gemini skipped. Confirm a non-billing Free Tier project and configure the key locally.')
    process.exitCode = 1
  } else {
    for (const model of geminiModels) {
      if (process.argv.includes('--flash-only') && model !== 'gemini-3.8-flash') continue
      if (model === 'gemini-3.1-flash-lite' && !process.argv.includes('--include-3.1')) continue
      await compare(geminiProbe(key, fetch, model))
    }
  }
}
