import { custom, http } from 'viem'
import { monadTestnet } from 'viem/chains'
import { rpcError } from './rpcError.ts'

// https://docs.monad.xyz/developer-essentials/testnet — Foundation archive nodes.
export const foundation = monadTestnet.rpcUrls.default.http[0]
export const infra = 'https://rpc-testnet.monadinfra.com'
export const ankr = 'https://rpc.ankr.com/monad_testnet'
type Query = { method: string; params?: readonly unknown[] }
type Read = (q: Query) => Promise<unknown>
const allowed = new Set([
  'eth_chainId',
  'eth_blockNumber',
  'eth_call',
  'eth_getBalance',
  'eth_getCode',
  'eth_getTransactionReceipt',
  'eth_getTransactionByHash',
  'eth_getTransactionCount',
  'eth_getBlockByNumber',
  'eth_getBlockByHash',
  'eth_getLogs',
  'eth_estimateGas',
  'eth_gasPrice',
  'eth_feeHistory',
  'eth_maxPriorityFeePerGas',
])

function temporary(e: unknown) {
  const err = e as { status?: number; name?: string }
  if (err?.status) return [408, 429, 500, 502, 503, 504].includes(err.status)
  return rpcError(e).limited || err?.name === 'TimeoutError' || err?.name === 'HttpRequestError'
}

export function monadReader(endpoints: Read[], latest?: Read, preferLatest = false, records = false) {
  const nodes = endpoints.map((read) => ({ read, until: 0, checked: 0 }))
  const standby = latest && { read: latest, until: 0, checked: 0 }
  let head: string | undefined
  let headUntil = 0
  let next = 0
  // One queue for all clients in this process, with room for wallet traffic.
  async function pace() {
    const delay = Math.max(0, next - Date.now())
    next = Date.now() + delay + 150
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
  }
  return {
    async request(query: Query, retry = true): Promise<unknown> {
      if (!allowed.has(query.method)) throw Error('Monad RPC is read-only')
      const block = query.params?.[1]
      const latestHeader = query.method === 'eth_getBlockByNumber' && query.params?.[0] === 'latest'
      const liveView = ['eth_call', 'eth_getBalance', 'eth_getCode', 'eth_getTransactionCount'].includes(
        query.method,
      )
      // Headers, receipts and logs do not need historical EVM state.
      const record =
        records &&
        [
          'eth_getBlockByNumber',
          'eth_getBlockByHash',
          'eth_getLogs',
          'eth_getTransactionReceipt',
          'eth_getTransactionByHash',
        ].includes(query.method)
      const recent =
        record ||
        latestHeader ||
        ['eth_chainId', 'eth_blockNumber', 'eth_gasPrice'].includes(query.method) ||
        (liveView && (block === 'latest' || (head && headUntil > Date.now() && block === head)))
      const eligible = standby && recent ? (preferLatest ? [standby, ...nodes] : [...nodes, standby]) : nodes
      for (const node of eligible) {
        if (node.until > Date.now()) continue
        try {
          await pace()
          if (node.until > Date.now()) continue
          if (node.checked < Date.now() || query.method === 'eth_chainId') {
            const id = await node.read({ method: 'eth_chainId' })
            if (Number(id) !== monadTestnet.id) throw Error('Wrong network')
            node.checked = Date.now() + 60_000
            if (query.method === 'eth_chainId') return id
            await pace()
          }
          const result = await node.read(query)
          if (node === standby && (latestHeader || query.method === 'eth_blockNumber')) {
            const height = latestHeader ? (result as { number?: unknown })?.number : result
            if (typeof height === 'string') {
              head = height
              headUntil = Date.now() + 10_000
            }
          }
          return result
        } catch (e) {
          if (!temporary(e)) throw e
          node.until = Date.now() + 2200
        }
      }
      if (retry) {
        await new Promise((resolve) => setTimeout(resolve, 2300))
        return this.request(query, false)
      }
      throw Error('Monad Testnet RPC temporarily unavailable')
    },
  }
}

export function publicReads(urls: string[], latest?: string, preferLatest = false, records = false) {
  const endpoint = (url: string): Read => {
    const transport = http(url, { timeout: 4500, retryCount: 0 })({})
    return (query) => transport.request(query)
  }
  const reader = monadReader(urls.map(endpoint), latest ? endpoint(latest) : undefined, preferLatest, records)
  return custom(reader, { retryCount: 0 })
}
