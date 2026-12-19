import { formatUnits } from 'viem'
export const formatAmount = (x: bigint, decimals = 6) => formatUnits(x, decimals)
export function parseAmount(text: string, decimals = 6) {
  if (!/^\d+(\.\d+)?$/.test(text) || text.length > 78) throw Error('Use a positive decimal amount')
  const [whole, fraction = ''] = text.split('.')
  if (fraction.length > decimals) throw Error('Too many decimal places')
  return BigInt(whole + fraction.padEnd(decimals, '0'))
}
export interface Inputs {
  total: bigint
  amount: bigint
  collateral: bigint
  lossBps: bigint
  feeBps: bigint
}
const min = (a: bigint, b: bigint) => (a < b ? a : b)
const B = 10000n
export function outcome({ total, amount, collateral, feeBps, lossBps, value }: Inputs & { value: bigint }) {
  if (
    total <= 0n ||
    amount < 0n ||
    amount > total ||
    value < 0n ||
    collateral < 0n ||
    feeBps < 0n ||
    feeBps > B ||
    lossBps < 0n ||
    lossBps > B
  )
    throw Error('Invalid pool terms')
  const loss = total > value ? total - value : 0n
  const lossPaid = min(collateral, (loss * lossBps) / B)
  const gross = (value * amount) / total
  const cover = (lossPaid * amount) / total
  const fee = gross > amount ? ((gross - amount) * feeBps) / B : 0n
  const claim = gross + cover - fee
  const { maximum, threshold } = protection(total, collateral, lossBps)
  return {
    gross,
    cover,
    fee,
    claim,
    net: claim - amount,
    lossPaid,
    bondReturn: collateral - lossPaid,
    maxCover: (maximum * amount) / total,
    exhaustion: threshold,
  }
}
export function previewOutcome(p: Inputs & { returnBps: bigint }) {
  if (p.returnBps < -B || p.returnBps > B) throw Error('Return outside simulation range')
  return outcome({ ...p, value: (p.total * (B + p.returnBps)) / B })
}

export function protection(total: bigint, collateral: bigint, lossBps: bigint) {
  if (total < 0n || collateral < 0n || lossBps < 0n || lossBps > B) throw Error('Invalid protection')
  const maximum = min(collateral, (total * lossBps) / B)
  const threshold = lossBps ? (collateral * B + lossBps - 1n) / lossBps : null
  const exhaustionBps =
    threshold !== null && total > 0n && threshold <= total ? (threshold * B + total - 1n) / total : null
  return { maximum, threshold, exhaustionBps }
}
export function markToMarket(cash: bigint, base: bigint, price: bigint) {
  return cash + (base * price) / 10n ** 18n
}
export function returnBps(total: bigint, value: bigint) {
  return total > 0n ? ((value - total) * B) / total : null
}

export function parsePercent(input: string) {
  try {
    const n = parseAmount(input.trim().replace(',', '.'), 2)
    return n <= 10000n ? Number(n) : null
  } catch {
    return null
  }
}

/** Includes both claimed and unclaimed participant entitlements. */
export function totalEntitlement(value: bigint, compensation: bigint, fees: bigint, dust: bigint) {
  if ([value, compensation, fees, dust].some((x) => x < 0n) || value + compensation < fees + dust)
    throw Error('Inconsistent settlement')
  return value + compensation - fees - dust
}

/** Publication is stricter than historical reads. Ceiling is in atomic tUSDC. */
export function minimumCollateral(maxTotal: bigint, lossBps: bigint) {
  if (maxTotal <= 0n || lossBps <= 0n || lossBps > B) throw Error('Invalid capacity or loss share')
  return (maxTotal * lossBps + B - 1n) / B
}

export function validateBacking({
  maxTotal,
  lossBps,
  collateral,
  feeBps,
  feeCapBps,
}: Omit<Inputs, 'amount' | 'total'> & { maxTotal: bigint; feeCapBps: bigint }) {
  if (maxTotal <= 0n || maxTotal > 1_000_000_000_000n) return 'capacity'
  if (lossBps <= 0n || lossBps > B) return 'loss'
  if (feeBps < 0n || feeBps > lossBps || feeBps > feeCapBps || feeCapBps > B) return 'fee'
  if (collateral < minimumCollateral(maxTotal, lossBps) || collateral > 1_000_000_000_000n)
    return 'collateral'
  return null
}
