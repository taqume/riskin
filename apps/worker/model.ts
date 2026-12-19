import { execFile } from 'node:child_process'
import { z } from 'zod'
import { parseAmount } from '../../packages/shared/economy.ts'
export const observation = z.strictObject({
  source: z.literal('Controlled schedule v1'),
  market: z.literal('tMON-tUSDC'),
  at: z.number().int(),
  snapshotId: z.string().min(1),
  closes: z.array(z.strictObject({ at: z.number().int(), price: z.literal('1') })).length(3),
  cash: z.string(),
  base: z.string(),
  maxBuy: z.string(),
  maxSell: z.string(),
  remainingBudget: z.string(),
})
export type Observation = z.infer<typeof observation>
export function validateSnapshot(input: unknown, now: number) {
  const x = observation.parse(input)
  if (
    x.at > now ||
    now - x.at > 60 ||
    x.closes.some((c, i) => c.at !== Math.floor(x.at / 60) * 60 - (2 - i) * 60)
  )
    throw Error('Stale data')
  return x
}
const reasons = {
  entry: 'Entry fits the observed setup',
  exit: 'Reduce exposure to the test asset',
  limitedBudget: 'Remaining budget limits exposure',
  noSignal: 'No qualifying signal',
  uncertainty: 'Insufficient confidence in this observation',
}
const choice = z.strictObject({
  action: z.enum(['BUY', 'SELL', 'REDUCE', 'WAIT', 'HOLD', 'SKIP']),
  amount: z.string(),
  signal: z.enum(['entry', 'exit', 'limitedBudget', 'noSignal', 'uncertainty']),
})
export function decode(raw: string) {
  const { action, amount, signal } = choice.parse(JSON.parse(raw))
  const buy = action === 'BUY',
    noop = ['HOLD', 'WAIT', 'SKIP'].includes(action)
  const atomic = parseAmount(amount, buy ? 6 : 18)
  if (noop !== (atomic === 0n)) throw Error('Invalid amount')
  const conflict = (signal === 'entry' && !buy) || (signal === 'exit' && (noop || buy))
  return {
    action,
    buy,
    noop,
    atomic,
    conflict,
    reason: conflict ? 'Model signal conflicts with action' : reasons[signal],
  }
}
export function infer(goal: string, market: Observation) {
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      '.runtime/decision',
      [],
      {
        timeout: 25000,
        maxBuffer: 8192,
        env: { HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, LANG: process.env.LANG },
      },
      (err, stdout) => (err ? reject(Error('Model unavailable')) : resolve(stdout)),
    )
    child.stdin?.on('error', () => reject(Error('Model unavailable')))
    child.stdin?.end(modelInput(goal, market) + '\n')
  })
}

export function modelInput(goal: string, market: Observation) {
  const observation = {
    market: market.market,
    source: market.source,
    time: market.at,
    closes: market.closes,
    available: market.cash + ' tUSDC',
    maximumBuy: market.maxBuy + ' tUSDC',
    maximumSell: market.maxSell + ' tMON',
    remainingBuyBudget: market.remainingBudget + ' tUSDC',
  }
  const current =
    'The current position is exactly ' +
    market.base +
    ' tMON. Apply only the matching conditions in the strategy.'
  return JSON.stringify({ observation, strategy: goal, current })
}
