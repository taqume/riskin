import { checkRoles } from './roles.ts'
import { context } from '../packages/chain/node.ts'
const { rpc } = context(10143)
const id = await rpc.getChainId()
if (id !== 10143) throw Error('Not Monad Testnet')
let rolesConfigured = false
try {
  checkRoles(process.env)
  rolesConfigured = true
} catch {
  // Report missing or invalid settings without logging environment values.
}
console.log({
  rolesConfigured,
  chainId: id,
  block: String(await rpc.getBlockNumber()),
  deployerConfigured: Boolean(process.env.DEPLOYER_SIGNER_URL),
  workerConfigured: Boolean(process.env.WORKER_SIGNER_URL),
})
