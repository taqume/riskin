import test from 'node:test'
import assert from 'node:assert/strict'
import { deployment, verifyCreation } from '../../scripts/sign/deployment.ts'
import { zeroAddress } from 'viem'

const env = {
  DEPLOYER_ADDRESS: '0x0000000000000000000000000000000000000001',
  WORKER_ADDRESS: '0x0000000000000000000000000000000000000002',
}
test('MetaMask creation binds sender, network, bytecode, executor and zero value', () => {
  const plan = deployment(env, '0x1234')
  const tx = { chainId: 10143, from: plan.from, to: null, input: plan.data, value: 0n }
  verifyCreation(plan, tx)
  for (const change of [
    { chainId: 143 },
    { chainId: undefined },
    { from: plan.executor },
    { to: plan.executor },
    { input: '0xabcd' as const },
    { value: 1n },
  ])
    assert.throws(() => verifyCreation(plan, { ...tx, ...change }))
  assert.throws(() =>
    verifyCreation(
      deployment({ ...env, WORKER_ADDRESS: '0x0000000000000000000000000000000000000003' }, '0x1234'),
      tx,
    ),
  )
  for (const address of [zeroAddress, env.DEPLOYER_ADDRESS, 'invalid'])
    assert.throws(() => deployment({ ...env, WORKER_ADDRESS: address }, '0x1234'))
})
