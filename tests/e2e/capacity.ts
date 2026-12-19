import { strict as assert } from 'node:assert'
import { type Address, type Abi, keccak256, parseEventLogs, toHex } from 'viem'
import { rpc, chain, manifest, signer, confirmed } from '../../packages/chain/node.ts'
import { FactoryAbi, TestAssetAbi, VaultAbi } from '../../packages/chain/abi.ts'
import { details } from '../../packages/chain/read.ts'
assert.equal(chain.id, 31337)
const { factory, usdc } = await manifest()
const [leader, first, second] = await Promise.all([2, 3, 4].map(signer))
async function write(
  who: typeof leader,
  address: Address,
  abi: Abi,
  functionName: string,
  args: unknown[] = [],
) {
  const { request } = await rpc.simulateContract({
    account: who.account,
    address,
    abi,
    functionName,
    args,
  })
  return confirmed(await who.wallet.writeContract(request))
}
await rpc.request({ method: 'evm_mine' } as never)
const now = (await rpc.getBlock()).timestamp
const version = keccak256(toHex('Capacity race ' + now))
const created = (receipt: Awaited<ReturnType<typeof write>>) =>
  parseEventLogs({ logs: receipt.logs, abi: FactoryAbi, eventName: 'VaultCreated' })[0].args.vault
const u = 1000000n
const source = created(
  await write(leader, factory, FactoryAbi, 'create', [
    'Capacity test',
    version,
    {
      maxBuy: 20n * u,
      maxSell: 20n * 10n ** 18n,
      dailyBudget: 40n * u,
      dailyTrades: 2n,
      slippageBps: 50n,
    },
    now + 1200n,
    0n,
  ]),
)
for (const who of [leader, first, second]) await write(who, factory, FactoryAbi, 'faucet')
await write(leader, usdc, TestAssetAbi, 'approve', [factory, 100n * u])
const terms = {
  startsAt: now + 300n,
  endsAt: now + 600n,
  minTotal: 100n * u,
  maxTotal: 100n * u,
  minWallet: 100n * u,
  maxWallet: 100n * u,
  collateral: 100n * u,
  lossBps: 2000n,
  feeBps: 2000n,
  feeCapBps: 3000n,
  up: false,
}
const vault = created(await write(leader, factory, FactoryAbi, 'publish', [source, terms]))
const contenders = [first, second]
const balance = (who: typeof leader) =>
  rpc.readContract({ address: usdc, abi: TestAssetAbi, functionName: 'balanceOf', args: [who.account] })
for (const who of contenders) await write(who, usdc, TestAssetAbi, 'approve', [vault, 100n * u])
const before = await Promise.all(contenders.map(balance))
const orders = await Promise.all(
  contenders.map(({ account }) =>
    rpc.simulateContract({
      account,
      address: vault,
      abi: VaultAbi,
      functionName: 'join',
      args: [100n * u],
    }),
  ),
)
const hashes = await Promise.all(
  contenders.map(({ wallet }, i) => wallet.writeContract({ ...orders[i].request, gas: 250000n })),
)
const receipts = await Promise.all(hashes.map((hash) => rpc.waitForTransactionReceipt({ hash })))
assert.deepEqual(receipts.map((r) => r.status).sort(), ['reverted', 'success'])
const after = await Promise.all(contenders.map(balance))
for (const [i, r] of receipts.entries()) {
  assert.equal(before[i] - after[i], r.status === 'success' ? 100n * u : 0n)
  if (r.status === 'reverted')
    await assert.rejects(
      rpc.simulateContract({ ...orders[i].request, abi: VaultAbi }),
      /CapacityExceeded/,
    )
}
assert.equal((await details(vault, await rpc.getBlockNumber())).l.total, 100n * u)
console.log(
  'Concurrent Anvil requests',
  receipts.map((r, i) => [r.status, String(before[i] - after[i])]),
)
await write(contenders[receipts.findIndex((x) => x.status === 'success')], vault, VaultAbi, 'cancelJoin')
await rpc.request({ method: 'evm_setNextBlockTimestamp', params: [Number(terms.startsAt)] } as never)
await rpc.request({ method: 'evm_mine' } as never)
await write(first, vault, VaultAbi, 'activate')
await write(leader, vault, VaultAbi, 'claimLeader')
