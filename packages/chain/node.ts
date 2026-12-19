import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  getAddress,
  type Address,
  type Hex,
} from 'viem'
import { FactoryAbi } from './abi.ts'
import { readFileSync } from 'node:fs'

export const local = 'http://127.0.0.1:18545'
export const testnet = 'https://testnet-rpc.monad.xyz'
export function context(id = Number(process.env.CHAIN_ID ?? 31337)) {
  if (id !== 10143 && id !== 31337) throw Error('Only Anvil or Monad Testnet')
  const url = id === 31337 ? local : process.env.RPC_URL || testnet
  const chain = defineChain({
    id,
    name: id === 31337 ? 'Anvil' : 'Monad Testnet',
    nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
    rpcUrls: { default: { http: [url] } },
  })
  const rpc = createPublicClient({
    chain,
    transport: http(url, { batch: { wait: 5 } }),
    cacheTime: 0,
    pollingInterval: 250,
  })
  return { rpc, chain }
}
export const { rpc, chain } = context()
export const path = '.runtime/' + chain.id + '.json'
export type Manifest = {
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
  return data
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
