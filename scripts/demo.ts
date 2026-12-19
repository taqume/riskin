import assert from 'node:assert/strict'
import { store, stringify } from '../database/store.ts'
import type { Activity } from '../packages/shared/types.ts'
process.umask(0o077)
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
import { keccak256, toHex, parseEventLogs, type Address, type Abi } from 'viem'
import { chain, rpc, manifest, signer, confirmed } from '../packages/chain/node.ts'
import { FactoryAbi, VaultAbi, TestAssetAbi } from '../packages/chain/abi.ts'
if (chain.id !== 31337) throw Error('Demo requires local Anvil')
const data = await manifest()
const { factory, usdc } = data
const file = '.runtime/demo-' + factory + '.json'
// Replay only eth_call against the actual pre-trade block. There is no rejection receipt.
async function replay(report: string) {
  const { complete, evidence } = JSON.parse(report)
  assert.ok(complete, 'Partial rehearsal. Inspect the local manifest before continuing.')
  const db = store(factory).db
  for (const { swap, v } of evidence) {
    const r = await rpc.getTransactionReceipt({ hash: swap })
    assert.equal(r.status, 'success')
    assert.equal(r.to?.toLowerCase(), v.toLowerCase())
    const blockNumber = r.blockNumber - 1n
    const { timestamp } = await rpc.getBlock({ blockNumber })
    await assert.rejects(
      rpc.simulateContract({
        account: data.executor,
        address: v,
        abi: VaultAbi,
        functionName: 'executeSwap',
        blockNumber,
        args: [
          true,
          401000000n,
          401n * 10n ** 18n,
          timestamp + 60n,
          0n,
          keccak256(toHex('Controlled rehearsal v1')),
        ],
      }),
      /LimitExceeded/,
    )
    const check: Activity = {
      at: Number(timestamp),
      action: 'BUY',
      amountIn: '401000000',
      source: 'Scenario',
      status: 'Rejected',
      reason:
        'Historical simulation at block ' + blockNumber + ' · LimitExceeded · max 400 tUSDC. Nothing sent.',
    }
    db.prepare('INSERT OR REPLACE INTO scenario_checks VALUES(?,?,?)').run(swap, v, stringify(check))
  }
  db.close()
}
if (existsSync(file)) {
  await replay(readFileSync(file, 'utf8'))
  console.log('Existing rehearsal', readFileSync(file, 'utf8'))
  process.exit(0)
}
const users = await Promise.all([2, 3, 4, 5, 1].map(signer))
const [leader, a, b, c, worker] = users
const unit = 10n ** 6n
const setTime = async (timestamp: bigint) => {
  await rpc.request({ method: 'evm_setNextBlockTimestamp', params: [Number(timestamp)] } as never)
  await rpc.request({ method: 'evm_mine' } as never)
}
async function send(
  who: typeof leader,
  address: Address,
  abi: Abi,
  functionName: string,
  args: unknown[] = [],
) {
  const { request } = await rpc.simulateContract({
    address,
    abi,
    functionName,
    args,
    account: who.account,
  })
  return confirmed(await who.wallet.writeContract(request))
}
const balance = (address: Address) =>
  rpc.readContract({ address: usdc, abi: TestAssetAbi, functionName: 'balanceOf', args: [address] })
const created = (r: Awaited<ReturnType<typeof send>>) =>
  parseEventLogs({ abi: FactoryAbi, logs: r.logs, eventName: 'VaultCreated' })[0].args.vault
for (const user of [leader, a, b, c]) await send(user, factory, FactoryAbi, 'faucet')
const version = keccak256(toHex('Controlled rehearsal v1'))
const personal = created(
  await send(leader, factory, FactoryAbi, 'create', [
    'Rehearsal',
    version,
    {
      maxBuy: 400n * unit,
      maxSell: 400n * 10n ** 18n,
      dailyBudget: 400n * unit,
      dailyTrades: 3n,
      slippageBps: 50n,
    },
    (await rpc.getBlock()).timestamp + 86400n,
    0n,
  ]),
)
await send(leader, usdc, TestAssetAbi, 'approve', [personal, 100n * unit])
await send(leader, personal, VaultAbi, 'deposit', [100n * unit])
const evidence: unknown[] = []
writeFileSync(file, JSON.stringify({ personal, complete: false }))
for (const up of [false, true]) {
  const startsAt = (await rpc.getBlock()).timestamp + 300n,
    endsAt = startsAt + 180n
  const terms = {
    startsAt,
    endsAt,
    minTotal: 300n * unit,
    maxTotal: 1000n * unit,
    minWallet: 25n * unit,
    maxWallet: 500n * unit,
    collateral: 200n * unit,
    lossBps: 2000n,
    feeBps: 2000n,
    feeCapBps: 3000n,
    up,
  }
  const initial = await balance(leader.account)
  await send(leader, usdc, TestAssetAbi, 'approve', [factory, terms.collateral])
  const v = created(await send(leader, factory, FactoryAbi, 'publish', [personal, terms]))
  for (const [who, q] of [
    [a, 100n],
    [b, 400n],
    [c, 500n],
  ] as const) {
    await send(who, usdc, TestAssetAbi, 'approve', [v, q * unit])
    await send(who, v, VaultAbi, 'join', [q * unit])
  }
  await setTime(startsAt)
  await send(b, v, VaultAbi, 'activate')
  const swap = (n: bigint) =>
    send(worker, v, VaultAbi, 'executeSwap', [true, n * unit, n * 10n ** 18n, startsAt + 100n, 0n, version])
  await assert.rejects(swap(401n), /LimitExceeded/)
  const tx = await swap(400n)
  await setTime(endsAt)
  const close = await send(c, v, VaultAbi, 'close')
  const claims = []
  for (const [who, weight] of [
    [a, 1n],
    [b, 4n],
    [c, 5n],
  ] as const) {
    const before = await balance(who.account)
    const r = await send(who, v, VaultAbi, 'claimFor', [who.account])
    const amount = (await balance(who.account)) - before
    assert.equal(amount, (up ? 116n : 84n) * weight * unit)
    claims.push({ amount: String(amount / unit), hash: r.transactionHash })
  }
  const payout = await send(leader, v, VaultAbi, 'claimLeader')
  const { bond, fees } = parseEventLogs({ abi: VaultAbi, logs: payout.logs, eventName: 'LeaderPaid' })[0].args
  assert.equal(bond, (up ? 200n : 160n) * unit)
  assert.equal(fees, (up ? 40n : 0n) * unit)
  assert.equal((await balance(leader.account)) - initial, up ? 40n * unit : -40n * unit)
  assert.equal(await balance(personal), 100n * unit)
  assert.equal(await balance(v), 0n)
  evidence.push({
    v,
    up,
    source: 'Controlled scenario',
    rejected: '401 LimitExceeded (simulation)',
    swap: tx.transactionHash,
    close: close.transactionHash,
    claims,
    leader: { returned: String(bond / unit), fees: String(fees / unit), hash: payout.transactionHash },
  })
}
const report = JSON.stringify({ personal, complete: true, evidence }, null, 2)
writeFileSync(file, report)
await replay(report)
console.log(report)
