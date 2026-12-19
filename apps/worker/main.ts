import { nextDecision, decisionValid } from '../api/external.ts'
import { manualWallet, NotSigned } from './manual.ts'
import { decisionDigest } from '../../packages/shared/proof.ts'
import { failedActivity } from './failure.ts'
import { keccak256, toHex, parseEventLogs, type Address } from 'viem'
import { existsSync } from 'node:fs'
import { rpc, liquidity, manifest, signer, confirmed, chain } from '../../packages/chain/node.ts'
import { list, details } from '../../packages/chain/read.ts'
import { VaultAbi, MarketAbi } from '../../packages/chain/abi.ts'
import { formatAmount as fmt } from '../../packages/shared/economy.ts'
import type { Activity } from '../../packages/shared/types.ts'
import { store, stringify } from '../../database/store.ts'
import { schema } from '../api/strategy.ts'
import { freeTierKey } from './gemini-config.ts'
import { tradingProvider } from './providers.ts'
import { decode, validateSnapshot } from './model.ts'

process.umask(0o077)
const m = await manifest()
const { account, wallet } = process.argv.includes('--metamask')
  ? { account: m.executor, wallet: manualWallet(m.executor) }
  : await signer(1)
if (account !== m.executor) throw Error('Worker signer mismatch')
const unattended = chain.id === 10143 && !process.argv.includes('--metamask')
const owners = new Set(
  (process.env.EXECUTION_OWNERS ?? '')
    .toLowerCase()
    .split(',')
    .map((x) => x.trim())
    .filter((x) => /^0x[0-9a-f]{40}$/.test(x)),
)
if (
  unattended &&
  (!owners.size ||
    account.toLowerCase() === process.env.DEPLOYER_ADDRESS?.toLowerCase() ||
    owners.has(account.toLowerCase()))
)
  throw Error('Separate signer and explicit EXECUTION_OWNERS required')
