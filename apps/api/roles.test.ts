import test from 'node:test'
import assert from 'node:assert/strict'
import { checkRoles } from '../../scripts/roles.ts'

test('deployment requires distinct signer services and addresses', () => {
  const roles = {
    DEPLOYER_SIGNER_URL: 'http://127.0.0.1:8101',
    WORKER_SIGNER_URL: 'http://127.0.0.1:8102',
    DEPLOYER_ADDRESS: '0x0000000000000000000000000000000000000001',
    WORKER_ADDRESS: '0x0000000000000000000000000000000000000002',
  }
  assert.doesNotThrow(() => checkRoles(roles))
  assert.throws(() => checkRoles({ ...roles, WORKER_SIGNER_URL: roles.DEPLOYER_SIGNER_URL + '/' }))
  assert.throws(() => checkRoles({ ...roles, WORKER_ADDRESS: roles.DEPLOYER_ADDRESS }))
  assert.throws(() => checkRoles({ ...roles, WORKER_SIGNER_URL: 'http://example.org:8102' }))
})
