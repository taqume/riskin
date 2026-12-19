import { t } from './i18n.ts'
import type { Activity, Address, State, Vault } from '../../../../packages/shared/types.ts'
import { signManagement } from '../../../../packages/chain/browser.ts'

// P0.5 agent registry client. Raw credentials only live in component memory: never logged or stored.
export type AgentKind = 'algorithmic' | 'external-ai' | 'riskin-ai'
export type ManageAction = 'rotate' | 'revoke' | 'publish' | 'unpublish'
export type PublicAgent = {
  vault: Address
  version: Address
  owner: Address
  name: string
  kind: AgentKind
  description: string
  connected: boolean
  registeredAt: number
}
export type AgentAccessStatus = {
  registered: boolean
  connected: boolean
  public: boolean
  kind?: string
  expiresAt?: number
}
export type ManageResult = { ok: true; token?: string; expiresAt?: number }

export const kindOf = (v: Pick<Vault, 'external'>): AgentKind => v.external ?? 'riskin-ai'

export function kindLabel(kind: string | undefined): string {
  if (kind === 'algorithmic') return t('Algorithmic agent', 'Algoritmik agent')
  if (kind === 'external-ai') return t('External AI', 'Harici AI')
  return t('RISKIN AI', 'RISKIN AI')
}

async function call<T>(route: string, body?: unknown): Promise<T> {
  const r = await fetch('/api/v1/' + route, {
    signal: AbortSignal.timeout(20000),
    ...(body
      ? { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
      : {}),
  })
  if (!r.ok) {
    const e = (await r.json().catch(() => ({}))) as { message?: string; code?: string }
    throw Error(e.message || e.code || t('Agent API unavailable', 'Agent API erişilemedi'))
  }
  return r.json() as Promise<T>
}

export const listAgents = () => call<{ agents: PublicAgent[] }>('agents').then((r) => r.agents ?? [])
export const accessStatus = (vault: Address) => call<AgentAccessStatus>(`agents/${vault}/status`)

/** challenge → explicit personal_sign in the wallet → manage. One wallet prompt per action. */
export async function manage(
  vault: Address,
  account: Address,
  action: ManageAction,
  kind: AgentKind,
  description?: string,
): Promise<ManageResult> {
  const { message, nonce } = await call<{ message: string; nonce: string }>(`agents/${vault}/challenge`, {
    action,
    kind,
    ...(description ? { description } : {}),
  })
  if (
    !message.includes(
      '\nVault ' +
        vault +
        '\nAction ' +
        action +
        '\nKind ' +
        kind +
        '\nPublic description ' +
        JSON.stringify(description ?? '') +
        '\n',
    ) ||
    !message.includes('\nNonce ' + nonce + '\n')
  )
    throw Error('Unexpected wallet challenge')
  const signature = await signManagement(account, message)
  return call<ManageResult>(`agents/${vault}/manage`, { nonce, signature })
}

/* ---------- Verified evidence from chain state only (never from agent-reported numbers) ---------- */
const TRADE = new Set(['BUY', 'SELL', 'REDUCE'])
const confirmed = (a: Activity) => a.source === 'Chain' && !!a.hash && TRADE.has(a.action.toUpperCase())

export type Evidence = { executions: number | null; settled: number | null; pools: Vault[] }
export function evidence(state: State | null, vault: Address): Evidence {
  const v = state?.vaults.find((x) => x.address.toLowerCase() === vault.toLowerCase())
  if (!state || !v) return { executions: null, settled: null, pools: [] }
  const rounds = state.vaults.filter((x) => !x.personal && x.agentId === v.agentId && x.version === v.version)
  return {
    executions: v.activity.filter(confirmed).length,
    settled: rounds.filter((x) => x.state === 'SETTLED').length,
    pools: rounds.filter((x) => !['SETTLED', 'CANCELLED'].includes(x.state)),
  }
}

export type Milestone = 'REGISTERED' | 'CONNECTED' | 'EXECUTED' | 'SETTLED'
export function milestones(
  a: { connected: boolean },
  e: Evidence,
): { id: Milestone; on: boolean; label: string }[] {
  return [
    { id: 'REGISTERED', on: true, label: t('Registered', 'Kayıtlı') },
    { id: 'CONNECTED', on: a.connected, label: t('Connected', 'Bağlı') },
    { id: 'EXECUTED', on: (e.executions ?? 0) > 0, label: t('Executed', 'İşlem yaptı') },
    { id: 'SETTLED', on: (e.settled ?? 0) > 0, label: t('Settled', 'Dönem kapattı') },
  ]
}
