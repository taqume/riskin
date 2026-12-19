import { encodeAbiParameters, keccak256, toHex } from 'viem'
import type { Activity, Address } from './types.ts'

export function strategyVersion(owner: Address, salt: Address, body: string, amm?:Address) {
  const plan = JSON.parse(body)
  return keccak256(
    encodeAbiParameters(
      [{ type: 'address' }, { type: 'bytes32' }, { type: 'string' }, { type: 'string' }],
      [owner, salt, (plan.external ?? plan.cloudConsent ?? 'Apple Foundation Models') + (amm ? ' · AMM '+amm.toLowerCase() : ' · scenario v1'), body],
    ),
  )
}

// Ordered public fields only. Never include the strategy text, prompt or credentials.
export function decisionDigest(chainId: number, vault: Address, a: Activity) {
  const o = a.observation
  if (!o || !a.strategyVersion || !a.agentId || !a.amountIn || !a.model || !a.orderNonce)
    throw Error('Incomplete decision')
  return keccak256(
    toHex(
      JSON.stringify([
        'RISKIN decision v1',
        chainId,
        vault.toLowerCase(),
        a.agentId,
        a.strategyVersion,
        a.model,
        a.orderNonce,
        a.at,
        a.marketSource ?? 'Controlled schedule v1',
        'tMON-tUSDC',
        o.price,
        o.cash,
        o.base,
        o.remainingBudget,
        a.action,
        a.amountIn,
        a.reason,
      ]),
    ),
  )
}
