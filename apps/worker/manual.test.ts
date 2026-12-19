import test from 'node:test'
import assert from 'node:assert/strict'
import { decodeFunctionData, zeroAddress, zeroHash } from 'viem'
import { VaultAbi } from '../../packages/chain/abi.ts'
import { describeOrder, type Order } from './manual.ts'

test('manual orders display the same direction and units as the encoded swap', () => {
  for (const buy of [true, false]) {
    const args = [
      buy,
      buy ? 10000000n : 5000000000000000000n,
      buy ? 10000000000000000000n : 5000000n,
      1234n,
      1n,
      zeroHash,
    ] as const
    const tx = describeOrder({ address: zeroAddress, functionName: 'executeSwap', args })
    assert.equal(tx.amount, buy ? '10 tUSDC' : '5 tMON')
    assert.equal(tx.minimum, buy ? '10 tMON' : '5 tUSDC')
    assert.equal(tx.expires, 1234000)
    const decoded = decodeFunctionData({ abi: VaultAbi, data: tx.data })
    assert.equal(decoded.functionName, 'executeSwap')
    assert.deepEqual(decoded.args, args)
  }
  for (const functionName of ['activate', 'close'] as const) {
    const { data } = describeOrder({ address: zeroAddress, functionName })
    assert.equal(decodeFunctionData({ abi: VaultAbi, data }).functionName, functionName)
  }
  assert.throws(() => describeOrder({ address: zeroAddress, functionName: 'withdraw' } as unknown as Order))
})
