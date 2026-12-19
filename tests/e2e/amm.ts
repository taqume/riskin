// Isolated Anvil only. Requires a fresh V3 manifest and API. Advances this chain's clock.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { type Address, type Abi, parseAbi, parseEventLogs, type Hex } from 'viem'
import { rpc, chain, manifest, signer, confirmed } from '../../packages/chain/node.ts'
import { FactoryAbi, TestAssetAbi, VaultAbi } from '../../packages/chain/abi.ts'
import { details } from '../../packages/chain/read.ts'
import { outcome } from '../../packages/shared/economy.ts'

assert.equal(chain.id, 31337)
assert.ok(['amm','dex'].includes(process.env.RISKIN_MARKET!))
const m = await manifest()
const owner = await signer(6),
  participant = await signer(7)
const port = Number(process.env.PORT ?? 8787)
const origin = 'http://127.0.0.1:' + port
const agents = '/api/v1/agents/'
async function api(path: string, body?: unknown, token?: string, status = 200) {
  const response = await fetch(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  const data = await response.json()
  assert.equal(response.status, status, path + ' ' + (data.code ?? 'unexpected response'))
  return data
}
assert.equal((await api('/api/health')).chainId, 31337)
async function send(address: Address, abi: Abi, functionName: string, args: unknown[] = [], who = owner) {
  const { request } = await rpc.simulateContract({ account: who.account, address, abi, functionName, args })
  return confirmed(await who.wallet.writeContract(request))
}
async function manage(vault: Address, action: string, who = owner) {
  const base = agents + vault
  const { nonce, message } = await api(base + '/challenge', { action, kind: 'algorithmic' })
  assert.ok(
    message.includes('Factory ' + m.factory) &&
      message.includes('Vault ' + vault) &&
      message.includes('Action ' + action),
  )
  const signature = await who.wallet.signMessage({ account: who.account, message })
  return api(base + '/manage', { nonce, signature }, undefined, who === owner ? 200 : 403)
}
const cash = (account: Address) =>
  rpc.readContract({ address: m.usdc, abi: TestAssetAbi, functionName: 'balanceOf', args: [account] })
const state = async (address: Address) => (await details(address, await rpc.getBlockNumber())).l
function tick() {
  execFileSync(process.execPath, ['apps/worker/main.ts', '--once'], {
    stdio: 'inherit',
    timeout: 45000,
    env: { ...process.env, MAX_MODEL_CALLS_PER_DAY: '0' },
  })
}
async function warp(timestamp: bigint) {
  await rpc.request({ method: 'evm_setNextBlockTimestamp', params: [Number(timestamp)] } as never)
  await rpc.request({ method: 'evm_mine' } as never)
}
const strategy = {
  external: 'algorithmic',
  goal: 'Buy up to 10 tUSDC of tMON using an external algorithm.',
  name: 'External integration',
  capital: '100000000',
  maxBuy: '10000000',
  maxSell: '10000000000000000000',
  dailyBudget: '40000000',
  dailyTrades: 3,
  slippageBps: 50,
  durationMinutes: 1440,
  intervalMinutes: 15,
}
const { version } = await api('/api/strategy/prepare', { owner: owner.account, strategy })
await send(m.factory, FactoryAbi, 'faucet')
const creation = await send(m.factory, FactoryAbi, 'create', [
  strategy.name,
  version,
  strategy,
  (await rpc.getBlock()).timestamp + 86400n,
  0n,
])
const personal = parseEventLogs({ abi: FactoryAbi, logs: creation.logs, eventName: 'VaultCreated' })[0].args
  .vault
await send(m.usdc, TestAssetAbi, 'approve', [personal, 100000000n])
await send(personal, VaultAbi, 'deposit', [100000000n])
await send(personal, VaultAbi, 'start')
await manage(personal, 'rotate', participant)
const old = (await manage(personal, 'rotate')).token
const token = (await manage(personal, 'rotate')).token
await api(agents + personal + '/context', undefined, old, 401)
await api(agents + personal + '/context', undefined, 'invalid', 401)
const ctx = await api(agents + personal + '/context', undefined, token)
if (process.env.RISKIN_MARKET === 'dex') {
  assert.ok(m.pair && m.dex && m.amm)
  const adapter = {address:m.amm,abi:parseAbi([
    'function swap(bool,uint256,uint256,uint256) returns(uint256)',
    'function quote(bool,uint256) view returns(uint256)',
    'error Unauthorized()', 'error LimitExceeded()'
  ])}
  await assert.rejects(rpc.simulateContract({...adapter,account:owner.account,functionName:'swap',args:[true,1n,1n,2n**64n]}),/Unauthorized/)
  await assert.rejects(rpc.readContract({...adapter,functionName:'quote',args:[true,BigInt(ctx.liquidity.cash)/100n+1n]}),/LimitExceeded/)
  const pairAbi=parseAbi(['function balanceOf(address) view returns(uint256)','function totalSupply() view returns(uint256)'])
  const supply=await rpc.readContract({address:m.pair,abi:pairAbi,functionName:'totalSupply'})
  assert.ok(supply>0n)
  assert.equal(await rpc.readContract({address:m.pair,abi:pairAbi,functionName:'balanceOf',args:['0x0000000000000000000000000000000000000000']}),supply)
  console.log('Verified permanent LP, unauthorized swap rejection, depth cap')
  assert.equal(ctx.source,'Uniswap V2 Core')
  assert.equal(ctx.liquidity.pair,m.pair)
  assert.ok(BigInt(ctx.liquidity.cash)>0n && BigInt(ctx.liquidity.base)>0n)
  assert.equal(BigInt(ctx.price),BigInt(ctx.liquidity.cash)*10n**18n/BigInt(ctx.liquidity.base))
}
assert.equal(ctx.version, version)
const order = {
  action: 'BUY',
  market: 'tMON/tUSDC',
  snapshotId: ctx.snapshotId,
  amountInAtomic: '10000001',
  requestId: 'probe',
  reason: 'above max buy',
}
await api(agents + personal + '/decisions', order, token, 422)
assert.equal((await state(personal)).nonce, 1n)

async function pythonBuy(vault: Address, credential: string) {
  const base = agents + vault
  const before = await state(vault)
  const child = spawn('python3', ['examples/external-agent/agent.py', '--controlled-buy'], {
    env: { PATH: process.env.PATH, RISKIN_URL: origin, RISKIN_TOKEN: credential, RISKIN_VAULT: vault },
    stdio: ['ignore', 'pipe', 'ignore'],
    timeout: 60000,
  })
  let output = ''
  child.stdout.on('data', (chunk) => {
    output += String(chunk)
  })
  const done = new Promise<boolean>((resolve) => {
    child.once('error', () => resolve(false))
    child.once('close', (code) => resolve(code === 0))
  })
  try {
    for (let i = 0; i < 35; i++) {
      const { decisions } = await api(base + '/history', undefined, credential)
      if (decisions.length) break
      await delay(200)
    }
    const [first] = (await api(base + '/history', undefined, credential)).decisions
    assert.equal(first?.status, 'RECEIVED')
    assert.equal(first.action, 'BUY')
    assert.equal(first.amountInAtomic, '1000000')
    await api(
      base + '/decisions',
      { ...order, requestId: first.requestId, amountInAtomic: first.amountInAtomic },
      credential,
      409,
    )
    assert.equal((await api(base + '/status')).connected, true)
    tick()
    assert.equal(await done, true, 'Python did not observe confirmation')
    const [job] = (await api(base + '/history', undefined, credential)).decisions
    assert.equal(job.status, 'CONFIRMED')
    assert.ok(job.hash && output.includes(job.hash))
    const receipt = await confirmed(job.hash as Hex)
    const fill = parseEventLogs({ abi: VaultAbi, eventName: 'SwapExecuted', logs: receipt.logs }).find(
      (x) => x.address.toLowerCase() === vault.toLowerCase(),
    )
    assert.ok(fill)
    assert.equal(fill.args.amountIn, 1000000n)
    assert.ok(fill.args.amountOut > 0n)
    assert.equal(receipt.from.toLowerCase(), m.executor.toLowerCase())
    if (m.pair) {
      const swaps = parseEventLogs({abi:parseAbi(['event Swap(address indexed sender,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out,address indexed to)']),logs:receipt.logs})
      assert.equal(swaps.length,1)
      const swap = swaps[0]
      assert.equal(swap.address.toLowerCase(),m.pair.toLowerCase())
      assert.equal(swap.args.to,vault)
      assert.equal(swap.args.sender,m.amm)
      assert.equal(swap.args.amount0In+swap.args.amount1In,fill.args.amountIn)
      assert.equal(swap.args.amount0Out+swap.args.amount1Out,fill.args.amountOut)
      console.log('Uniswap V2 pair Swap verified',m.pair)
    }
    const after = await state(vault)
    assert.equal(after.nonce, before.nonce + 1n)
    assert.equal(after.cash, before.cash - fill.args.amountIn)
    assert.equal(after.base, before.base + fill.args.amountOut)
    tick()
    assert.equal((await state(vault)).nonce, after.nonce)
    console.log('Anvil Python BUY', vault, job.hash, 'atomic output', String(fill.args.amountOut))
  } finally {
    if (child.exitCode === null) child.kill()
  }
}
await pythonBuy(personal, token)
await manage(personal, 'publish')
assert.ok((await api('/api/v1/agents')).agents.some((a: { vault: string }) => a.vault === personal))
const startsAt = (await rpc.getBlock()).timestamp + 180n
const terms = {
  startsAt,
  endsAt: startsAt + 600n,
  minTotal: 100000000n,
  maxTotal: 1000000000n,
  minWallet: 100000000n,
  maxWallet: 1000000000n,
  collateral: 200000000n,
  lossBps: 2000n,
  feeBps: 2000n,
  feeCapBps: 2000n,
  up: false,
}
await send(m.usdc, TestAssetAbi, 'approve', [m.factory, terms.collateral])
const publication = await send(m.factory, FactoryAbi, 'publish', [personal, terms])
const pool = parseEventLogs({ abi: FactoryAbi, eventName: 'VaultCreated', logs: publication.logs })[0].args
  .vault
assert.equal(await cash(pool), terms.collateral)
await api(agents + pool + '/context', undefined, token, 401)
const poolKey = (await manage(pool, 'rotate')).token
await send(m.factory, FactoryAbi, 'faucet', [], participant)
await send(m.usdc, TestAssetAbi, 'approve', [pool, terms.maxTotal], participant)
await send(pool, VaultAbi, 'join', [terms.maxTotal], participant)
assert.equal(await cash(pool), terms.collateral + terms.maxTotal)
await warp(startsAt)
tick()
await pythonBuy(pool, poolKey)
assert.equal(await cash(pool), terms.collateral + terms.maxTotal - 1000000n)
for (const [vault, key] of [
  [pool, poolKey],
  [personal, token],
] as const) {
  await manage(vault, 'revoke')
  await api(agents + vault + '/context', undefined, key, 401)
  await api(agents + vault + '/decisions', order, key, 401)
}
await send(personal, VaultAbi, 'revoke')
await send(personal, VaultAbi, 'withdraw')
assert.equal(await cash(personal), 0n)
await warp(terms.endsAt)
tick()
const ledger = await state(pool)
assert.equal(ledger.state, 6)
assert.equal(ledger.base, 0n)
assert.equal(ledger.value + terms.collateral, await cash(pool))
const expected = outcome({ ...terms, amount: terms.maxTotal, total: terms.maxTotal, value: ledger.value })
assert.equal(ledger.lossPaid, expected.lossPaid)
assert.ok(expected.lossPaid > 0n)
const before = await cash(participant.account)
await send(pool, VaultAbi, 'claimFor', [participant.account], participant)
assert.equal(await cash(participant.account), before + expected.claim)
const remaining = await cash(owner.account)
await send(pool, VaultAbi, 'claimLeader')
assert.equal(await cash(owner.account), remaining + expected.bondReturn + expected.fee)
assert.equal(await cash(pool), 0n)
console.log(
  'Anvil confirmed settlement, compensation, participant claim, creator return (atomic tUSDC)',
  ledger.value,
  ledger.lossPaid,
  expected.claim,
  expected.bondReturn,
)
