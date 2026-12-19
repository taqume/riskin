import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { encodeDeployData, type Address, type Hex } from 'viem'
import { FactoryAbi } from '../packages/chain/abi.ts'

export function factoryCode(mode?: string): Hex {
  const name = mode === 'dex' ? 'FactoryV4' : mode === 'amm' ? 'FactoryV3' : 'Factory'
  return JSON.parse(readFileSync('contracts/out/'+name+'.sol/'+name+'.json','utf8')).bytecode.object
}
export function creationData(bytecode: Hex, executor: Address, mode?: string) {
  if (mode !== 'dex') return encodeDeployData({abi:FactoryAbi,bytecode,args:[executor]})
  const core = createRequire(import.meta.url)('@uniswap/v2-core/build/UniswapV2Factory.json')
  return encodeDeployData({
    bytecode,
    abi:[{type:'constructor',stateMutability:'nonpayable',inputs:[{type:'address'},{type:'bytes'}]}],
    args:[executor,('0x'+core.bytecode) as Hex],
  })
}
