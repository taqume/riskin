import vectors from '../../packages/shared/vectors.json' with { type: 'json' }
import test from 'node:test'
import assert from 'node:assert/strict'
import { units, signed, pct, readAmount, toInput } from './src/lib/format.ts'
import { simulate, stageOf } from './src/lib/pool.ts'
import { setLanguage } from './src/lib/i18n.ts'
import { message } from './src/lib/messages.ts'

const u = 1_000_000n
const terms = {
  total: (900n * u).toString(),
  maxTotal: (1000n * u).toString(),
  collateral: (200n * u).toString(),
  lossBps: 2000,
  feeBps: 2000,
}

test('simulator counts the planned deposit once: 100 at -20% => 84, net -16', () => {
  const r = simulate(terms, 100n * u, -2000)
  assert.equal(r.error, null)
  assert.equal(r.current!.claim, 84n * u)
  assert.equal(r.current!.net, -16n * u)
  assert.equal(r.current!.cover, 4n * u)
})
test('simulator rejects amounts above remaining capacity', () => {
  assert.match(simulate(terms, 101n * u, 0).error ?? '', /capacity/)
})
test('display formatting truncates and signs explicitly', () => {
  assert.equal(units(1234567891n), '1,234.56')
  assert.equal(signed(-16n * u), '−16.00')
  assert.equal(signed(4n * u), '+4.00')
  assert.equal(pct(2000), '20%')
  assert.equal(pct(-1250, true), '−12.5%')
  assert.equal(readAmount('1,000.5').value, 1_000_500_000n)
  assert.ok(readAmount('1e5').error)
})
test('timeline separates decisions, rejections and confirmations', () => {
  const base = { at: 0, source: 'AI' as const, reason: '' }
  assert.equal(stageOf({ ...base, action: 'WAIT', status: 'decision' }), 'decision')
  assert.equal(stageOf({ ...base, action: 'BUY', status: 'rejected: LimitExceeded' }), 'rejected')
  assert.equal(stageOf({ ...base, action: 'BUY', status: 'confirmed', hash: '0xab' }), 'confirmed')
})

test('decimal comma cannot silently increase a wallet transaction', () => {
  assert.equal(readAmount('1,5').value, 1_500_000n)
  assert.equal(readAmount('1.000,50').value, 1_000_500_000n)
  assert.equal(readAmount('0,001').value, 1_000n)
  assert.ok(readAmount('1,000').error)
  assert.ok(readAmount('1,,2').error)
})

test('a top-up previews the whole wallet while adding only new funds to pool capital', () => {
  const position = { ...terms, deposited: String(40n * u) }
  const r = simulate(position, 60n * u, -2000)
  assert.equal(r.poolTotal, 960n * u)
  assert.equal(r.current?.claim, 84n * u)
  assert.equal(r.atCapacity?.claim, 84n * u)
})

test('locale changes presentation only and keeps signing amounts exact', () => {
  try {
    for (const [locale, display, percent] of [
      ['tr', '1.234,56', '%12,5'],
      ['en', '1,234.56', '12.5%'],
    ] as const) {
      setLanguage(locale)
      assert.equal(units(1234560000n), display)
      assert.equal(pct(1250), percent)
      assert.equal(readAmount(display).value, 1234560000n)
      for (const value of [0n, 1n, 1_000_000n, 1_234_567_890n, 25_123_000n])
        assert.equal(readAmount(toInput(value)).value, value)
      assert.equal(message('My strategy İŞ-26'), 'My strategy İŞ-26')
    }
  } finally {
    setLanguage('en')
  }
})

test('eight common vectors also match the participant simulator at partial and full size', () => {
  for (const [v, claim] of vectors)
    for (const current of [400n, 900n]) {
      const entry = simulate({ ...terms, total: String(current * u) }, 100n * u, (v - 1000) * 10)
      assert.equal(entry.current?.claim, BigInt(claim) * u)
      assert.equal(entry.atCapacity?.claim, BigInt(claim) * u)
    }
})

test('automation uses the protocol source code in both languages', () => {
  for (const lang of ['tr', 'en'] as const) {
    setLanguage(lang)
    assert.equal(
      stageOf({ at: 1, source: 'Worker', action: 'WAIT', reason: 'Model unavailable', status: 'Skipped' }),
      'info',
    )
  }
})
