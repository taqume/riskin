import { returnBps, totalEntitlement } from './economy.ts'
import type { Address, Vault } from './types.ts'

export type HistoryVault = Pick<
  Vault,
  | 'address'
  | 'owner'
  | 'activity'
  | 'state'
  | 'dust'
  | 'lossPaid'
  | 'totalFees'
  | 'total'
  | 'value'
  | 'personal'
>
type Result = { address: Address; netBps: number }
export type CreatorRecord = {
  firstAt: number
  created: number
  active: number
  funding: number
  settled: number
  cancelled: number
  wins: number
  losses: number
  flat: number
  principal: string
  participantNet: string | null
  fees: string
  paid: string
  net: string | null
  best: Result | null
  worst: Result | null
}

// One snapshot is scoped to one network, one factory, its canonical tUSDC and controlled market.
// Aggregate registered vaults, never the number or amounts of claims, predictions or model jobs.
export function creatorRecords(vaults: HistoryVault[]): Record<string, CreatorRecord | null> {
  const groups = new Map<string, Map<string, HistoryVault>>()
  for (const v of vaults) {
    const key = v.owner.toLowerCase()
    const group = groups.get(key) ?? new Map<string, HistoryVault>()
    group.set(v.address.toLowerCase(), v)
    groups.set(key, group)
  }
  return Object.fromEntries([...groups].map(([owner, group]) => [owner, record([...group.values()])]))
}

function record(all: HistoryVault[]): CreatorRecord | null {
  let firstAt = Infinity,
    active = 0,
    funding = 0,
    cancelled = 0,
    wins = 0,
    losses = 0,
    flat = 0,
    created = 0
  let principal = 0n,
    participantNet = 0n,
    fees = 0n,
    paid = 0n
  type Ranked = { address: Address; net: bigint; amount: bigint }
  let best: Ranked | null = null,
    worst: Ranked | null = null
  for (const v of all) {
    const registration = v.activity.find(
      (a) => a.source === 'Chain' && a.action === 'VaultCreated' && a.status === 'Confirmed' && a.hash,
    )
    if (!registration) return null
    firstAt = Math.min(firstAt, registration.at)
    if (v.personal) continue
    created++
    if (v.state === 'CANCELLED') {
      cancelled++
      continue
    }
    if (v.state === 'FUNDING') {
      funding++
      continue
    }
    if (v.state !== 'SETTLED') {
      active++
      continue
    }
    if (v.dust === null || BigInt(v.total) <= 0n) return null
    const amount = BigInt(v.total),
      fee = BigInt(v.totalFees),
      cover = BigInt(v.lossPaid)
    const net = totalEntitlement(BigInt(v.value), cover, fee, BigInt(v.dust)) - amount
    principal += amount
    participantNet += net
    fees += fee
    paid += cover
    if (net > 0n) wins++
    else if (net < 0n) losses++
    else flat++
    // Compare exact returns before truncating to bps. Factory order breaks ties.
    const row = { address: v.address, net, amount }
    if (!best || net * best.amount > best.net * amount) best = row
    if (!worst || net * worst.amount < worst.net * amount) worst = row
  }
  const ranked = (row: Ranked | null) =>
    row ? { address: row.address, netBps: Number(returnBps(row.amount, row.amount + row.net)) } : null
  const settled = wins + losses + flat
  return {
    firstAt,
    created,
    active,
    funding,
    cancelled,
    settled,
    wins,
    losses,
    flat,
    principal: String(principal),
    participantNet: settled ? String(participantNet) : null,
    fees: String(fees),
    paid: String(paid),
    net: settled ? String(fees - paid) : null,
    best: ranked(best),
    worst: ranked(worst),
  }
}
