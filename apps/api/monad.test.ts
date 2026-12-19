import assert from 'node:assert/strict'
import test from 'node:test'
import { monadReader } from '../../packages/chain/monad.ts'

test('rate-limited read uses a verified standby and cools down the first endpoint', async () => {
  const calls: string[] = []
  const reader = monadReader(
    [0, 1].map((i) => async ({ method }) => {
      calls.push(i + method)
      if (method === 'eth_chainId') return '0x279f'
      if (!i) throw { status: 429 }
      return '0x10'
    }),
  )
  for (let i = 0; i < 2; i++) assert.equal(await reader.request({ method: 'eth_blockNumber' }), '0x10')
  assert.deepEqual(calls, [
    '0eth_chainId',
    '0eth_blockNumber',
    '1eth_chainId',
    '1eth_blockNumber',
    '1eth_blockNumber',
  ])
})

test('wrong chain, reverts and signing requests cannot trigger replay', async () => {
  let standby = 0
  const second = async () => ++standby
  for (const chain of ['0x8f', '0x279f']) {
    const reader = monadReader([
      async ({ method }) => {
        if (method === 'eth_chainId') return chain
        throw Error('execution reverted')
      },
      second,
    ])
    await assert.rejects(reader.request({ method: 'eth_sendTransaction' }), /read-only/)
    await assert.rejects(reader.request({ method: 'eth_call' }), chain === '0x8f' ? /Wrong/ : /reverted/)
  }
  assert.equal(standby, 0)
})

test('non-archive standby is restricted to latest reads', async () => {
  let hits = 0
  const reader = monadReader(
    [
      async () => {
        throw { status: 429 }
      },
    ],
    async ({ method }) => {
      hits++
      return method === 'eth_chainId' ? '0x279f' : '0x12'
    },
  )
  assert.equal(await reader.request({ method: 'eth_call', params: [{}, 'latest'] }), '0x12')
  await assert.rejects(reader.request({ method: 'eth_call', params: [{}, '0x42'] }, false))
  await assert.rejects(reader.request({ method: 'eth_getLogs' }, false))
  assert.equal(hits, 2)
})

test('only the observed current height uses the live node, even when the preferred node is healthy', async () => {
  const node =
    (name: string) =>
    async ({ method }: { method: string }) =>
      method === 'eth_chainId' ? '0x279f' : method === 'eth_blockNumber' ? '0xa1' : name
  const reader = monadReader([node('archive')], node('live'), true)
  await reader.request({ method: 'eth_blockNumber' })
  assert.equal(await reader.request({ method: 'eth_call', params: [{}, '0xa1'] }), 'live')
  assert.equal(await reader.request({ method: 'eth_call', params: [{}, '0xa0'] }), 'archive')
  assert.equal(await reader.request({ method: 'eth_getLogs' }), 'archive')
})

test('verified record provider handles headers and logs without serving historical contract state', async () => {
  const node =
    (name: string) =>
    async ({ method }: { method: string }) =>
      method === 'eth_chainId' ? '0x279f' : name
  const reader = monadReader([node('archive')], node('live'), true, true)
  assert.equal(
    await reader.request({ method: 'eth_getLogs', params: [{ fromBlock: '0xa', toBlock: '0xb' }] }),
    'live',
  )
  assert.equal(await reader.request({ method: 'eth_getBlockByNumber', params: ['0xa', false] }), 'live')
  assert.equal(await reader.request({ method: 'eth_call', params: [{}, '0xa'] }), 'archive')
})
