import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { encodeFunctionData, formatUnits, getAddress, isHash, type Address, type Hex } from 'viem'
import { VaultAbi } from '../../packages/chain/abi.ts'
import { rpc, chain } from '../../packages/chain/node.ts'

export type Order =
  | {
      address: Address
      functionName: 'executeSwap'
      args: readonly [boolean, bigint, bigint, bigint, bigint, Hex]
    }
  | { address: Address; functionName: 'close' | 'activate' }

export function describeOrder(order: Order) {
  if (order.functionName === 'executeSwap') {
    const [buy, amount, min, deadline] = order.args
    return {
      label: buy ? 'tMON al' : 'tMON sat',
      amount: formatUnits(amount, buy ? 6 : 18) + (buy ? ' tUSDC' : ' tMON'),
      minimum: formatUnits(min, buy ? 18 : 6) + (buy ? ' tMON' : ' tUSDC'),
      expires: Number(deadline) * 1000,
      data: encodeFunctionData({ abi: VaultAbi, functionName: 'executeSwap', args: order.args }),
    }
  }
  if (order.functionName !== 'activate' && order.functionName !== 'close') throw Error('Unsupported action')
  return {
    label: order.functionName === 'close' ? 'Dönemi kapat' : 'Dönemi başlat',
    expires: Date.now() + 60000,
    data: encodeFunctionData({ abi: VaultAbi, functionName: order.functionName }),
  }
}

export class NotSigned extends Error {}

// Only worker-generated, simulated orders reach this queue. HTTP clients cannot enqueue calls.
export function manualWallet(account: Address) {
  if (chain.id !== 10143 || getAddress(process.env.WORKER_ADDRESS || '') !== account)
    throw Error('Worker mismatch')
  const host = '127.0.0.1:8792'
  type Request = ReturnType<typeof describeOrder> & { id: string; from: Address; to: Address }
  let pending:
    { request: Request; claimed: boolean; finish: (hash?: Hex, uncertain?: boolean) => void } | undefined
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    function reply(code: number, value: unknown = {}) {
      res.writeHead(code, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(value))
    }
    if (req.headers.host !== host) return reply(403)
    if (req.method === 'GET') {
      const asset = new Map([
        ['/', ['scripts/sign/worker.html', 'text/html;charset=utf-8']],
        ['/worker.js', ['scripts/sign/worker.js', 'text/javascript']],
        ['/style.css', ['scripts/sign/style.css', 'text/css']],
        ['/brand.svg', ['apps/web/public/riskin-header.svg', 'image/svg+xml']],
      ]).get(req.url ?? '')
      if (!asset) return reply(404)
      res.writeHead(200, { 'Content-Type': asset[1] })
      res.end(readFileSync(asset[0]))
      return
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json'
    )
      return reply(403)
    try {
      let body = ''
      for await (const part of req) {
        body += part
        if (body.length > 300) return reply(413)
      }
      const { id, hash } = JSON.parse(body)
      const job = pending
      if (req.url === '/poll') return reply(200, { account, order: job?.request, claimed: job?.claimed })
      if (!job || job.request.id !== id) return reply(409)
      if (req.url === '/take' && !job.claimed && Date.now() + 3000 < job.request.expires) {
        job.claimed = true
        return reply(200, job.request)
      }
      if (!job.claimed) return reply(409)
      if (req.url === '/decline') {
        job.finish()
        return reply(200)
      }
      if (req.url === '/sent' && isHash(hash)) {
        const tx = await rpc.getTransaction({ hash })
        if (
          tx.chainId !== 10143 ||
          getAddress(tx.from) !== account ||
          !tx.to ||
          getAddress(tx.to) !== job.request.to ||
          tx.value !== 0n ||
          tx.input !== job.request.data
        )
          return reply(409)
        job.finish(hash)
        return reply(200)
      }
      return reply(409)
    } catch {
      return reply(409)
    }
  })
  server.listen(8792, '127.0.0.1', () => console.log('Manual worker approval · http://' + host))
  return {
    writeContract(order: Order) {
      const request = {
        ...describeOrder(order),
        id: randomUUID(),
        from: account,
        to: getAddress(order.address),
      }
      return new Promise<Hex>((resolve, reject) => {
        if (pending || request.expires <= Date.now()) return reject(new NotSigned())
        const timer = setTimeout(
          () => pending?.finish(undefined, pending.claimed),
          request.expires - Date.now() + 15000,
        )
        pending = {
          request,
          claimed: false,
          finish(hash, uncertain) {
            if (pending?.request.id !== request.id) return
            clearTimeout(timer)
            pending = undefined
            if (hash) resolve(hash)
            else reject(uncertain ? Error('Unknown broadcast') : new NotSigned())
          },
        }
      })
    },
  }
}
