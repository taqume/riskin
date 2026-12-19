import { decodeEventLog, getAddress } from 'viem'
import { rpc, type Manifest } from '../../packages/chain/node.ts'
import { FactoryAbi, VaultAbi } from '../../packages/chain/abi.ts'
import { list, states } from '../../packages/chain/read.ts'
import { stringify, type Store } from '../../database/store.ts'
import type { Activity } from '../../packages/shared/types.ts'
import { formatAmount } from '../../packages/shared/economy.ts'
export async function sync(m: Manifest, s: Store) {
  const db = s.db
  // Events and cursor are connection-local and rebuilt from the deployment block.
  const head = await rpc.getBlock()
  const end = Number(head.number)
  let tip = db.prepare('SELECT * FROM cursor ORDER BY height DESC LIMIT 1').get()
  while (
    tip &&
    (Number(tip.height) > end ||
      (await rpc.getBlock({ blockNumber: BigInt(String(tip.height)) })).hash !== tip.hash)
  ) {
    db.prepare(
      'DELETE FROM events WHERE height>(SELECT COALESCE(MAX(height),-1) FROM cursor WHERE height<?)',
    ).run(tip.height)
    db.prepare('DELETE FROM cursor WHERE height=?').run(tip.height)
    tip = db.prepare('SELECT * FROM cursor ORDER BY height DESC LIMIT 1').get()
  }
  if (tip && Number(tip.height) === end) return BigInt(end)
  const addresses = await list(m.factory, BigInt(end))
  // The factory only logs vault creation. Its registry is append-only.
  // With zero vaults there can be no prior vault events on this canonical chain.
  if (!addresses.length) {
    db.prepare('INSERT OR REPLACE INTO cursor VALUES(?,?)').run(end, head.hash)
    return head.number
  }
  let start = tip ? Number(tip.height) + 1 : m.block
  // Skip empty history only when the registry confirms it at a canonical block.
  if (m.chainId === 10143 && !tip && end - start > 500) {
    let high = end
    while (high - start > 100) {
      const mid = Math.floor((start + high) / 2)
      // A historical state call is only an optimization. Scan all unproven ranges on failure.
      const count = await rpc.readContract({
        address: m.factory, abi: FactoryAbi, functionName: 'count', blockNumber: BigInt(mid),
      }).catch(() => undefined)
      if (count === undefined) break
      if (count === 0n) start = mid + 1
      else high = mid
    }
    if ((await rpc.getBlock({ blockNumber: head.number })).hash !== head.hash) throw Error('Chain changed')
  }
  for (; start <= end; start += 100) {
    const last = Math.min(end, start + 99)
    const boundary = last === end ? head : await rpc.getBlock({ blockNumber: BigInt(last) })
    const logs = await rpc.getLogs({
      address: [m.factory, ...addresses],
      fromBlock: BigInt(start),
      toBlock: BigInt(last),
    })
    const blocks = new Map(
      await Promise.all(
        [...new Set(logs.map((x) => x.blockHash))].map(
          async (hash) => [hash, Number((await rpc.getBlock({ blockHash: hash })).timestamp)] as const,
        ),
      ),
    )
    const rows = logs.map((log) => {
      const e = decodeEventLog({ abi: [...VaultAbi, ...FactoryAbi], data: log.data, topics: log.topics })
      const act: Activity = {
        at: blocks.get(log.blockHash)!,
        source: 'Chain',
        hash: log.transactionHash,
        action: e.eventName,
        reason: 'Historical on-chain record',
        status: 'Confirmed',
      }
      if (e.eventName === 'VaultCreated') {
        act.reason = 'Registered version ' + e.args.version
        act.policyHash = e.args.policyHash
      }
      if (e.eventName === 'Joined' || e.eventName === 'JoinCancelled') {
        act.participant = e.args.wallet
        act.principal = String(e.args.amount)
      }
      if (e.eventName === 'SwapExecuted') {
        act.decisionId = e.args.decision
        act.action = e.args.buy ? 'BUY' : 'SELL'
        act.amountIn = String(e.args.amountIn)
        act.amountOut = String(e.args.amountOut)
        act.reason =
          'Controlled price · ' +
          formatAmount(e.args.amountIn, e.args.buy ? 6 : 18) +
          (e.args.buy ? ' tUSDC → ' : ' tMON → ') +
          formatAmount(e.args.amountOut, e.args.buy ? 18 : 6) +
          (e.args.buy ? ' tMON' : ' tUSDC')
      }
      if (e.eventName === 'Status') act.reason = states[e.args.state]
      if (e.eventName === 'Claimed')
        act.reason = e.args.recipient + ' · ' + formatAmount(e.args.net) + ' tUSDC'
      if (e.eventName === 'Joined' || e.eventName === 'JoinCancelled')
        act.reason = e.args.wallet + ' · ' + formatAmount(e.args.amount) + ' tUSDC'
      if (e.eventName === 'CloseFailed') {
        act.status = 'Pending'
        act.reason = 'Close failed. Retry settlement.'
      }
      return [
        m.chainId + ':' + log.transactionHash + ':' + log.logIndex,
        Number(log.blockNumber),
        log.blockHash,
        getAddress(e.eventName === 'VaultCreated' ? e.args.vault : log.address),
        stringify(act),
      ] as const
    })
    if ((await rpc.getBlock({ blockNumber: BigInt(last) })).hash !== boundary.hash)
      throw Error('Chain changed')
    db.exec('BEGIN IMMEDIATE')
    try {
      const insert = db.prepare('INSERT OR IGNORE INTO events VALUES(?,?,?,?,?)')
      for (const row of rows) insert.run(...row)
      db.prepare('INSERT OR REPLACE INTO cursor VALUES(?,?)').run(last, boundary.hash)
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }
  return BigInt(end)
}
