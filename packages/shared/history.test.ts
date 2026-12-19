import assert from 'node:assert/strict'
import test from 'node:test'
import { creatorRecords, type HistoryVault } from './history.ts'
import type { Vault } from './types.ts'

const owner = '0xAb'
function vault(id: number, total: number, value: number, state: Vault['state'] = 'SETTLED') {
  return {
    address: `0x${id}` as const,
    owner,
    agentId: String(id % 2),
    version: `0x${id}` as const,
    name: 'Strategy ' + id,
    personal: false,
    state,
    total: String(total),
    value: String(value),
    dust: '0',
    lossPaid: String(Math.max(total - value, 0) / 5),
    totalFees: String(Math.max(value - total, 0) / 5),
    activity: [{ source: 'Chain', at: id, action: 'VaultCreated', reason:'Registration', hash: '0x01', status: 'Confirmed' }],
  } satisfies HistoryVault & Pick<Vault, 'name' | 'agentId' | 'version'>
}
test('creator includes losing versions, avoids replay, ignores claims and weights exact principal', () => {
  const rounds = [
    vault(1, 100, 200),
    vault(2, 1000, 800),
    vault(3, 500, 500),
    vault(4, 100, 100, 'CANCELLED'),
    vault(5, 1, 1, 'FUNDING'),
    vault(6, 20, 20, 'ACTIVE'),
  ]
  const first = rounds[0]
  const renamed = { ...first, name: 'Renamed', claimed: true }
  const r = creatorRecords([
    ...rounds,
    renamed,
    { ...first, owner: '0xbb', address: '0xaa', personal: true },
  ])['0xab']!
  assert.deepEqual(
    [r.created, r.settled, r.wins, r.losses, r.flat, r.cancelled, r.funding, r.active],
    [6, 3, 1, 1, 1, 1, 1, 1],
  )
  assert.deepEqual([r.participantNet, r.principal, r.fees, r.paid, r.net], ['-80', '1600', '20', '40', '-20'])
  assert.equal(r.best?.address, '0x1')
  assert.equal(r.worst?.address, '0x2')
  assert.equal(r.firstAt, 1)
  assert.equal(creatorRecords(rounds)['0xab']?.participantNet, r.participantNet)
})
test('absence, incomplete evidence, personal vaults and simulations are distinct', () => {
  const v = vault(1, 100, 100)
  const fresh = creatorRecords([{ ...v, personal: true }])['0xab']!
  assert.equal(fresh.settled, 0)
  assert.equal(fresh.best, null)
  assert.equal(fresh.participantNet, null)
  for (const partial of [
    { dust: null },
    { activity: [] },
    { activity: v.activity.map((a) => ({ ...a, source: 'Scenario' as const })) },
  ]) {
    assert.equal(creatorRecords([{ ...v, ...partial }])['0xab'], null)
  }
})
