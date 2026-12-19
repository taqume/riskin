import { liquidity } from './node.ts'
import { decisionDigest } from '../shared/proof.ts'
import {creatorRecords} from '../shared/history.ts'
import { outcome, returnBps } from '../shared/economy.ts'
import { type Address, zeroAddress } from 'viem'
import { context, type Manifest } from './node.ts'
import { FactoryAbi, TestAssetAbi, VaultAbi, MarketAbi } from './abi.ts'
import type { Vault, State } from '../shared/types.ts'
import type { Store } from '../../database/store.ts'

// Only caller-independent views in this module may run through Multicall3.
const { rpc } = context(undefined, true)
export const states = [
  'FUNDING',
  'ACTIVE',
  'PAUSED',
  'REVOKED',
  'CANCELLED',
  'SETTLEMENT_PENDING',
  'SETTLED',
] as const
export async function list(factory: Address, blockNumber: bigint) {
  const contract = { address: factory, abi: FactoryAbi, blockNumber }
  const n = await rpc.readContract({ ...contract, functionName: 'count' })
  return Promise.all(
    Array.from({ length: Number(n) }, (_, i) =>
      rpc.readContract({ ...contract, functionName: 'vaults', args: [BigInt(i)] }),
    ),
  )
}
export async function details(address: Address, blockNumber: bigint) {
  const contract = { address, abi: VaultAbi, blockNumber }
  const [[a, t, l], market, personal] = await Promise.all([
    rpc.readContract({ ...contract, functionName: 'info' }),
    rpc.readContract({ ...contract, functionName: 'market' }),
    rpc.readContract({ ...contract, functionName: 'personal' }),
  ])
  const price = await rpc.readContract({
    address: market,
    abi: MarketAbi,
    functionName: 'price',
    blockNumber,
  })
  return { a, t, l, market, price, personal }
}
export async function snapshot(
  m: Manifest,
  s: Store,
  account: Address = zeroAddress,
  at?: bigint,
): Promise<State> {
  const { number: blockNumber, timestamp } = await rpc.getBlock({ blockNumber: at })
  const token = { address: m.usdc, abi: TestAssetAbi, blockNumber }
  const allowance = (spender: Address) =>
    rpc.readContract({ ...token, functionName: 'allowance', args: [account, spender] })
  const anonymous = account === zeroAddress
  const [addresses, balance, factoryAllowance] = await Promise.all([
    list(m.factory, blockNumber),
    anonymous ? 0n : rpc.readContract({ ...token, functionName: 'balanceOf', args: [account] }),
    anonymous ? 0n : allowance(m.factory),
  ])
  const vaults = await Promise.all(
    addresses.map(async (address): Promise<Vault> => {
      const contract = { address, abi: VaultAbi, blockNumber }
      const [{ a, t, l, market, price, personal }, deposit, claimed, approved] = await Promise.all([
        details(address, blockNumber),
        anonymous ? 0n : rpc.readContract({ ...contract, functionName: 'deposited', args: [account] }),
        anonymous ? false : rpc.readContract({ ...contract, functionName: 'claimed', args: [account] }),
        anonymous ? 0n : allowance(address),
      ])
      const r = a.rules
      const activity = s.history(address)
      for (const entry of activity) {
        if ((entry.source !== 'AI' && entry.source !== 'External') || entry.status !== 'Confirmed' || !entry.model) continue
        const fill = activity.find(x=>x.source==='Chain' && x.hash===entry.hash && x.decisionId===entry.decisionId && x.amountIn===entry.amountIn && x.action===(entry.action==='REDUCE'?'SELL':entry.action))
        try {
          entry.verifiedContent = !!fill && entry.strategyVersion===a.version &&
            entry.decisionId===decisionDigest(m.chainId,address,entry)
        } catch { entry.verifiedContent=false }
        if (!entry.verifiedContent) {
          entry.status='Unverified'
          entry.policy='unavailable'
        }
      }
      const positions = new Map<Address, bigint>()
      for (const event of [...activity].reverse()) {
        const who = event.participant
        if (event.action === 'Withdrawn') positions.clear()
        if (!who) continue
        if (event.action === 'Joined')
          positions.set(who, (positions.get(who) ?? 0n) + BigInt(event.principal!))
        if (event.action === 'JoinCancelled') positions.delete(who)
      }
      const settled = l.state === 6 && positions.size > 0
      let netReturnBps: number | null = null
      let dust: string | null = null,
        totalFees = '0'
      if (settled) {
        let paid = 0n,
          fees = 0n,
          principal = 0n
        for (const amount of positions.values()) {
          const result = outcome({
            total: l.total,
            amount,
            value: l.value,
            collateral: t.collateral,
            feeBps: t.feeBps,
            lossBps: t.lossBps,
          })
          paid += result.claim
          fees += result.fee
          principal += amount
        }
        if (principal !== l.total) throw Error('Incomplete position history')
        totalFees = String(fees)
        dust = String(l.value + l.lossPaid - paid - fees)
        netReturnBps = Number(returnBps(l.total, paid))
      }
      const plan = s.strategy(a.version, a.owner)
      const modelBound = !!plan
      return {
        address,
        market,
        personal,
        owner: a.owner,
        agentId: String(a.agentId),
        name: a.name,
        version: a.version,
        maxBuy: String(r.maxBuy),
        maxSell: String(r.maxSell),
        dailyBudget: String(r.dailyBudget),
        dailyTrades: Number(r.dailyTrades),
        slippageBps: Number(r.slippageBps),
        startsAt: Number(t.startsAt),
        endsAt: Number(t.endsAt),
        minTotal: String(t.minTotal),
        maxTotal: String(t.maxTotal),
        minWallet: String(t.minWallet),
        maxWallet: String(t.maxWallet),
        collateral: String(t.collateral),
        lossBps: Number(t.lossBps),
        feeBps: Number(t.feeBps),
        feeCapBps: Number(t.feeCapBps),
        up: t.up,
        state: states[l.state],
        total: String(l.total),
        cash: String(l.cash),
        base: String(l.base),
        value: String(l.value),
        lossPaid: String(l.lossPaid),
        leaderFees: String(l.leaderFees),
        bondDue: String(l.bondDue),
        dust,
        totalFees,
        bondReturn: String(t.collateral - l.lossPaid),
        modelBound,
        external: plan?.external,
        decisionModel: plan ? plan.external ?? plan.cloudConsent ?? 'Apple Foundation Models' : undefined,
        netReturnBps,
        deposited: String(personal ? (positions.get(a.owner) ?? 0n) : deposit),
        claimed,
        allowance: String(approved),
        activity,
        price: String(price),
      }
    }),
  )
  const heartbeat = s.db.prepare('SELECT at FROM heartbeat WHERE id=1').get()
  return {
    creators: creatorRecords(vaults),
    amm: m.amm,
    liquidity: await liquidity(m,blockNumber),
    economyVersion: 2,
    chainId: m.chainId as 31337 | 10143,
    block: Number(blockNumber),
    now: Number(timestamp),
    factory: m.factory,
    executor: m.executor,
    usdc: m.usdc,
    mon: m.mon,
    balance: String(balance),
    factoryAllowance: String(factoryAllowance),
    vaults,
    geminiEnabled: process.env.ENABLE_GEMINI === 'yes',
    workerOnline: !!heartbeat && Date.now() - Number(heartbeat.at) < 45000,
  }
}
