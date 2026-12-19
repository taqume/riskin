import assert from 'node:assert/strict'
import { store } from '../../database/store.ts'
import { sync } from '../../apps/api/indexer.ts'
import { readFileSync } from 'node:fs'
import { manifest, chain, rpc } from '../../packages/chain/node.ts'
import { snapshot } from '../../packages/chain/read.ts'
assert.equal(chain.id, 31337)
const m = await manifest()
const cache = store(':memory:')
const count = () => Number(cache.db.prepare('SELECT count(*) as n FROM events').get()?.n)
const height = await sync(m, cache)
const total = count()
assert.ok(total > 0)
await sync(m, cache)
assert.equal(count(), total)
// Pin the seed evidence so later wallet rehearsals cannot change this cohort.
const seed = JSON.parse(readFileSync('.runtime/demo-' + m.factory + '.json', 'utf8'))
assert.equal(seed.complete, true)
const { blockNumber } = await rpc.getTransactionReceipt({
  hash: seed.evidence[1].leader.hash,
})
assert.ok(blockNumber <= height)
const seeded = await snapshot(m, cache, undefined, blockNumber)
const results = seeded.vaults.filter((v) => v.name === 'Rehearsal' && !v.personal)
assert.deepEqual(
  results.map((v) => [v.value, v.netReturnBps, v.totalFees, v.bondReturn, v.dust]),
  [
    ['800000000', -1600, '0', '160000000', '0'],
    ['1200000000', 1600, '40000000', '200000000', '0'],
  ],
)
const record = seeded.creators[results[0].owner.toLowerCase()]!
assert.equal(record.settled, 2)
assert.deepEqual(
  [record.wins, record.losses, record.principal, record.participantNet, record.fees, record.paid, record.net],
  [1, 1, '2000000000', '0', '40000000', '40000000', '0'],
)
assert.equal(record.worst?.address, results[0].address)
assert.equal(record.best?.address, results[1].address)
// Corrupt only the in-memory cursor, then re-read the canonical range from Anvil.
cache.db.prepare("UPDATE cursor SET hash='stale' WHERE height=?").run(height)
cache.db.prepare("INSERT INTO events VALUES('stale',?,'fork','unknown','{}')").run(height)
await sync(m, cache)
assert.equal(count(), total)
assert.equal(cache.db.prepare("SELECT * FROM events WHERE id='stale'").get(), undefined)
assert.deepEqual(
  (await snapshot(m, cache, undefined, blockNumber)).creators[results[0].owner.toLowerCase()],
  record,
)
console.log('Canonical reads, replay and cursor repair verified on Anvil', total, 'events')
cache.db.close()
