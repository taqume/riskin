import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  getAddress,
  type Address,
  type Hex,
} from 'viem'
import { monadTestnet } from 'viem/chains'
import { ankr, foundation, infra, publicReads } from './monad.ts'
import { parseAbi } from 'viem'
import { FactoryAbi } from './abi.ts'
import { readFileSync } from 'node:fs'

const port=Number(process.env.ANVIL_PORT??18545)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid Anvil port')
export const local = 'http://127.0.0.1:'+port
export const testnet = foundation
const testnetReads = process.env.RPC_URL ? publicReads([process.env.RPC_URL]) : publicReads([infra, foundation], ankr, true, true)
export function context(id = Number(process.env.CHAIN_ID ?? 31337), batchViews = false) {
  if (id !== 10143 && id !== 31337) throw Error('Only Anvil or Monad Testnet')
  const url = id === 31337 ? local : process.env.RPC_URL || infra
  const chain = defineChain({
    id,
    ...(id === 10143 && batchViews ? { contracts: monadTestnet.contracts } : {}),
    name: id === 31337 ? 'Anvil' : 'Monad Testnet',
    nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
    rpcUrls: { default: { http: [url] } },
  })
  const rpc = createPublicClient({
    chain,
    transport: id === 10143 ? testnetReads : http(url, { batch: { wait: 5, batchSize: 1000 } }),
    ...(id === 10143 && batchViews ? { batch: { multicall: { wait: 8 } } } : {}),
    cacheTime: 0,
    pollingInterval: id === 10143 ? 1500 : 250,
  })
  return { rpc, chain }
}
export const { rpc, chain } = context()
export const dexMode = process.env.RISKIN_MARKET === 'dex'
export const ammMode = dexMode || process.env.RISKIN_MARKET === 'amm'
export const path = '.runtime/' + chain.id + (dexMode ? '.dex.json' : ammMode ? '.amm.json' : '.json')
export async function marketAddress(factory: Address) {
  if (!ammMode) return undefined
  const amm=await rpc.readContract({address:factory,abi:parseAbi(['function amm() view returns(address)']),functionName:'amm'})
  if(!await rpc.getCode({address:amm})) throw Error('Missing AMM')
  return amm
}
export type Manifest = {
  pair?: Address
  dex?: Address
  amm?: Address
  factory: Address
  executor: Address
  usdc: Address
  mon: Address
  chainId: number
  block: number
  hash: Hex
  abiVersion: number
  commit: string
}
export async function manifest() {
  const data: Manifest = JSON.parse(readFileSync(path, 'utf8'))
  if (
    data.chainId !== chain.id ||
    (await rpc.getChainId()) !== chain.id ||
    !(await rpc.getCode({ address: data.factory }))
  )
    throw Error('Check chain and deployment')
  if (
    data.abiVersion !== 2 ||
    (await rpc.readContract({ address: data.factory, abi: FactoryAbi, functionName: 'ECONOMY_VERSION' })) !==
      2n
  )
    throw Error('Expected a version 2 factory. Keep legacy deployments separate.')
  await Promise.all(
    (['usdc', 'mon', 'executor'] as const).map(async (field) => {
      const address = await rpc.readContract({ address: data.factory, abi: FactoryAbi, functionName: field })
      if (getAddress(data[field]) !== getAddress(address)) throw Error('Factory manifest mismatch')
    }),
  )
  const receipt = await rpc.getTransactionReceipt({ hash: data.hash })
  if (receipt.status !== 'success' || receipt.contractAddress?.toLowerCase() !== data.factory.toLowerCase())
    throw Error('Deployment mismatch')
  if (data.amm !== await marketAddress(data.factory)) throw Error('Market mismatch')
  if (dexMode) {
    const abi = parseAbi(['function pair() view returns(address)','function dex() view returns(address)','function getPair(address,address) view returns(address)','function token0() view returns(address)','function token1() view returns(address)'])
    const [dex,pair,adapterPair] = await Promise.all([
      rpc.readContract({address:data.factory,abi,functionName:'dex'}),
      rpc.readContract({address:data.factory,abi,functionName:'pair'}),
      rpc.readContract({address:data.amm!,abi,functionName:'pair'}),
    ])
    const [found,a,b] = await Promise.all([
      rpc.readContract({address:dex,abi,functionName:'getPair',args:[data.usdc,data.mon]}),
      rpc.readContract({address:pair,abi,functionName:'token0'}),
      rpc.readContract({address:pair,abi,functionName:'token1'}),
    ])
    if (found!==pair || adapterPair!==pair || [a,b].sort().join()!==[data.usdc,data.mon].sort().join())
      throw Error('Unexpected Uniswap V2 pair')
    data.pair=pair
    data.dex=dex
  } else if(data.pair || data.dex) throw Error('Unexpected venue')
  return data
}

export async function liquidity(m: Manifest, blockNumber: bigint) {
  if (!m.pair) return
  const [r0,r1] = await rpc.readContract({address:m.pair,blockNumber,
    abi:parseAbi(['function getReserves() view returns(uint112,uint112,uint32)']),functionName:'getReserves'})
  if (!r0 || !r1) throw Error('Empty pair')
  const [cash,base] = BigInt(m.usdc)<BigInt(m.mon) ? [r0,r1] : [r1,r0]
  return {pair:m.pair,cash:String(cash),base:String(base)}
}
export async function signer(index: number) {
  const role = index === 0 ? 'DEPLOYER' : 'WORKER'
  const url = chain.id === 31337 ? local : process.env[role + '_SIGNER_URL']
  if (!url || !/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url) || (chain.id === 10143 && index > 1))
    throw Error('Dedicated local signer required')
  const wallet = createWalletClient({ chain, transport: http(url, { retryCount: 0 }) })
  if ((await wallet.getChainId()) !== chain.id) throw Error('Wrong signer network')
  const account =
    chain.id === 31337
      ? (await wallet.getAddresses())[index]
      : getAddress(process.env[role + '_ADDRESS'] || '')
  if (!account || !(await rpc.getBalance({ address: account }))) throw Error('Missing signer or test gas')
  return { account, wallet }
}
export async function confirmed(hash: Hex) {
  const receipt = await rpc.waitForTransactionReceipt({ hash, timeout: 45000 })
  if (receipt.status !== 'success') throw Error('Transaction reverted ' + hash)
  return receipt
}
