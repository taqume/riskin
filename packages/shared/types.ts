import type { CreatorRecord } from './history.ts'
export type Address = `0x${string}`
export type Rules = {
  maxBuy: string
  maxSell: string
  dailyBudget: string
  dailyTrades: number
  slippageBps: number
}
export type Strategy = Rules & {
  external?: 'algorithmic' | 'external-ai'
  cloudConsent?: 'gemini-3.5-flash-lite'
  name: string
  goal: string
  capital: string
  durationMinutes: number
  intervalMinutes: number
}
export type Terms = {
  startsAt: number
  endsAt: number
  minTotal: string
  maxTotal: string
  minWallet: string
  maxWallet: string
  collateral: string
  lossBps: number
  feeBps: number
  feeCapBps: number
  up: boolean
}
export type Activity = {
  marketSource?: 'RISKIN AMM v1' | 'Uniswap V2 Core'
  model?: string
  orderNonce?: string
  verifiedContent?: boolean
  decisionId?: Address
  strategyVersion?: Address
  agentId?: string
  policy?: 'not-needed' | 'passed' | 'rejected' | 'unavailable'
  rejection?: string
  observation?: { price: string; cash: string; base: string; remainingBudget: string }
  participant?: Address
  principal?: string
  policyHash?: Address
  at: number
  source: 'AI' | 'External' | 'Scenario' | 'Chain' | 'Worker'
  action: string
  reason: string
  status: string
  hash?: Address
  amountIn?: string
  amountOut?: string
}
export type Vault = Rules &
  Terms & {
    totalFees: string
    bondReturn: string
    modelBound: boolean
    external?: Strategy['external']
    decisionModel?: string
    netReturnBps: number | null
    address: Address
    owner: Address
    market: Address
    agentId: string
    version: Address
    name: string
    personal: boolean
    state: 'FUNDING' | 'ACTIVE' | 'PAUSED' | 'REVOKED' | 'CANCELLED' | 'SETTLEMENT_PENDING' | 'SETTLED'
    total: string
    cash: string
    base: string
    value: string
    lossPaid: string
    leaderFees: string
    bondDue: string
    dust: string | null
    deposited: string
    claimed: boolean
    allowance: string
    activity: Activity[]
    price: string
  }
export type State = {
  creators: Record<string, CreatorRecord | null>
  liquidity?: {pair:Address; cash:string; base:string}
  amm?: Address
  economyVersion: 2
  chainId: 10143 | 31337
  block: number
  now: number
  factory: Address
  executor: Address
  usdc: Address
  mon: Address
  balance: string
  factoryAllowance: string
  vaults: Vault[]
  workerOnline: boolean
  geminiEnabled?: boolean
}
export type Command =
  | { kind: 'create'; strategy: Strategy }
  | { kind: 'publish'; vault: Address; terms: Terms }
  | { kind: 'approve'; spender: Address; amount: string }
  | { kind: 'deposit' | 'join'; vault: Address; amount: string }
  | {
      kind:
        | 'pause'
        | 'start'
        | 'revoke'
        | 'withdraw'
        | 'cancelJoin'
        | 'activate'
        | 'close'
        | 'claim'
        | 'claimLeader'
      vault: Address
    }
  | { kind: 'faucet' }
