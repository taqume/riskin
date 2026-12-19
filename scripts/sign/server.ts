import { factoryCode } from '../venue.ts'
import { ammMode, marketAddress } from '../../packages/chain/node.ts'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync, renameSync } from 'node:fs'
import { formatEther, getAddress, isHash, type Hex } from 'viem'
import { rpc, chain, manifest, path, type Manifest } from '../../packages/chain/node.ts'
import { FactoryAbi, TestAssetAbi } from '../../packages/chain/abi.ts'
import { deployment, verifyCreation } from './deployment.ts'

process.umask(0o077)
if (chain.id !== 10143 || (await rpc.getChainId()) !== 10143) throw Error('Monad Testnet only')
const plan = deployment(
  process.env,
  factoryCode(process.env.RISKIN_MARKET),
)
const host = '127.0.0.1:8791'
const origin = 'http://' + host
const pending = path.replace('.json','.pending.json')
mkdirSync('.runtime', { recursive: true })
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
type Pending = { digest: Hex; hash?: Hex }
function progress(): Pending | undefined {
  if (!existsSync(pending)) return
  const p = JSON.parse(readFileSync(pending, 'utf8'))
  if (p.digest !== plan.digest || (p.hash && !isHash(p.hash))) throw Error('Pending transaction mismatch')
  return p
}
async function quote() {
  if ((await rpc.getChainId()) !== 10143) throw Error('Wrong network')
  const [balance, worker, gas, price, latest, next] = await Promise.all([
    rpc.getBalance({ address: plan.from }),
    rpc.getBalance({ address: plan.executor }),
    rpc.estimateGas({ account: plan.from, data: plan.data, value: 0n }),
    rpc.getGasPrice(),
    rpc.getTransactionCount({ address: plan.from }),
    rpc.getTransactionCount({ address: plan.from, blockTag: 'pending' }),
  ])
  if (!worker || balance < gas * price || latest !== next)
    throw Error('Check funding and pending transactions')
  return { balance: formatEther(balance), cost: formatEther(gas * price), gas: String(gas), nonce: next }
}
async function confirm(hash: Hex) {
  const tx = await rpc.getTransaction({ hash })
  verifyCreation(plan, tx)
  const receipt = await rpc.getTransactionReceipt({ hash })
  if (receipt.status !== 'success' || !receipt.contractAddress || receipt.blockHash !== tx.blockHash)
    throw Error('Receipt unavailable')
  const factory = getAddress(receipt.contractAddress)
  const read = (functionName: 'executor' | 'usdc' | 'mon') =>
    rpc.readContract({ address: factory, abi: FactoryAbi, functionName })
  const [executor, usdc, mon, version, code] = await Promise.all([
    read('executor'),
    read('usdc'),
    read('mon'),
    rpc.readContract({ address: factory, abi: FactoryAbi, functionName: 'ECONOMY_VERSION' }),
    rpc.getCode({ address: factory }),
  ])
  if (!code || version !== 2n || getAddress(executor) !== plan.executor || usdc === mon)
    throw Error('Unexpected factory')
  for (const [address, decimals] of [
    [usdc, 6],
    [mon, 18],
  ] as const)
    if ((await rpc.readContract({ address, abi: TestAssetAbi, functionName: 'decimals' })) !== decimals)
      throw Error('Invalid token')
  const data: Manifest = {
    executor,
    factory,
    usdc,
    mon,
    chainId: 10143,
    block: Number(receipt.blockNumber),
    hash,
    abiVersion: 2,
    amm: await marketAddress(factory),
    commit,
  }
  writeFileSync(path, JSON.stringify(data, null, 2), { flag: 'wx' })
  unlinkSync(pending)
  return data
}
let verifying = false
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
  )
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  function reply(status: number, data: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(data))
  }
  if (req.headers.host !== host) return reply(403, {})
  try {
    if (req.method === 'GET') {
      const asset = new Map([
        ['/', ['scripts/sign/index.html', 'text/html;charset=utf-8']],
        ['/sign.js', ['scripts/sign/sign.js', 'text/javascript']],
        ['/style.css', ['scripts/sign/style.css', 'text/css']],
        ['/brand.svg', ['apps/web/public/riskin-header.svg', 'image/svg+xml']],
      ]).get(req.url ?? '')
      if (!asset) return reply(404, {})
      const body = req.url==='/' && ammMode ? readFileSync(asset[0],'utf8').replace('Factory v2 dağıtımı',process.env.RISKIN_MARKET==='dex'?'Factory V4 · Uniswap V2 Core · Yeni çift, her iki rezerv 1 milyon · LP kalıcı':'Factory V3 · Ortak AMM · Yeni test tokenları ve birer milyon birim rezerv') : readFileSync(asset[0])
      res.writeHead(200, { 'Content-Type': asset[1] })
      res.end(body)
      return
    }
    if (
      req.method !== 'POST' ||
      req.headers.origin !== origin ||
      req.headers['content-type'] !== 'application/json'
    )
      return reply(403, {})
    let body = ''
    for await (const part of req) {
      body += part
      if (body.length > 300) return reply(413, {})
    }
    const input = JSON.parse(body)
    if (existsSync(path)) {
      const done = await manifest()
      return reply(200, { done })
    }
    const ongoing = progress()
    if (req.url === '/state') {
      const { from, executor, digest } = plan
      return reply(200, {
        from,
        executor,
        digest,
        pending: ongoing,
        quote: ongoing ? undefined : await quote(),
      })
    }
    if (req.url === '/reserve' && !ongoing && input.digest === plan.digest) {
      const current = await quote()
      if (existsSync(path) || current.nonce !== input.nonce || current.cost !== input.cost)
        return reply(409, {})
      writeFileSync(pending, JSON.stringify({ digest: plan.digest }), { flag: 'wx' })
      return reply(200, { data: plan.data })
    }
    if (!ongoing || verifying) return reply(409, {})
    if (req.url === '/cancel' && !ongoing.hash && input.digest === plan.digest) {
      unlinkSync(pending)
      return reply(200, { cancelled: true })
    }
    if (req.url === '/verify' && isHash(input.hash)) {
      verifying = true
      try {
        if (ongoing.hash && input.hash !== ongoing.hash) return reply(409, {})
        if (!ongoing.hash) {
          const transaction = await rpc.getTransaction({ hash: input.hash })
          verifyCreation(plan, transaction)
          writeFileSync(pending + '.new', JSON.stringify({ ...ongoing, hash: input.hash }))
          renameSync(pending + '.new', pending)
        }
        return reply(200, { done: await confirm(input.hash) })
      } finally {
        verifying = false
      }
    }
    return reply(404, {})
  } catch {
    return reply(409, {})
  }
})
server.listen(8791, '127.0.0.1', () => console.log('Monad Testnet · MetaMask · ' + origin))