const s = store(m.factory, m.amm)
s.db.exec(`CREATE TABLE IF NOT EXISTS samples(market TEXT, at INTEGER, price TEXT, PRIMARY KEY(market,at));
CREATE TABLE IF NOT EXISTS worker_lock(id INTEGER PRIMARY KEY, pid INTEGER, until INTEGER)`)
const gasFloor = BigInt(process.env.MIN_GAS_WEI || '1')
if (gasFloor < 1n) throw Error('Invalid gas floor')
const cap = Number(process.env.MAX_MODEL_CALLS_PER_DAY ?? 100)
if (!Number.isSafeInteger(cap) || cap < 0) throw Error('Invalid quota')
async function send(address: Address, method: 'close' | 'activate') {
  const { request } = await rpc.simulateContract({
    account,
    address,
    abi: VaultAbi,
    functionName: method,
  })
  await confirmed(await wallet.writeContract(request))
}
async function reconcile(address: Address) {
  const pending = s.db
    .prepare(
      "SELECT * FROM jobs WHERE vault=? AND json_extract(activity,'$.status') IN ('Submitted','Uncertain','Signing')",
    )
    .all(address)
  for (const row of pending) {
    const act = JSON.parse(String(row.activity)) as Activity
    const job = String(row.id) as Address
    const id = act.decisionId ?? job
    if (act.model && decisionDigest(chain.id, address, act) !== id) return false
    if (!act.hash) {
      const logs = await rpc.getContractEvents({
        address,
        abi: VaultAbi,
        eventName: 'SwapExecuted',
        args: { decision: id },
        fromBlock: BigInt(m.block),
        toBlock: 'latest',
      })
      act.hash = logs[0]?.transactionHash
    }
    if (!act.hash) return false
    const receipt = await rpc.getTransactionReceipt({ hash: act.hash })
    if (receipt.status === 'reverted') {
      s.record(job, { ...act, status: 'Reverted' })
      continue
    }
    const fill = parseEventLogs({ abi: VaultAbi, eventName: 'SwapExecuted', logs: receipt.logs }).find(
      (x) =>
        x.address.toLowerCase() === address.toLowerCase() &&
        x.args.decision === id &&
        String(x.args.nonce) === row.nonce,
    )
    if (!fill || String(fill.args.amountIn) !== act.amountIn || !fill.args.amountOut) return false
    s.record(job, { ...act, status: 'Confirmed', amountOut: String(fill.args.amountOut) })
  }
  return true
}
async function processVault(address: Address) {
  const block = await rpc.getBlock(),
    now = Number(block.timestamp)
  const { a, t, l, personal, price, market } = await details(address, block.number)
  if (unattended && !owners.has(a.owner.toLowerCase())) return
  if (m.amm && market !== m.amm) throw Error('Market mismatch')
  if (!(await reconcile(address))) return
  if (!personal && block.timestamp >= t.endsAt && [0, 1, 5].includes(l.state)) return send(address, 'close')
  if (!personal && l.state === 0 && block.timestamp >= t.startsAt) return send(address, 'activate')
  if (l.state !== 1 || block.timestamp >= t.endsAt || !(l.cash || l.base)) return
  const plan = s.strategy(a.version, a.owner)
  if (
    !plan ||
    plan.name !== a.name ||
    ['maxBuy', 'maxSell', 'dailyBudget', 'dailyTrades', 'slippageBps'].some(
      (k) => String(a.rules[k as keyof typeof a.rules]) !== String(plan[k as keyof typeof a.rules]),
    )
  )
    return
  const queued = plan.external && m.amm ? nextDecision(s, address, a.version, l.nonce) : undefined
  if (plan.external && !queued) return
  const today = l.day === block.timestamp / 86400n
  const budget = a.rules.dailyBudget - (today ? l.spent : 0n)
  if (!queued && ((today && l.trades >= a.rules.dailyTrades) || (!l.base && !budget))) return
  const slot = Math.floor(now / (plan.intervalMinutes * 60)) * plan.intervalMinutes * 60
  const id = queued?.id ?? keccak256(toHex([chain.id, address, a.version, slot].join('/')))
  if (m.amm) {
    s.db.prepare('INSERT OR REPLACE INTO samples VALUES(?,?,?)').run(market, now, fmt(price))
    s.db.prepare('DELETE FROM samples WHERE market=? AND at<?').run(market, now - 86400)
  }
  if (s.db.prepare('SELECT 1 FROM jobs WHERE id=?').get(id)) return
  // The published scenario schedule is flat before the terminal tick. These are synthetic closes.
  const obs = {
    source: m.pair ? 'Uniswap V2 Core' : m.amm ? 'RISKIN AMM v1' : 'Controlled schedule v1',
    liquidity: await liquidity(m,block.number),
    market: 'tMON-tUSDC',
    at: now,
    snapshotId: id,
    closes: m.amm
      ? s.db
          .prepare('SELECT at,price FROM samples WHERE market=? AND at<=? ORDER BY at DESC LIMIT 12')
          .all(market, now)
          .reverse()
      : [2, 1, 0].map((n) => ({ at: Math.floor(now / 60) * 60 - n * 60, price: fmt(price) })),
    cash: fmt(l.cash),
    base: fmt(l.base, 18),
    maxBuy: fmt(a.rules.maxBuy),
    maxSell: fmt(a.rules.maxSell, 18),
    remainingBudget: fmt(budget),
  }
  const waiting: Activity = {
    at: now,
    marketSource: m.pair ? 'Uniswap V2 Core' : m.amm ? 'RISKIN AMM v1' : undefined,
    decisionId: id,
    strategyVersion: a.version,
    agentId: String(a.agentId),
    observation: { price: fmt(price), cash: obs.cash, base: obs.base, remainingBudget: obs.remainingBudget },
    action: 'CHECK',
    source: 'Worker',
    reason: 'Checking data and model',
    status: 'Pending',
  }
  if (
    !s.db
      .prepare('INSERT OR IGNORE INTO jobs VALUES(?,?,?,?,?,?)')
      .run(id, address, slot, String(l.nonce), stringify(obs), stringify(waiting)).changes
  )
    return
  if (queued && m.pair && queued.reserves !== JSON.stringify(obs.liquidity)) {
    s.record(id,{...waiting,source:'External',status:'Rejected',policy:'rejected',reason:'Pair reserves changed'})
    return
  }
  const total = Number(
    s.db
      .prepare(
        "SELECT count(*) AS n FROM jobs WHERE slot>=? AND json_extract(activity, '$.source') IS NOT 'External'",
      )
      .get(Math.floor(now / 86400) * 86400)?.n,
  )
  if (!queued && total > cap) {
    s.record(id, { ...waiting, status: 'Skipped', reason: 'Model quota reached' })
    return
  }
  if (!schema.safeParse(plan).success) {
    s.record(id, {
      ...waiting,
      policy: 'rejected',
      status: 'Rejected',
      reason: 'Recheck strategy limits before trading',
    })
    return
  }
  let activity = waiting
  let stage = 'Model or observation unavailable'
  try {
    const snapshot = validateSnapshot(obs, chain.id === 10143 ? Math.floor(Date.now() / 1000) : now)
    const enabled = process.env.ENABLE_GEMINI === 'yes'
    const provider = queued
      ? undefined
      : tradingProvider(plan.cloudConsent, enabled, enabled && plan.cloudConsent ? freeTierKey() : undefined)
    const raw = provider ? await provider.decide(plan.goal, snapshot) : ''
    stage = 'Invalid model response'
    const decision = queued
      ? {
          action: queued.action,
          atomic: BigInt(queued.amountInAtomic),
          buy: queued.action === 'BUY',
          noop: queued.action === 'WAIT',
          reason: queued.reason,
          conflict: false,
        }
      : decode(raw)
    activity = {
      ...waiting,
      model: provider?.id ?? plan.external,
      orderNonce: String(l.nonce),
      action: decision.action,
      policy: decision.noop ? 'not-needed' : undefined,
      amountIn: String(decision.atomic),
      source: queued ? 'External' : 'AI',
      status: 'Decision',
      reason: decision.reason,
    }
    // The job key stays stable per observation slot, even if inference is nondeterministic.
    const digest = decisionDigest(chain.id, address, activity)
    activity.decisionId = digest
    s.record(id, activity)
    if (decision.conflict) {
      s.record(id, { ...activity, status: 'Rejected', policy: 'rejected' })
      return
    }
    if (decision.noop) return
    if (
      decision.atomic <= 0n ||
      (today && l.trades >= a.rules.dailyTrades) ||
      (decision.buy
        ? decision.atomic > a.rules.maxBuy || decision.atomic > budget || decision.atomic > l.cash
        : decision.atomic > a.rules.maxSell || decision.atomic > l.base)
    ) {
      s.record(id, { ...activity, policy: 'rejected', status: 'Rejected', rejection: 'Outside vault limits' })
      return
    }
    stage = 'Stale observation or changed authorization'
    const latest = await rpc.getBlock()
    validateSnapshot(snapshot, Number(latest.timestamp))
    const fresh = await details(address, latest.number)
    if (fresh.l.nonce !== l.nonce || fresh.l.state !== 1 || latest.timestamp >= t.endsAt) throw Error()
    stage = 'Simulation rejected by vault policy'
    const amount = decision.atomic
    const minOut = await rpc.readContract({
      address: market,
      abi: MarketAbi,
      functionName: 'quote',
      args: [decision.buy, amount],
      blockNumber: block.number,
    })
    const { request } = await rpc.simulateContract({
      account,
      address,
      abi: VaultAbi,
      functionName: 'executeSwap',
      args: [decision.buy, amount, minOut, block.timestamp + 60n, l.nonce, digest],
    })
    if (
      stopping ||
      !s.db.prepare('SELECT id FROM worker_lock WHERE pid=? AND until>?').get(process.pid, Date.now())
    ) {
      s.record(id, { ...activity, status: 'Skipped', rejection: 'Worker stopping' })
      return
    }
    if (queued && !decisionValid(s, id)) {
      s.record(id, {
        ...activity,
        status: 'Expired',
        policy: 'rejected',
        rejection: 'Credential or request expired',
      })
      return
    }
    activity.policy = 'passed'
    activity.status = 'Signing'
    s.record(id, activity)
    activity.hash = await wallet.writeContract(request)
    activity.status = 'Submitted'
    s.record(id, activity)
    await confirmed(activity.hash)
    await reconcile(address)
  } catch (err) {
    if (err instanceof NotSigned) {
      s.record(id, { ...activity, status: 'Skipped', rejection: 'Manual signature declined or expired' })
      return
    }
    if (stage === 'Model or observation unavailable' && err instanceof Error) {
      if (err.name === 'TimeoutError') stage = 'Model request timed out'
      if (err.message === 'Gemini unavailable (HTTP 429)') stage = 'Model quota reached'
    }
    s.record(id, failedActivity(activity, stage, err))
  }
}
async function tick() {
  if ((await rpc.getChainId()) !== chain.id) throw Error('Network mismatch')
  if ((await rpc.getBalance({ address: account })) < gasFloor) {
    console.warn('Executor below gas reserve, no writes')
    s.db.exec('DELETE FROM heartbeat')
    return
  }
  const head = await rpc.getBlock()
  if (m.amm) {
    const price = await rpc.readContract({
      address: m.amm,
      abi: MarketAbi,
      functionName: 'price',
      blockNumber: head.number,
    })
    s.db
      .prepare('INSERT OR REPLACE INTO samples VALUES(?,?,?)')
      .run(m.amm, Number(head.timestamp), fmt(price))
    s.db.prepare('DELETE FROM samples WHERE market=? AND at<?').run(m.amm, Number(head.timestamp) - 86400)
  }
  const addresses = await list(m.factory, head.number)
  for (const address of addresses) {
    if (stopping) break
    if (
      !s.db
        .prepare('UPDATE worker_lock SET until=? WHERE id=1 AND pid=?')
        .run(Date.now() + 180000, process.pid).changes
    )
      throw Error('Worker lease lost')
    try {
      await processVault(address)
    } catch {
      console.warn('Worker deferred', address)
    }
  }
  if (m.amm || existsSync('.runtime/decision') || (process.env.ENABLE_GEMINI === 'yes' && freeTierKey()))
    s.db.prepare('INSERT OR REPLACE INTO heartbeat VALUES(1,?)').run(Date.now())
}
let stopping = false
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => {
    stopping = true
  })
if (
  !s.db
    .prepare(
      'INSERT INTO worker_lock VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET pid=excluded.pid,until=excluded.until WHERE until<?',
    )
    .run(process.pid, Date.now() + 180000, Date.now()).changes
)
  throw Error('Worker already running')
try {
  // No send can happen before the durable Signing transition. Never replay an abandoned model request.
  s.db
    .exec(`UPDATE jobs SET activity=json_set(activity,'$.status','Skipped','$.rejection','Interrupted before signing')
    WHERE json_extract(activity,'$.status')='Pending'`)
  while (!stopping) {
    try {
      await tick()
    } catch {
      console.warn('RPC unavailable')
    }
    if (process.argv.includes('--once')) break
    await new Promise((r) => setTimeout(r, chain.id === 10143 ? 12000 : 5000))
  }
} finally {
  s.db.prepare('DELETE FROM worker_lock WHERE pid=?').run(process.pid)
  s.db.close()
}
