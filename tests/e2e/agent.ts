import { strict as assert } from 'node:assert'
import { execFileSync, spawn } from 'node:child_process'
import { type Address, type Abi, parseEventLogs } from 'viem'
import { rpc, chain, manifest, signer, confirmed } from '../../packages/chain/node.ts'
import { FactoryAbi, TestAssetAbi, VaultAbi } from '../../packages/chain/abi.ts'
import { details } from '../../packages/chain/read.ts'
import type { State } from '../../packages/shared/types.ts'
import { store } from '../../database/store.ts'
assert.equal(chain.id, 31337)
const m = await manifest(),
  { account, wallet } = await signer(6)
const url = 'http://127.0.0.1:'+(process.env.PORT??8787)+'/api/'
const post = async (path: string, value: unknown) =>
  fetch(url + 'strategy/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(value),
  })
const gemini = process.argv.includes('--gemini')
const strategy = {
  ...(gemini ? { cloudConsent: 'gemini-3.5-flash-lite' } : {}),
  goal: m.amm ? 'Buy 10 tUSDC of tMON on a flat price.' : process.argv.includes('--flat')
    ? 'Buy 10 tUSDC of tMON on a flat price.'
    : 'Use your tMON balance to decide. With no tMON buy 10 tUSDC. With 10 tMON sell 5 tMON. With 5 tMON wait for new prices.',
  name: 'Flat entry',
  capital: '100000000',
  maxBuy: '10000000',
  maxSell: '5000000000000000000',
  dailyBudget: process.argv.includes('--flat') ? '10000000' : '40000000',
  dailyTrades: 3,
  slippageBps: 50,
  durationMinutes: 1440,
  intervalMinutes: 15,
}
assert.equal((await post('validate', { ...strategy, maxBuy: '90000000' })).status, 400)
assert.ok((await (await post('parse', { goal: 'Buy dips' })).json()).questions.length)
const { version } = await (await post('prepare', { strategy, owner: account })).json()
async function send(address: Address, abi: Abi, functionName: string, args: unknown[] = []) {
  const { request } = await rpc.simulateContract({ account, address, abi, functionName, args })
  return confirmed(await wallet.writeContract(request))
}
await send(m.factory, FactoryAbi, 'faucet')
const r = await send(m.factory, FactoryAbi, 'create', [
  strategy.name,
  version,
  strategy,
  (await rpc.getBlock()).timestamp + 86400n,
  0n,
])
const address = parseEventLogs({ abi: FactoryAbi, logs: r.logs, eventName: 'VaultCreated' })[0].args.vault
await send(m.usdc, TestAssetAbi, 'approve', [address, 100000000n])
await send(address, VaultAbi, 'deposit', [100000000n])
if(m.amm){
  // Observe actual reserve prices before trading, without fabricating samples.
  for(let i=0;i<2;i++){
    tick()
    await rpc.request({method:'evm_increaseTime',params:[60]} as never)
    await rpc.request({method:'evm_mine'} as never)
  }
}
await send(address, VaultAbi, 'start')
const read = async () => {
  const response = await (await fetch(url + 'state?account=' + account)).text()
  assert.ok(!response.includes(strategy.goal))
  return (JSON.parse(response) as State).vaults.find((x) => x.address === address)!
}
function tick() {
  execFileSync(process.execPath, ['apps/worker/main.ts', '--once'], { stdio: 'inherit' })
}
const browserProbe = m.amm && process.env.RISKIN_BROWSER_PROBE === '1'
async function inspectVault(hash?: string) {
  const { chromium } = await import('@playwright/test')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(10000)
    await page.goto('http://127.0.0.1:14187/agents/' + address)
    await page.locator('main h1').filter({ hasText: strategy.name }).waitFor()
    if (hash) await page.locator('main [title^="' + hash + '"]').first().waitFor()
  } finally {
    await browser.close()
  }
}
if (browserProbe) {
  await inspectVault()
  const worker = spawn(process.execPath, ['apps/worker/main.ts'], { stdio: 'inherit' })
  const exited = new Promise<void>((resolve, reject) => {
    worker.once('error', reject)
    worker.once('exit', () => resolve())
  })
  try {
    const deadline = Date.now() + 90000
    while (Date.now() < deadline && worker.exitCode === null) {
      const ai = (await read()).activity.find(x => x.source === 'AI')
      if (ai && ['Confirmed', 'Rejected', 'Skipped'].includes(ai.status)) break
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  } finally {
    worker.kill('SIGTERM')
    await exited
  }
} else tick()
const history = await read()
console.log(
  address,
  history.activity.filter((x) => x.source !== 'Chain'),
)
const decision = history.activity.find((x) => x.source === 'AI')
assert.ok(decision, 'No model decision')
assert.equal(decision.model, gemini ? 'gemini-3.5-flash-lite' : 'Apple Foundation Models')
assert.equal(decision.strategyVersion, version)
assert.equal(decision.observation?.price, '1')
assert.ok(decision.decisionId)
if (decision.hash) {
  assert.equal(decision.verifiedContent, true)
  assert.equal(decision.policy, 'passed')
  assert.equal(decision.status, 'Confirmed')
  assert.ok(
    history.activity.find(
      (x) => x.source === 'Chain' && x.hash === decision.hash && x.decisionId === decision.decisionId,
    ),
  )
  const s = store(m.factory,m.amm)
  const original = s.db.prepare('SELECT activity FROM jobs WHERE vault=?').get(address)
  const replace = s.db.prepare('UPDATE jobs SET activity=? WHERE vault=?')
  try {
    replace.run(
      JSON.stringify({ ...JSON.parse(String(original?.activity)), reason: 'Changed after execution' }),
      address,
    )
    const altered = (await read()).activity.find((x) => x.source === 'AI')
    assert.equal(altered?.verifiedContent, false)
    assert.equal(altered?.status, 'Unverified')
  } finally {
    replace.run(String(original?.activity), address)
  }
  // Simulate a crash after broadcast but before saving the hash.
  s.db
    .prepare(
      "UPDATE jobs SET activity=json_remove(json_set(activity,'$.status','Signing'),'$.hash') WHERE vault=?",
    )
    .run(address)
  s.db.close()
} else {
  assert.ok(['WAIT', 'HOLD', 'SKIP'].includes(decision.action))
  assert.equal(decision.policy, 'not-needed')
  assert.equal(
    history.activity.some((x) => x.source === 'Chain' && x.decisionId === decision.decisionId),
    false,
  )
}
if(m.amm){
 assert.equal(decision.marketSource,m.pair?'Uniswap V2 Core':'RISKIN AMM v1')
 assert.equal(decision.status,'Confirmed','Actual model did not execute a trade')
 assert.equal(decision.action,'BUY')
 assert.ok(history.base !== '0' && BigInt(history.cash)<100000000n)
}
const before = await details(address, await rpc.getBlockNumber())
tick()
const after = await read()
assert.equal(after.activity.filter((x) => x.source === 'AI').length, 1)
if(m.amm){
 assert.ok(after.activity.some(x=>x.source==='AI'&&x.verifiedContent&&x.hash===decision.hash))
 assert.equal((await details(address,await rpc.getBlockNumber())).l.nonce,before.l.nonce)
 if (browserProbe) {
   await inspectVault(decision.hash)
   console.log('Closed Chromium before execution and matched receipt after reopening')
 }
 await send(address,VaultAbi,'revoke')
 await send(address,VaultAbi,'withdraw')
 console.log('AMM Apple model execution + recovery confirmed',decision.hash)
 process.exit(0)
}

assert.equal(after.activity.find((x) => x.source === 'AI')?.hash, decision.hash)
assert.equal((await details(address, await rpc.getBlockNumber())).l.nonce, before.l.nonce)
// A second real inference sees the post-trade balance. Its direction is not scripted.
await rpc.request({ method: 'evm_increaseTime', params: [901] } as never)
await rpc.request({ method: 'evm_mine' } as never)
tick()
const history2 = await read()
const next = history2.activity.find((x) => x.source === 'AI' && x.at > decision.at)
console.log('Second observation', next)
assert.ok(next, 'No second model decision')
if (next.hash) {
  assert.equal(next.status, 'Confirmed')
  assert.ok(history2.activity.some((x) => x.hash === next.hash && x.source === 'Chain'))
} else assert.ok(['WAIT', 'HOLD', 'SKIP'].includes(next.action))
const secondNonce = (await details(address, await rpc.getBlockNumber())).l.nonce
assert.equal(secondNonce, before.l.nonce + (next.hash ? 1n : 0n))
// A third independent decision can wait or trade. Never manufacture a WAIT receipt.
await rpc.request({ method: 'evm_increaseTime', params: [901] } as never)
await rpc.request({ method: 'evm_mine' } as never)
tick()
const third = await read()
const last = third.activity.find((x) => x.source === 'AI' && x.at > next.at)
assert.ok(last, 'No third model decision')
console.log('Third observation', last)
const lastNonce = (await details(address, await rpc.getBlockNumber())).l.nonce
if (last.hash) {
  assert.equal(last.status, 'Confirmed')
  assert.equal(lastNonce, secondNonce + 1n)
  assert.ok(
    third.activity.some(
      (x) => x.source === 'Chain' && x.hash === last.hash && x.decisionId === last.decisionId,
    ),
  )
} else {
  assert.ok(['WAIT', 'HOLD', 'SKIP'].includes(last.action) || last.status === 'Rejected')
  assert.equal(lastNonce, secondNonce)
  assert.ok(!third.activity.some((x) => x.source === 'Chain' && x.decisionId === last.decisionId))
}
// Advance the local clock one slot and prove zero quota cannot trigger an order.
await rpc.request({ method: 'evm_increaseTime', params: [901] } as never)
await rpc.request({ method: 'evm_mine' } as never)
execFileSync(process.execPath, ['apps/worker/main.ts', '--once'], {
  stdio: 'inherit',
  env: { ...process.env, MAX_MODEL_CALLS_PER_DAY: '0' },
})
assert.ok((await read()).activity.some((x) => x.reason === 'Model quota reached'))
assert.equal((await details(address, await rpc.getBlockNumber())).l.nonce, lastNonce)
await send(address, VaultAbi, 'revoke')
await send(address, VaultAbi, 'withdraw')
assert.equal((await read()).cash, '0')
console.log('API, restart, reconciliation, revoke and withdrawal verified')
