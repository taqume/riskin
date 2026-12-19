// Public read-only candidate check. Missing bytecode, identity or bidirectional
// quotes are grounds to stop. A quote alone is never proof of execution.
import { createPublicClient, http, parseAbi, zeroAddress, type Address } from 'viem'
import { monadTestnet } from 'viem/chains'
import { foundation, infra, ankr } from '../packages/chain/monad.ts'
const cash = '0x29eb33bafd49fdfd4fde23ac9ba5e6a199b060ed'
const base = '0x1646c2f97232a2d3de4d804eb6f58b204bc8c031'
const pairs = [
  ['zkSwap V2', '0x095f464b7a6a45b4f03abb32e7c42e05f0c58e9b', '0x3be99db246c81df2bd8dc0d708e03f64e1a84917'],
  ['LFJ V1', '0xe32d45c2b1c17a0fe0de76f1ebfa7c44b7810034', '0x4face5b0ef2757ceb9151d14c036a1135931c70e'],
] as const
const abi = parseAbi([
  'function factory() view returns(address)',
  'function getPair(address,address) view returns(address)',
  'function getReserves() view returns(uint112,uint112,uint32)',
  'function decimals() view returns(uint8)',
  'function getAmountsOut(uint256,address[]) view returns(uint256[])',
])
let checked = false
for (const [i, url] of (process.env.RPC_URL ? [process.env.RPC_URL] : [infra, foundation, ankr]).entries()) {
  const rpc = createPublicClient({
    chain: monadTestnet,
    transport: http(url, { retryCount: 0, timeout: 6000 }),
  })
  try {
    if ((await rpc.getChainId()) !== 10143) throw Error()
    const blockNumber = await rpc.getBlockNumber()
    console.log('10143 block', String(blockNumber))
    const read = (address: Address) => ({ address, abi, blockNumber })
    for (const address of [cash, base] as const)
      console.log(address, await rpc.readContract({ ...read(address), functionName: 'decimals' }))
    for (const [label, address] of [
      ['LFJ 2.2 Factory', '0xb43120c4745967fa9b93e79c149e66b0f2d6fe0c'],
      ['LFJ 2.2 Router', '0x18556da13313f3532c54711497a8fedac273220e'],
      ['zkSwap V3 Factory', '0x14df23f5dfc0d0cf781fbc552443ab9ff33bb9d4'],
      ['zkSwap SmartRouter', '0x911418378663b093a81e4b84ca5bb0b910816935'],
    ] as const)
      console.log(label, 'bytecode', !!(await rpc.getCode({ address, blockNumber })))
    for (const [label, factory, router] of pairs) {
      const code = async (address: Address) => !!(await rpc.getCode({ address, blockNumber }))
      const f = await code(factory),
        r = await code(router)
      console.log(label, { factory: f, router: r })
      if (!f || !r) continue
      if ((await rpc.readContract({ ...read(router), functionName: 'factory' })).toLowerCase() !== factory)
        continue
      const pair = await rpc.readContract({ ...read(factory), functionName: 'getPair', args: [cash, base] })
      console.log('pair', pair)
      if (pair === zeroAddress || !(await code(pair))) continue
      console.log('reserves', await rpc.readContract({ ...read(pair), functionName: 'getReserves' }))
      for (const [amount, path] of [
        [1000000n, [cash, base]],
        [10n ** 18n, [base, cash]],
      ] as const)
        console.log(
          'quote',
          await rpc.readContract({ ...read(router), functionName: 'getAmountsOut', args: [amount, path] }),
        )
    }
    checked = true
    break
  } catch (e) {
    console.warn(
      'Candidate check incomplete, endpoint',
      i + 1,
      /429|limit/i.test(String(e)) ? 'limited' : 'unavailable or incompatible',
    )
  }
}
if (!checked) process.exitCode = 1
