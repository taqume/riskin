import { getAddress, isAddress, keccak256, zeroAddress, type Address, type Hex } from 'viem'
import { creationData } from '../venue.ts'

export function deployment(env: NodeJS.ProcessEnv, bytecode: Hex) {
  function role(value?: string) {
    if (!value || !isAddress(value) || value === zeroAddress) throw Error('Check signer address')
    return getAddress(value)
  }
  const from = role(env.DEPLOYER_ADDRESS)
  const executor = role(env.WORKER_ADDRESS)
  if (from === executor) throw Error('Separate signer roles required')
  const data = creationData(bytecode,executor,env.RISKIN_MARKET)
  return { from, executor, data, digest: keccak256(data) }
}

export function verifyCreation(
  plan: ReturnType<typeof deployment>,
  tx: {
    chainId?: number
    from: Address
    to: Address | null
    input: Hex
    value: bigint
  },
) {
  if (
    tx.chainId !== 10143 ||
    getAddress(tx.from) !== plan.from ||
    tx.to !== null ||
    tx.value !== 0n ||
    keccak256(tx.input) !== plan.digest
  )
    throw Error('Unexpected deployment transaction')
}
