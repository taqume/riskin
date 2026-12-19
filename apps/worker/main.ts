import { decisionDigest } from '../../packages/shared/proof.ts'
import { failedActivity } from './failure.ts'
import { keccak256, toHex, parseEventLogs, type Address } from 'viem'
import { existsSync } from 'node:fs'
import { rpc, manifest, signer, confirmed, chain } from '../../packages/chain/node.ts'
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
const { account, wallet } = await signer(1)
if (account !== m.executor) throw Error('Worker signer mismatch')
const s = store(m.factory)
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
  if (!personal && block.timestamp >= t.endsAt && [0, 1, 5].includes(l.state)) return send(address, 'close')
  if (!personal && l.state === 0 && block.timestamp >= t.startsAt) return send(address, 'activate')
  if (!(await reconcile(address)) || l.state !== 1 || block.timestamp >= t.endsAt || !(l.cash || l.base))
    return
  const plan = s.strategy(a.version, a.owner)
  if (
    !plan ||
    plan.name !== a.name ||
    ['maxBuy', 'maxSell', 'dailyBudget', 'dailyTrades', 'slippageBps'].some(
      (k) => String(a.rules[k as keyof typeof a.rules]) !== String(plan[k as keyof typeof a.rules]),
    )
  )
    return
  const today = l.day === block.timestamp / 86400n
  const budget = a.rules.dailyBudget - (today ? l.spent : 0n)
  if ((today && l.trades >= a.rules.dailyTrades) || (!l.base && !budget)) return
  const slot = Math.floor(now / (plan.intervalMinutes * 60)) * plan.intervalMinutes * 60
  const id = keccak256(toHex([chain.id, address, a.version, slot].join('/')))
  if (s.db.prepare('SELECT 1 FROM jobs WHERE id=?').get(id)) return
  // The published scenario schedule is flat before the terminal tick. These are synthetic closes.
  const obs = {
    source: 'Controlled schedule v1',
    market: 'tMON-tUSDC',
    at: now,
    snapshotId: id,
    closes: [2, 1, 0].map((n) => ({ at: Math.floor(now / 60) * 60 - n * 60, price: fmt(price) })),
    cash: fmt(l.cash),
    base: fmt(l.base, 18),
    maxBuy: fmt(a.rules.maxBuy),
    maxSell: fmt(a.rules.maxSell, 18),
    remainingBudget: fmt(budget),
  }
  const waiting: Activity = {
    at: now,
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
  const total = Number(
    s.db.prepare('SELECT count(*) AS n FROM jobs WHERE slot>=?').get(Math.floor(now / 86400) * 86400)?.n,
  )
  if (total > cap) {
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
    const provider = tradingProvider(
      plan.cloudConsent,
      enabled,
      enabled && plan.cloudConsent ? freeTierKey() : undefined,
    )
    const raw = await provider.decide(plan.goal, snapshot)
    stage = 'Invalid model response'
    const decision = decode(raw)
    activity = {
      ...waiting,
      model: provider.id,
      orderNonce: String(l.nonce),
      action: decision.action,
      policy: decision.noop ? 'not-needed' : undefined,
      amountIn: String(decision.atomic),
      source: 'AI',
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
    })
    const { request } = await rpc.simulateContract({
      account,
      address,
      abi: VaultAbi,
      functionName: 'executeSwap',
      args: [decision.buy, amount, minOut, block.timestamp + 60n, l.nonce, digest],
    })
    activity.policy = 'passed'
    activity.status = 'Signing'
    s.record(id, activity)
    activity.hash = await wallet.writeContract(request)
    activity.status = 'Submitted'
    s.record(id, activity)
    await confirmed(activity.hash)
    await reconcile(address)
  } catch (err) {
    if (stage === 'Model or observation unavailable' && err instanceof Error) {
      if (err.name === 'TimeoutError') stage = 'Model request timed out'
      if (err.message === 'Gemini unavailable (HTTP 429)') stage = 'Model quota reached'
    }
    s.record(id, failedActivity(activity, stage, err))
  }
}
async function tick() {
  if ((await rpc.getChainId()) !== chain.id) throw Error('Network mismatch')
  const addresses = await list(m.factory, await rpc.getBlockNumber())
  for (const address of addresses) {
    try {
      await processVault(address)
    } catch {
      console.warn('Worker deferred', address)
    }
  }
  if (existsSync('.runtime/decision') || (process.env.ENABLE_GEMINI === 'yes' && freeTierKey()))
    s.db.prepare('INSERT OR REPLACE INTO heartbeat VALUES(1,?)').run(Date.now())
}
for (;;) {
  try {
    await tick()
  } catch {
    console.warn('RPC unavailable')
  }
  if (process.argv.includes('--once')) break
  await new Promise((r) => setTimeout(r, 5000))
}
