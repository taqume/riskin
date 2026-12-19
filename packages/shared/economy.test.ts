import test from 'node:test'
import assert from 'node:assert/strict'
import rows from './vectors.json' with { type: 'json' }
import {
  minimumCollateral,
  validateBacking,
  totalEntitlement,
  outcome,
  previewOutcome,
  parseAmount,
  protection,
  parsePercent,
} from './economy.ts'
const u = 1000000n
const rules = { collateral: 200n * u, feeBps: 2000n, lossBps: 2000n }
for (const row of rows)
  test('§7.4 V=' + row[0], () => {
    const [v, a, b, c, fees, bond, paid] = row.map((x) => BigInt(x) * u)
    const parts = [100n, 400n, 500n].map((q) =>
      outcome({ ...rules, total: 1000n * u, value: v, amount: q * u }),
    )
    assert.deepEqual(
      parts.map((x) => x.claim),
      [a, b, c],
    )
    assert.equal(
      parts.reduce((s, x) => s + x.fee, 0n),
      fees,
    )
    assert.equal(parts[0].bondReturn, bond)
    assert.equal(parts[0].lossPaid, paid)
    assert.equal(totalEntitlement(v, paid, fees, 0n), a + b + c)
  })
test('planned participation counted once and capped', () => {
  for (const [total, cap] of [
    [500n, 20n],
    [1000n, 20n],
  ]) {
    const x = previewOutcome({ ...rules, total: total * u, amount: 100n * u, returnBps: -2000n })
    assert.equal(x.claim, 84n * u)
    assert.equal(x.net, -16n * u)
    assert.equal(x.maxCover, cap * u)
  }
  for (const delta of [-1n, 0n, 1n])
    assert.equal(
      outcome({ ...rules, total: 1000n * u, value: 500n * u + delta, amount: 1000n * u }).lossPaid,
      100n * u - (delta > 0n ? 1n : 0n),
    )
})
test('exact input and no zero division', () => {
  for (const x of ['1e5', '-1', '0.0000001', '']) assert.throws(() => parseAmount(x))
  assert.equal(parseAmount('0.000001'), 1n)
  assert.throws(() => outcome({ ...rules, total: 0n, value: 0n, amount: 0n }))
})
test('small pools cannot exhaust excess collateral', () => {
  assert.deepEqual(protection(100n * u, 100n * u, 2000n), {
    maximum: 20n * u,
    threshold: 500n * u,
    exhaustionBps: null,
  })
  assert.equal(protection(500n * u, 100n * u, 2000n).exhaustionBps, 10000n)
  assert.equal(protection(1000n * u, 200n * u, 2000n).exhaustionBps, 10000n)
  assert.equal(protection(1000n * u, 100n * u, 0n).maximum, 0n)
})
test('exact percent input without floating point rounding', () => {
  assert.equal(parsePercent('0.29'), 29)
  assert.equal(parsePercent('1,15'), 115)
  assert.equal(parsePercent('0.001'), null)
  assert.equal(parsePercent('100.01'), null)
})

test('full capacity backing rounds up, payout rounds down', () => {
  for (const [p, f, r, c] of [
    [1000n, 500n, 500n, 50n],
    [1000n, 1000n, 1000n, 100n],
    [1000n, 1500n, 1500n, 150n],
    [1000n, 2000n, 2000n, 200n],
    [1000n, 2000n, 3000n, 300n],
    [5000n, 2000n, 2000n, 1000n],
  ]) {
    const x = { maxTotal: p * u, feeBps: f, lossBps: r, collateral: c * u, feeCapBps: 3000n }
    assert.equal(minimumCollateral(x.maxTotal, r), x.collateral)
    assert.equal(validateBacking(x), null)
    assert.equal(validateBacking({ ...x, collateral: x.collateral - 1n }), 'collateral')
    assert.equal(validateBacking({ ...x, feeBps: 0n, collateral: x.collateral + 1n }), null)
  }
  const base = { ...rules, maxTotal: 1000n * u, feeCapBps: 3000n }
  for (const lossBps of [0n, 10001n, 1000n, 3000n]) assert.ok(validateBacking({ ...base, lossBps }))
  assert.equal(validateBacking({ ...base, feeCapBps: 1999n }), 'fee')
  assert.equal(minimumCollateral(1001n, 2000n), 201n)
  assert.equal(outcome({ ...rules, total: 1001n, amount: 1001n, value: 0n, collateral: 201n }).lossPaid, 200n)
  for (const total of [100n * u, 500n * u, 1000n * u]) {
    for (const ret of [2000n, -2000n, -8000n, -10000n]) {
      const x = previewOutcome({ ...rules, total, amount: 100n * u, returnBps: ret })
      assert.equal(x.net, ret * 8000n)
      assert.equal(x.lossPaid + x.bondReturn, 200n * u)
    }
  }
})
