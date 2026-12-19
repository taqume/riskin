import { factoryCode, creationData } from './venue.ts'
import { ammMode, marketAddress } from '../packages/chain/node.ts'
import { checkRoles } from './roles.ts'
import { unlinkSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { getAddress } from 'viem'
import { chain, rpc, confirmed, signer, path } from '../packages/chain/node.ts'
import { FactoryAbi, TestAssetAbi } from '../packages/chain/abi.ts'
if (ammMode && existsSync(path)) throw Error('Keep existing AMM deployment')
if ((await rpc.getChainId()) !== chain.id) throw Error('Wrong chain')
if (
  chain.id === 10143 &&
  (process.argv[2] !== '--monad-testnet' ||
    existsSync(path) ||
    existsSync(path.replace('.json','.pending.json')))
)
  throw Error('Explicit --monad-testnet and fresh manifest required')
if (chain.id === 10143) checkRoles(process.env)
const { account, wallet } = await signer(0)
const executor = (await signer(1)).account
const bytecode = factoryCode(process.env.RISKIN_MARKET)
mkdirSync('.runtime', { recursive: true })
const pending = path + '.deploying'
if (ammMode || chain.id === 10143)
  writeFileSync(pending, 'Pending signature. Inspect signer before retrying.', { flag: 'wx' })
const hash = await wallet.sendTransaction({ account, data: creationData(bytecode,executor,process.env.RISKIN_MARKET) })
if (ammMode || chain.id === 10143) writeFileSync(pending, hash)
const receipt = await confirmed(hash)
const factory = getAddress(receipt.contractAddress!)
const read = (functionName: 'usdc' | 'mon') =>
  rpc.readContract({ address: factory, abi: FactoryAbi, functionName })
if ((await rpc.readContract({ address: factory, abi: FactoryAbi, functionName: 'ECONOMY_VERSION' })) !== 2n)
  throw Error('Unexpected factory economics')
const usdc = await read('usdc'),
  mon = await read('mon')
for (const [address, d] of [
  [usdc, 6],
  [mon, 18],
] as const) {
  if ((await rpc.readContract({ address, abi: TestAssetAbi, functionName: 'decimals' })) !== d)
    throw Error('Token mismatch')
}
const data = {
  factory,
  executor,
  usdc,
  mon,
  chainId: chain.id,
  block: Number(receipt.blockNumber),
  hash,
  abiVersion: 2,
  amm: await marketAddress(factory),
  commit: existsSync('.git')
    ? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() + '+working-tree'
    : 'local-build',
}
mkdirSync('.runtime', { recursive: true })
writeFileSync(path, JSON.stringify(data, null, 2))
if (ammMode || chain.id === 10143) unlinkSync(pending)
console.log(data)
