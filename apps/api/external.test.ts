import { createServer } from 'node:http'
import test from 'node:test'
import assert from 'node:assert/strict'
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts'
import { zeroAddress, type Hex } from 'viem'
import { store } from '../../database/store.ts'
import { external, decisionValid, nextDecision } from './external.ts'

test('vault owner proof, single-use snapshots, scoped queue, rotation and revocation', async (t) => {
  const owner = privateKeyToAccount(generatePrivateKey()),
    other = privateKeyToAccount(generatePrivateKey())
  const vault = zeroAddress
  const s = store(':memory:')
  const version = '0xabcdef' as Hex
  const m = {
    factory: other.address,
    chainId: 31337,
    executor: other.address,
    block: 1,
    commit: 'test',
    usdc: zeroAddress,
    mon: zeroAddress,
    abiVersion: 2,
    hash: version,
  }
  const context = {
    vault,
    owner: owner.address,
    name: 'Test',
    version,
    kind: 'algorithmic' as const,
    market: 'tMON/tUSDC',
    source: 'RISKIN AMM',
    liquidity: {pair:other.address,cash:'100',base:'100000000000000'},
    marketId: zeroAddress,
    agentId: 1n,
    price: 1000000n,
    nonce: 2n,
    state: 'ACTIVE' as const,
    at: 5n,
    block: 10n,
    startsAt: 3n,
    endsAt: 7n,
    cash: 10n,
    base: 0n,
    maxBuy: 10n,
    maxSell: 5n,
    dailyTrades: 1n,
    dailyBudget: 20n,
    slippageBps: 30n,
    remainingBudget: 20n,
    remainingTrades: 1n,
    quote: async () => 12n,
  }
  const server = createServer(async (req, res) => {
    await external(req, res, m, s, async () => context)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
    s.db.close()
  })
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw Error()
  const base = 'http://127.0.0.1:' + addr.port + '/api/v1/agents'
  const call = async (path: string, body?: unknown, token?: string, status = 200, which: Hex = vault) => {
    const r = await fetch(base + (path ? '/' + which + '/' + path : ''), {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    })
    assert.equal(r.status, status, path)
    return r.json()
  }
  const sign = async (action: string, who = owner) => {
    const { message, nonce } = await call('challenge', { action, kind: 'algorithmic' })
    return { nonce, signature: await who.signMessage({ message }) }
  }
  await call('manage', await sign('rotate', other), undefined, 403)
  const proof = await sign('rotate')
  const { token } = await call('manage', proof)
  await call('manage', proof, undefined, 401)
  assert.equal((await call('')).agents.length, 0)
  await call('context', undefined, token, 401, other.address)
  await call('context', undefined, '0'.repeat(64), 401)
  await call('heartbeat', {}, token)
  await call('manage', await sign('publish'))
  assert.equal((await call('')).agents[0].connected, true)
  s.db.exec('UPDATE agent_links SET heartbeat=heartbeat-91')
  assert.equal((await call('')).agents[0].connected, false)
  await call('heartbeat', {}, token)
  const { snapshotId } = await call('context', undefined, token)
  const order = {
    snapshotId,
    requestId: 'a',
    market: 'tMON/tUSDC',
    reason: 'test',
    action: 'BUY',
    amountInAtomic: '10',
  }
  await call('decisions', { ...order, to: other.address }, token, 400)
  await call('decisions', { ...order, amountInAtomic: '11' }, token, 422)
  context.liquidity.cash = '99'
  await call('decisions', order, token, 409)
  context.liquidity.cash = '100'
  const { id } = await call('decisions', order, token, 202)
  await call('decisions', order, token, 409)
  await call('decisions', { ...order, requestId: 'b' }, token, 409)
  assert.equal(nextDecision(s, vault, version, 2n)?.id, id)
  assert.equal(nextDecision(s, vault, version, 3n), undefined)
  assert.equal(nextDecision(s, vault, '0x12', 2n), undefined)
  assert.ok(decisionValid(s, id))
  s.db.prepare('INSERT INTO jobs(id,activity) VALUES(?,?)').run(id, '{"status":"Pending"}')
  assert.equal(nextDecision(s, vault, version, 2n), undefined)
  assert.equal((await call('history', undefined, token)).decisions[0].status, 'PENDING')
  const rotated = await call('manage', await sign('rotate'))
  assert.equal(decisionValid(s, id), false)
  await call('context', undefined, token, 401)
  await call('heartbeat', {}, rotated.token)
  await call('manage', await sign('revoke'))
  await call('heartbeat', {}, rotated.token, 401)
  await call('manage', await sign('unpublish'))
  assert.equal((await call('')).agents.length, 0)
})
