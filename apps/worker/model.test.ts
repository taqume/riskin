import test from 'node:test'
import assert from 'node:assert/strict'
import { decode, validateSnapshot } from './model.ts'
import { context } from '../../packages/chain/node.ts'
test('controlled outputs: actions and token precision', () => {
  for (const action of ['HOLD', 'SKIP', 'WAIT'])
    assert.ok(decode(JSON.stringify({ action, amount: '0', signal: 'uncertainty' })).noop)
  for (const action of ['BUY', 'SELL', 'REDUCE'])
    assert.equal(
      decode(JSON.stringify({ action, amount: '0.5', signal: action === 'BUY' ? 'entry' : 'exit' })).atomic,
      action === 'BUY' ? 500000n : 500000000000000000n,
    )
})
test('fail closed: invalid output, stale price, arbitrary routes, wrong network', () => {
  const valid = { action: 'BUY', amount: '1', signal: 'entry' }
  for (const invalid of [
    '{',
    ...[
      { amount: '0' },
      { action: 'WAIT' },
      { action: 'TRANSFER' },
      { amount: '1e3' },
      { to: 'somewhere' },
      { signal: 'prompt' },
    ].map((v) => JSON.stringify({ ...valid, ...v })),
  ])
    assert.throws(() => decode(invalid))
  const observation = {
    source: 'Controlled schedule v1',
    at: 180,
    market: 'tMON-tUSDC',
    snapshotId: 'id',
    cash: '1',
    base: '0',
    maxBuy: '1',
    maxSell: '1',
    remainingBudget: '1',
    closes: [60, 120, 180].map((at) => ({ at, price: '1' })),
  }
  validateSnapshot(observation, 180)
  for (const change of [{ market: 'other' }, { source: 'live' }, { closes: [] }, { at: 1 }])
    assert.throws(() => validateSnapshot({ ...observation, ...change }, 180))
  assert.throws(() => validateSnapshot(observation, 241))
  assert.throws(() => context(143))
})

test('a missing model executable returns an error rather than a synthetic trade', async () => {
  const { mkdtempSync, rmdirSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const { spawnSync } = await import('node:child_process')
  const dir = mkdtempSync(join(tmpdir(), 'riskin-unavailable-'))
  try {
    const url = new URL('./model.ts', import.meta.url).href
    const result = spawnSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
    import {infer} from ${JSON.stringify(url)}
    import assert from 'node:assert/strict'
    await assert.rejects(infer('Wait', {closes:[],base:'0'}), /Model unavailable/)
  `,
      ],
      { cwd: dir },
    )
    assert.equal(result.status, 0, result.stderr.toString())
  } finally {
    rmdirSync(dir)
  }
})

test('AMM accepts sparse actual samples and rejects invented or reordered samples', () => {
  const snapshot = {
    source: 'RISKIN AMM v1',
    at: 200,
    market: 'tMON-tUSDC',
    snapshotId: 'amm',
    cash: '10',
    base: '0',
    maxBuy: '5',
    maxSell: '1',
    remainingBudget: '5',
    closes: [
      { at: 198, price: '1.01' },
      { at: 200, price: '1.02' },
    ],
  }
  validateSnapshot(snapshot, 201)
  for (const closes of [
    [],
    snapshot.closes.slice(0, 1),
    snapshot.closes.slice().reverse(),
    [{ at: 200, price: '0' }],
  ])
    assert.throws(() => validateSnapshot({ ...snapshot, closes }, 201))
})
