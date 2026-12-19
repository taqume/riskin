import { getAddress } from 'viem'

export function checkRoles(env: NodeJS.ProcessEnv) {
  const deployer = env.DEPLOYER_SIGNER_URL
  const worker = env.WORKER_SIGNER_URL
  if (![deployer, worker].every((url) => url && /^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url)))
    throw Error('Two local testnet signer URLs required')
  if (new URL(deployer!).origin === new URL(worker!).origin)
    throw Error('Use different local signer services')
  if (getAddress(env.DEPLOYER_ADDRESS || '') === getAddress(env.WORKER_ADDRESS || ''))
    throw Error('Use different deployer and executor accounts')
}
