import test from 'node:test'
import assert from 'node:assert/strict'
import { geminiProbe } from './providers.ts'
import { decode, type Observation } from './model.ts'

const obs: Observation = {
  market: 'tMON-tUSDC',
  source: 'Controlled schedule v1',
  snapshotId: 'local-only',
  at: 120,
  closes: [0, 60, 120].map((at) => ({ at, price: '1' })),
  cash: '50',
  base: '0',
  remainingBudget: '10',
  maxBuy: '10',
  maxSell: '5',
}
test('Gemini transport fixture sends only model input and parses a complete decision', async () => {
  const provider = geminiProbe('test-header-only', async (url, opts) => {
    assert.ok(String(url).startsWith('https://generativelanguage.googleapis.com/'))
    assert.ok(!String(url).includes('test-header-only'))
    assert.equal(opts?.redirect, 'error')
    assert.doesNotMatch(String(opts?.body), /local-only|test-header-only/)
    assert.equal(new Headers(opts?.headers).get('x-goog-api-key'), 'test-header-only')
    return Response.json({
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ text: JSON.stringify({ action: 'WAIT', amount: '0', signal: 'noSignal' }) }] },
        },
      ],
    })
  })
  assert.equal(decode(await provider.decide('Wait for dip', obs)).noop, true)
})
test('Gemini transport fails closed without key, on quota, invalid or truncated content', async () => {
  assert.throws(() => geminiProbe(''))
  for (const result of [
    new Response(null, { status: 429 }),
    Response.json({}),
    Response.json({ candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'x' }] } }] }),
  ]) {
    let calls = 0
    await assert.rejects(
      geminiProbe('test', async () => {
        calls++
        return result
      }).decide('Wait', obs),
    )
    assert.equal(calls, 1)
  }
})

test('Gemini probes address the selected model and never use arbitrary model paths', async () => {
  for (const model of ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const) {
    const provider = geminiProbe(
      'test',
      async (url, opts) => {
        const config = JSON.parse(String(opts?.body)).generationConfig
        assert.equal(config.thinkingConfig?.thinkingLevel, model === 'gemini-3.8-flash' ? 'low' : undefined)
        assert.equal(
          String(url),
          'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
        )
        return Response.json({
          candidates: [
            {
              finishReason: 'STOP',
              content: { parts: [{ text: '{"action":"BUY","amount":"10","signal":"entry"}' }] },
            },
          ],
        })
      },
      model,
    )
    assert.equal(provider.id, model)
    assert.equal(decode(await provider.decide('Buy 10', obs)).atomic, 10000000n)
  }
  assert.throws(() => geminiProbe('test', fetch, 'unknown' as never))
})

test('trading requires per-version consent, operator enablement and a free-tier key', async () => {
  const { tradingProvider, apple } = await import('./providers.ts')
  const lite = 'gemini-3.5-flash-lite'
  assert.equal(tradingProvider(undefined, true, 'test'), apple)
  assert.equal(tradingProvider(lite, true, 'test').id, lite)
  assert.throws(() => tradingProvider(lite, false, 'test'))
  assert.throws(() => tradingProvider(lite, true))
  assert.throws(() => tradingProvider('gemini-3.8-flash', true, 'test'))
})
