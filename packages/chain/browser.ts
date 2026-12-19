import { ankr, foundation, infra, publicReads } from './monad.ts'
import { preflightRead, rpcError } from './rpcError.ts'
import { toHex, encodeFunctionData, getAddress, type EIP1193Provider, type Abi } from 'viem'
import type { Address, State, Command, Strategy } from '../shared/types.ts'
import { validateBacking } from '../shared/economy.ts'
import { strategyVersion } from '../shared/proof.ts'
import { FactoryAbi, TestAssetAbi, VaultAbi } from './abi.ts'

const testnetReads = publicReads([foundation, infra], ankr, true, true)({})

export async function testnetReceipt(hash: Address) {
  if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error('Invalid transaction hash')
  const receipt = await testnetReads.request({ method: 'eth_getTransactionReceipt', params: [hash] })
  if (!receipt) return null
  if (receipt.transactionHash.toLowerCase() !== hash.toLowerCase() ||
    !['0x0', '0x1'].includes(receipt.status) || !receipt.blockNumber) throw Error('Invalid receipt')
  return receipt
}

export function clearReceipt(account: Address, id: number, hash: Address) {
  const key = 'riskin:' + id + ':' + account.toLowerCase()
  if (localStorage.getItem(key) === hash) localStorage.removeItem(key)
}

