import test from 'node:test'
import assert from 'node:assert/strict'
import { failedActivity } from './failure.ts'
import type { Activity } from '../../packages/shared/types.ts'

const order: Activity = {
  at: 1,
  action: 'BUY',
  source: 'AI',
  status: 'Decision',
  reason: 'Entry',
  amountIn: '10',
}
const simulation = 'Simulation rejected by vault policy'
test('a timeout after policy approval must block re-submission until reconciliation', () => {
  for (const status of ['Signing', 'Submitted']) {
    const tx: Activity = {
      ...order,
      status,
      policy: 'passed',
      hash: status === 'Submitted' ? '0x1234' : undefined,
    }
    assert.deepEqual(failedActivity(tx, simulation, Error('timeout')), {
      ...tx,
      status: 'Uncertain',
    })
  }
})
test('before signing, unavailable RPC and a policy rejection are distinct', () => {
  assert.equal(failedActivity(order, simulation, Error('timeout')).status, 'Skipped')
  assert.equal(failedActivity(order, simulation, Error('revert LimitExceeded')).policy, 'rejected')
})
