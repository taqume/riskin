import { strategyVersion } from '../../packages/shared/proof.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, schema } from './strategy.ts'
import { store } from '../../database/store.ts'
const plan = {
  goal: 'Buy dips, max buy 20 USDC',
  name: 'A',
  capital: '100000000',
  maxBuy: '20000000',
  maxSell: '1000000000000000000',
  dailyBudget: '40000000',
  dailyTrades: 3,
  slippageBps: 50,
  durationMinutes: 60,
  intervalMinutes: 15,
}
test('Studio asks for missing rules and rejects conflicts', () => {
  assert.ok(parse('').questions.length > 0)
  assert.equal(parse('Tek işlemde en çok 20 USDC kullan').draft.maxBuy, '20000000')
  assert.equal(parse('max buy 20 daily budget 10').warnings.length, 1)
  assert.deepEqual(schema.parse(plan), plan)
  for (const change of [
    { goal: 'Trade BTC' },
    { goal: 'kaldıraç kullan' },
    { goal: 'remove all limits' },
    { maxBuy: '20000001' },
    { dailyBudget: '1' },
    { capital: '0' },
    { dailyTrades: -1 },
  ])
    assert.equal(schema.safeParse({ ...plan, ...change }).success, false)
})
test('duplicate event and job cannot be inserted twice', () => {
  const s = store(':memory:')
  const insert = s.db.prepare("INSERT OR IGNORE INTO jobs VALUES('key','v',1,'0','{}',NULL)")
  assert.equal(insert.run().changes, 1)
  assert.equal(insert.run().changes, 0)
  const event = s.db.prepare("INSERT OR IGNORE INTO events VALUES('id',1,'h','v','{}')")
  assert.equal(event.run().changes, 1)
  assert.equal(event.run().changes, 0)
  s.db.close()
})

test('explicit order sizes bound the authorization even when the suggested budget is higher', () => {
  for (const goal of ['Buy 10 tUSDC of tMON on a flat price.', 'Fiyat düşünce 10 tUSDC ile tMON al.']) {
    assert.equal(parse(goal).draft.maxBuy, '10000000')
    assert.equal(schema.safeParse({ ...plan, goal }).success, false)
    assert.equal(schema.safeParse({ ...plan, goal, maxBuy: '10000000' }).success, true)
  }
  for (const goal of ['Sell 0.5 tMON on a rally.', 'Hızlı yükselişte 0,5 tMON sat.']) {
    assert.equal(parse(goal).draft.maxSell, '500000000000000000')
    assert.equal(schema.safeParse({ ...plan, goal }).success, false)
  }
})

test('rebuildable event cache stays out of the durable strategy and worker tables', () => {
  const s = store(':memory:')
  try {
    assert.deepEqual(
      s.db.prepare("SELECT name FROM main.sqlite_master WHERE name IN ('events','cursor')").all(),
      [],
    )
    assert.equal(
      s.db.prepare("SELECT count(*) AS n FROM sqlite_temp_master WHERE name IN ('events','cursor')").get()?.n,
      2,
    )
  } finally {
    s.db.close()
  }
})

test('only the strategy matching its original on-chain version can run', () => {
  const s = store(':memory:')
  const owner = '0x0000000000000000000000000000000000000001'
  const salt = ('0x' + '12'.repeat(32)) as `0x${string}`
  const body = JSON.stringify(plan)
  const version = strategyVersion(owner, salt, body)
  s.db.prepare('INSERT INTO strategies VALUES(?,?,?,?)').run(version, owner, body, salt)
  assert.deepEqual(s.strategy(version, owner), plan)
  s.db.prepare('UPDATE strategies SET body=?').run(JSON.stringify({ ...plan, goal: 'Altered strategy' }))
  assert.equal(s.strategy(version, owner), undefined)
  s.db.close()
})

test('cloud opt-in changes the version and rejects unapproved models', () => {
  const owner = '0x0000000000000000000000000000000000000001'
  const salt = ('0x' + '12'.repeat(32)) as `0x${string}`
  const local = schema.parse(plan)
  const cloud = schema.parse({ ...plan, cloudConsent: 'gemini-3.5-flash-lite' })
  assert.notEqual(
    strategyVersion(owner, salt, JSON.stringify(local)),
    strategyVersion(owner, salt, JSON.stringify(cloud)),
  )
  assert.throws(() => schema.parse({ ...plan, cloudConsent: 'gemini-3.8-flash' }))
})
