import { getAddress, parseEther } from 'viem'
import { chain, rpc, signer, confirmed } from '../packages/chain/node.ts'
if (chain.id !== 31337 || (await rpc.getChainId()) !== 31337) throw Error('Only local Anvil')
const to = getAddress(process.argv[2])
const { wallet, account } = await signer(9)
if ((await rpc.getBalance({ address: to })) < parseEther('0.1')) {
  await confirmed(await wallet.sendTransaction({ account, to, value: parseEther('1') }))
}
console.log('Local gas ready')
