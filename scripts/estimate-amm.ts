// Read-only. Cost at the observed gas price, not a fee guarantee.
import { factoryCode } from './venue.ts'
import { formatEther } from 'viem'
import { chain, rpc } from '../packages/chain/node.ts'
import { deployment } from './sign/deployment.ts'
if (chain.id !== 10143) throw Error('Use CHAIN_ID=10143')
const { from, executor, data } = deployment(
  process.env,
  factoryCode(process.env.RISKIN_MARKET === 'dex' ? 'dex' : 'amm'),
)
try {
  if ((await rpc.getChainId()) !== 10143) throw Error()
  const gas = await rpc.estimateGas({ account: from, data, value: 0n })
  const price = await rpc.getGasPrice()
  console.log({
    block: String(await rpc.getBlockNumber()),
    gas: String(gas),
    gasPrice: String(price),
    testMON: formatEther(gas * price),
    funded: (await rpc.getBalance({ address: from })) >= gas * price,
    executorHasGas: !!(await rpc.getBalance({ address: executor })),
  })
} catch {
  console.error('Testnet estimate unavailable')
  process.exitCode = 1
}