function provider() {
  const w = (window as Window & { ethereum?: EIP1193Provider }).ethereum
  if (!w) throw Error('Connect an injected wallet to continue.')
  return w
}
async function api<T>(route: string, body?: unknown): Promise<T> {
  const signal = AbortSignal.timeout(20000)
  const url = '/api/' + route
  let r = await fetch(url, {
    signal,
    ...(body
      ? { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
      : {}),
  })
  if (!body && r.status === 503 && (route === 'state' || route.startsWith('state?'))) {
    await new Promise(resolve => setTimeout(resolve, 2500))
    r = await fetch(url, { signal })
  }
  if (!r.ok) throw Error((await r.json().catch(() => ({}))).message || 'Cannot reach RISKIN API')
  return r.json()
}
export function loadState(account?: Address) {
  return api<State>('state' + (account ? '?account=' + account : ''))
}
export async function signManagement(account:Address,message:string){
  const id=await network()
  if (![31337,10143].includes(id) || !message.startsWith('RISKIN agent management\nChain '+id+'\nFactory ') || message.length>2048)
    throw Error('Invalid management request')
  if(getAddress((await provider().request({method:'eth_accounts'}))[0])!==getAddress(account)) throw Error('Account changed')
  return provider().request({method:'personal_sign',params:[toHex(message),account]})
}
export async function connect() {
  return getAddress((await provider().request({ method: 'eth_requestAccounts' }))[0])
}
export async function network() {
  return Number(await provider().request({ method: 'eth_chainId' }))
}
export function listen(refresh: () => void) {
  for (const e of ['accountsChanged', 'chainChanged', 'disconnect'] as const)
    try {
      provider().on(e, refresh)
    } catch {
      /* Read-only browser */
    }
  return () => {
    for (const e of ['accountsChanged', 'chainChanged', 'disconnect'] as const)
      try {
        provider().removeListener(e, refresh)
      } catch {
        /* No provider */
      }
  }
}
export function parseStrategy(goal: string) {
  return api<{ draft: Partial<Strategy>; questions: string[]; warnings: string[] }>('strategy/parse', {
    goal,
  })
}
export function validateStrategy(input: Strategy) {
  return api<Strategy>('strategy/validate', input).then((result) => {
    if (result.cloudConsent !== input.cloudConsent) throw Error('Model consent changed')
    return result
  })
}
async function encode(c: Command, state: State, account: Address) {
  const call = (to: Address, abi: Abi, functionName: string, ...args: unknown[]) => ({
    from: account,
    to,
    data: encodeFunctionData({ abi, functionName, args }),
  })
  const vault = (addr: Address) => {
    const v = state.vaults.find((x) => x.address.toLowerCase() === addr.toLowerCase())
    if (!v) throw Error('Unknown vault')
    return v
  }
  const spend = (amount: string, approved: string) => {
    if (BigInt(amount) <= 0n || BigInt(amount) > BigInt(state.balance)) throw Error('Insufficient tUSDC')
    if (BigInt(amount) > BigInt(approved)) throw Error('Approve tUSDC first')
  }
  switch (c.kind) {
    case 'create': {
      const s = await validateStrategy(c.strategy)
      if (BigInt(s.capital) > BigInt(state.balance)) throw Error('Insufficient tUSDC for planned deposit')
      if (JSON.stringify(s) !== JSON.stringify(c.strategy)) throw Error('Reviewed strategy changed')
      const { version, salt } = await api<{ version: Address; salt: Address }>('strategy/prepare', {
        strategy: s,
        owner: account,
      })
      if (strategyVersion(account, salt, JSON.stringify(s),state.amm) !== version) throw Error('Strategy version mismatch')
      return call(
        state.factory,
        FactoryAbi,
        'create',
        s.name,
        version,
        s,
        BigInt(state.now + s.durationMinutes * 60),
        0n,
      )
    }
    case 'faucet':
      return call(state.factory, FactoryAbi, 'faucet')
    case 'approve': {
      const spender = c.spender === state.factory ? state.factory : vault(c.spender).address
      return call(state.usdc, TestAssetAbi, 'approve', spender, BigInt(c.amount))
    }
    case 'publish':
      if (
        validateBacking({
          maxTotal: BigInt(c.terms.maxTotal),
          collateral: BigInt(c.terms.collateral),
          lossBps: BigInt(c.terms.lossBps),
          feeBps: BigInt(c.terms.feeBps),
          feeCapBps: BigInt(c.terms.feeCapBps),
        })
      )
        throw Error('InvalidTerms')
      spend(c.terms.collateral, state.factoryAllowance)
      return call(state.factory, FactoryAbi, 'publish', vault(c.vault).address, c.terms)
    case 'join':
    case 'deposit': {
      const v = vault(c.vault)
      spend(c.amount, v.allowance)
      if (
        c.kind === 'join' &&
        (state.now >= v.startsAt ||
          v.state !== 'FUNDING' ||
          BigInt(c.amount) + BigInt(v.total) > BigInt(v.maxTotal))
      )
        throw Error('Funding closed or capacity exceeded')
      return call(v.address, VaultAbi, c.kind, BigInt(c.amount))
    }
    case 'claim':
      return call(vault(c.vault).address, VaultAbi, 'claimFor', account)
    default:
      return call(vault(c.vault).address, VaultAbi, c.kind)
  }
}
type Notify = (status: string, hash?: Address) => void
export async function resume(account: Address, id: number, notify: Notify) {
  const key = 'riskin:' + id + ':' + account.toLowerCase()
  const hash = localStorage.getItem(key) as Address | null
  if (!hash) return
  for (let i = 0; i < 90; i++) {
    if ((await network()) !== id) throw Error('Wrong wallet network. Receipt still pending.')
    const receipt = id === 10143
      ? await testnetReceipt(hash)
      : await provider().request({ method: 'eth_getTransactionReceipt', params: [hash] })
    if (receipt) {
      if (receipt.from.toLowerCase() !== account.toLowerCase()) throw Error('Receipt sender mismatch')
      clearReceipt(account, id, hash)
      if (BigInt(receipt.status) !== 1n) throw Error('Transaction reverted')
      notify('Confirmed', hash)
      return hash
    }
    notify('Pending', hash)
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw Error('Receipt pending. Check transaction before retrying.')
}
const busy = new Set<string>()
export async function transact(account: Address, command: Command, notify: Notify): Promise<Address> {
  const state = await loadState(account)
  if (state.economyVersion !== 2 && ['publish', 'approve', 'join'].includes(command.kind))
    throw Error('Legacy economy')
  const id = state.chainId,
    key = 'riskin:' + id + ':' + account.toLowerCase()
  const w = provider()
  async function check() {
    if ((id !== 31337 && id !== 10143) || (await network()) !== id) throw Error('Wrong network')
    if ((await w.request({ method: 'eth_accounts' }))[0]?.toLowerCase() !== account.toLowerCase())
      throw Error('Wallet changed. Reconnect.')
  }
  await check()
  if (busy.has(key)) throw Error('Transaction already pending')
  busy.add(key)
  let requestingSignature = false
  try {
    if (localStorage.getItem(key)) {
      await resume(account, id, notify)
      throw Error('Previous receipt recovered. Review updated balance before signing.')
    }
    const tx = await encode(command, state, account)
    const reader = id === 10143 ? testnetReads : w
    const gas = await preflightRead(() => reader.request({ method: 'eth_getBalance', params: [account, 'latest'] }))
    if (BigInt(gas) === 0n)
      throw Error('Insufficient test gas')
    await preflightRead(() => reader.request({ method: 'eth_call', params: [tx, 'latest'] }))
    await check()
    notify('Awaiting signature')
    requestingSignature = true
    const hash = await w.request({
      method: 'eth_sendTransaction',
      params: [{ ...tx, chainId: ('0x' + id.toString(16)) as Address }],
    })
    requestingSignature = false
    localStorage.setItem(key, hash)
    notify('Submitted', hash)
    await resume(account, id, notify)
    return hash
  } catch (e) {
    if ((e as { code: number })?.code === 4001) throw Error('Signature rejected. No transaction sent.')
    if (id === 10143 && requestingSignature && rpcError(e).limited)
      throw Error('Wallet submission rate limited')
    throw e
  } finally {
    busy.delete(key)
  }
}
