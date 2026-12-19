import { message } from './messages.ts'
import { t } from './i18n.ts'
// Display-only formatting. All money stays bigint (atomic units) until rendered.
import { parseAmount } from '../../../../packages/shared/economy.ts'

export const USDC = 6
export const MON = 18
export const MINUS = '−'

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, t(',', '.'))

/** Atomic integer -> grouped decimal string, truncated (never rounded up) to `frac` places. */
export function units(x: bigint | string, decimals = USDC, frac = 2): string {
  const v = typeof x === 'bigint' ? x : BigInt(x || '0')
  const neg = v < 0n
  const abs = neg ? -v : v
  const base = 10n ** BigInt(decimals)
  const whole = abs / base
  let fraction = (abs % base).toString().padStart(decimals, '0').slice(0, frac)
  if (frac > 2) fraction = fraction.replace(/0+$/, '').padEnd(2, '0')
  const text = group(whole.toString()) + (frac > 0 ? t('.', ',') + fraction : '')
  return (neg ? MINUS : '') + text
}

/** Full precision, for titles and tooltips. */
export function exact(x: bigint | string, decimals = USDC): string {
  const v = typeof x === 'bigint' ? x : BigInt(x || '0')
  const neg = v < 0n
  const abs = neg ? -v : v
  const base = 10n ** BigInt(decimals)
  const fraction = (abs % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return (neg ? MINUS : '') + group((abs / base).toString()) + (fraction ? t('.', ',') + fraction : '')
}

/** Signed amount with explicit + / − (non-color cue). */
export function signed(x: bigint, decimals = USDC, frac = 2): string {
  if (x === 0n) return units(0n, decimals, frac)
  return x > 0n ? '+' + units(x, decimals, frac) : units(x, decimals, frac)
}

export function tone(x: bigint): 'profit' | 'loss' | '' {
  return x > 0n ? 'profit' : x < 0n ? 'loss' : ''
}

/** Basis points -> "20%" / "12.5%" */
export function pct(bps: number | bigint, signedOut = false): string {
  const n = Number(bps)
  const abs = Math.abs(n) / 100
  const value = Number.isInteger(abs) ? abs.toFixed(0) : abs.toFixed(2).replace(/0$/, '')
  const text = t(value + '%', '%' + value.replace('.', ','))
  if (!signedOut || n === 0) return n < 0 ? MINUS + text : text
  return (n > 0 ? '+' : MINUS) + text
}

/** Decimal input text -> atomic bigint (shared parser), with friendly result. */
export function readAmount(text: string, decimals = USDC): { value: bigint | null; error: string | null } {
  let t = text.trim()
  // A decimal comma must never silently multiply the signed amount.
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(t) || /^\d{1,3}(,\d{3}){2,}$/.test(t)) t = t.replaceAll(',', '')
  else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) t = t.replaceAll('.', '').replace(',', '.')
  else if (/^[1-9]\d{0,2},\d{3}$/.test(t))
    return { value: null, error: message('Ambiguous amount. Use a decimal point and no grouping.') }
  else if (/^\d+,\d+$/.test(t)) t = t.replace(',', '.')
  if (!t) return { value: null, error: null }
  try {
    return { value: parseAmount(t, decimals), error: null }
  } catch (e) {
    return { value: null, error: message(e instanceof Error ? e.message : 'Invalid amount') }
  }
}

/** Atomic -> plain decimal text for inputs (no grouping). */
export function toInput(x: bigint | string, decimals = USDC): string {
  return exact(x, decimals).replaceAll(t(',', '.'), '').replace(t('.', ','), '.').replace(MINUS, '-')
}

export function short(addr?: string, lead = 6, tail = 4): string {
  if (!addr) return ''
  return addr.length <= lead + tail + 1 ? addr : `${addr.slice(0, lead)}…${addr.slice(-tail)}`
}

export function duration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—'
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = Math.round(minutes % 60)
  const parts: string[] = []
  if (d) parts.push(`${d} ${t('d', 'g')}`)
  if (h) parts.push(`${h} ${t('h', 'sa')}`)
  if (m && d === 0) parts.push(`${m} ${t('min', 'dk')}`)
  return parts.join(' ') || '—'
}

export function countdown(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (d) return `${d}${t('d', 'g')} ${h}${t('h', 'sa')}`
  if (h) return `${h}${t('h', 'sa')} ${String(m).padStart(2, '0')}${t('m', 'dk')}`
  return `${m}${t('m', 'dk')} ${String(r).padStart(2, '0')}${t('s', 'sn')}`
}

export function dateTime(unix: number): string {
  return new Date(unix * 1000).toLocaleString(t('en-US', 'tr-TR'), {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function timeOnly(unix: number): string {
  return new Date(unix * 1000).toLocaleTimeString(t('en-US', 'tr-TR'), {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
}

export function ago(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  if (s < 5) return t('just now', 'şimdi')
  if (s < 60) return `${s}${t('s ago', ' sn önce')}`
  if (s < 3600) return `${Math.floor(s / 60)}${t('m ago', ' dk önce')}`
  if (s < 86400) return `${Math.floor(s / 3600)}${t('h ago', ' sa önce')}`
  return `${Math.floor(s / 86400)}${t('d ago', ' g önce')}`
}

export const CHAINS: Record<number, { name: string; short: string; explorer: string | null }> = {
  10143: { name: 'Monad Testnet', short: 'Monad Testnet', explorer: 'https://testnet.monadscan.com' },
  31337: {
    get name() {
      return t('Local Anvil (31337)', 'Yerel Anvil (31337)')
    },
    get short() {
      return t('Local network', 'Yerel ağ')
    },
    explorer: null,
  },
}

export function explorerTx(chainId: number | undefined, hash: string): string | null {
  const c = chainId ? CHAINS[chainId] : undefined
  return c?.explorer ? `${c.explorer}/tx/${hash}` : null
}

export function explorerAddress(chainId: number | undefined, address: string): string | null {
  const c = chainId ? CHAINS[chainId] : undefined
  return c?.explorer ? `${c.explorer}/address/${address}` : null
}
