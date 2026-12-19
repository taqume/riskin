import type { IncomingMessage, ServerResponse } from 'node:http'
import { createHash, randomBytes } from 'node:crypto'
import { getAddress, verifyMessage, type Address, type Hex } from 'viem'
import { z } from 'zod'
import { stringify, type Store } from '../../database/store.ts'
import { rpc, liquidity, type Manifest } from '../../packages/chain/node.ts'
import { list, details, states } from '../../packages/chain/read.ts'
import { MarketAbi } from '../../packages/chain/abi.ts'

const seconds = () => Math.floor(Date.now() / 1000)
const random = () => randomBytes(32).toString('hex')
const digest = (text: string) => createHash('sha256').update(text).digest('hex')
const initialized = new WeakSet<Store>()
function init(s: Store) {
  if (initialized.has(s)) return
  s.db.exec(`
 CREATE TABLE IF NOT EXISTS agent_links (
 vault TEXT PRIMARY KEY,version TEXT,owner TEXT,name TEXT,kind TEXT,description TEXT DEFAULT '',
 public INTEGER DEFAULT 0,registeredAt INTEGER,tokenHash TEXT,expiresAt INTEGER DEFAULT 0,heartbeat INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS challenges (
 nonce TEXT PRIMARY KEY,vault TEXT,message TEXT,request TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS observations_ext (
 snapshotId TEXT PRIMARY KEY,vault TEXT,tokenHash TEXT,nonce TEXT,at INTEGER,price TEXT);
 CREATE TABLE IF NOT EXISTS dex_quotes(snapshotId TEXT PRIMARY KEY,reserves TEXT);
 CREATE INDEX IF NOT EXISTS ext_quotes ON observations_ext(vault,at);
 CREATE TABLE IF NOT EXISTS decisions_ext (
 id TEXT PRIMARY KEY,vault TEXT,version TEXT,tokenHash TEXT,nonce TEXT,snapshotId TEXT UNIQUE,
 requestId TEXT,action TEXT,amountInAtomic TEXT,reason TEXT,expiresAt INTEGER,
 UNIQUE(vault,requestId));
 CREATE INDEX IF NOT EXISTS ext_queue ON decisions_ext(vault,expiresAt);
 `)
  initialized.add(s)
}

const management = z.strictObject({
  action: z.enum(['rotate', 'revoke', 'publish', 'unpublish']),
  kind: z.enum(['algorithmic', 'external-ai', 'riskin-ai']),
  description: z.string().trim().max(200).optional(),
})
const key = z.string().regex(/^[a-f0-9]{64}$/)
const proof = z.strictObject({ nonce: key, signature: z.string().regex(/^0x[0-9a-fA-F]{130}$/) })
const instruction = z.strictObject({
  requestId: z.string().regex(/^[A-Za-z0-9._-]{1,80}$/),
  action: z.enum(['BUY', 'SELL', 'WAIT', 'HOLD']),
  market: z.literal('tMON/tUSDC'),
  snapshotId: key,
  amountInAtomic: z.string().regex(/^(0|[1-9]\d{0,36})$/),
  reason: z.string().trim().min(1).max(160),
})
type Pending = {
  reserves: string | null
  id: Hex
  requestId: string
  amountInAtomic: string
  action: 'BUY' | 'SELL' | 'WAIT'
  reason: string
  expiresAt: number
}
const eligible = 'd.tokenHash=l.tokenHash AND l.version=d.version AND d.expiresAt>? AND l.expiresAt>?'
export function nextDecision(s: Store, vault: Address, version: Hex, nonce: bigint) {
  init(s)
  const now = seconds()
  // Only jobs without a worker record may be dispatched. The worker reserves the id before signing.
  return s.db
    .prepare(
      `SELECT d.id,d.requestId,d.amountInAtomic,d.action,d.reason,d.expiresAt,q.reserves
 FROM decisions_ext d JOIN agent_links l USING(vault) LEFT JOIN dex_quotes q ON q.snapshotId=d.snapshotId LEFT JOIN jobs j ON j.id=d.id
 WHERE d.vault=? AND d.version=? AND d.nonce=? AND j.id IS NULL AND ${eligible}
 ORDER BY d.rowid LIMIT 1`,
    )
    .get(getAddress(vault), version, String(nonce), now, now) as Pending | undefined
}
export function decisionValid(s: Store, id: Hex) {
  init(s)
  const now = seconds()
  return !!s.db
    .prepare(`SELECT 1 FROM decisions_ext d JOIN agent_links l USING(vault) WHERE d.id=? AND ${eligible}`)
    .get(id, now, now)
}

class Denied extends Error {
  status: number
  constructor(code: string, status = 400) {
    super(code)
    this.status = status
  }
}

async function inspect(m: Manifest, s: Store, vault: Address) {
  const block = await rpc.getBlock()
  const all = await list(m.factory, block.number)
  if (!all.includes(vault)) throw new Denied('UNKNOWN_VAULT', 404)
  const { a, t, l, price, market } = await details(vault, block.number)
  if (!m.amm || market.toLowerCase() !== m.amm.toLowerCase()) throw new Denied('UNSUPPORTED_MARKET')
  const strategy = s.strategy(a.version, a.owner)
  if (!strategy) throw new Denied('UNKNOWN_VERSION')
  const today = l.day === block.timestamp / 86400n
  const quote = (buy: boolean, amount: bigint) =>
    rpc.readContract({
      abi: MarketAbi,
      address: market,
      functionName: 'quote',
      args: [buy, amount],
      blockNumber: block.number,
    })
  return {
    vault,
    owner: a.owner,
    name: a.name,
    kind: strategy.external ?? 'riskin-ai',
    version: a.version,
    agentId: a.agentId,
    market: 'tMON/tUSDC',
    marketId: market,
    source: m.pair ? 'Uniswap V2 Core' : 'RISKIN AMM',
    liquidity: await liquidity(m,block.number),
    price,
    state: states[l.state],
    nonce: l.nonce,
    block: block.number,
    at: block.timestamp,
    startsAt: t.startsAt,
    endsAt: t.endsAt,
    cash: l.cash,
    base: l.base,
    ...a.rules,
    remainingBudget: a.rules.dailyBudget - (today ? l.spent : 0n),
    remainingTrades: a.rules.dailyTrades - (today ? l.trades : 0n),
    quote,
  }
}

const budgets = new Map<string, number>()
let minute = 0
function limit(key: string, max: number) {
  const slot = Math.floor(seconds() / 60)
  if (slot !== minute) {
    minute = slot
    budgets.clear()
  }
  const count = budgets.get(key) ?? 0
  if (count >= max) throw new Denied('RATE_LIMIT', 429)
  budgets.set(key, count + 1)
}

export async function external(
  req: IncomingMessage,
  res: ServerResponse,
  m: Manifest,
  s: Store,
  read = inspect,
): Promise<boolean> {
  if (!req.url?.startsWith('/api/v1/')) return false
  function send(data: unknown, status = 200) {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'no-store')
    res.statusCode = status
    res.end(stringify(data))
    return true
  }
  try {
    init(s)
    limit('all', 600)
    const path = req.url
    const now = seconds()
    const { db } = s
    if (path === '/api/v1/agents' && req.method === 'GET') {
      const agents = db
        .prepare(
          'SELECT vault,version,owner,name,kind,description,registeredAt,heartbeat,expiresAt FROM agent_links WHERE public=1 ORDER BY registeredAt DESC LIMIT 500',
        )
        .all()
      return send({
        agents: agents.map(({ heartbeat, expiresAt, ...a }) => ({
          ...a,
          connected: Number(heartbeat) > now - 90 && Number(expiresAt) > now,
        })),
      })
    }
    const match =
      /^\/api\/v1\/agents\/(0x[\da-fA-F]{40})\/(challenge|manage|context|heartbeat|decisions|history|status)$/.exec(
        path,
      )
    if (!match) throw new Denied('UNKNOWN_ROUTE', 404)
    const vault = getAddress(match[1]),
      route = match[2]
    const post = ['challenge', 'manage', 'heartbeat', 'decisions'].includes(route)
    if (req.method !== (post ? 'POST' : 'GET')) throw new Denied('METHOD', 405)
    let body: unknown
    if (post) {
      if (!req.headers['content-type']?.startsWith('application/json')) throw new Denied('JSON_ONLY', 415)
      let text = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        text += chunk
        if (text.length > 2048) throw new Denied('SIZE', 413)
      }
      body = JSON.parse(text)
    }
    if (route === 'status') {
      const row = db
        .prepare('SELECT kind,public,heartbeat,expiresAt FROM agent_links WHERE vault=?')
        .get(vault)
      return send({
        registered: !!row,
        public: !!row?.public,
        kind: row?.kind,
        connected: Number(row?.heartbeat) > now - 90 && Number(row?.expiresAt) > now,
        expiresAt: row?.expiresAt,
      })
    }
    if (route === 'challenge') {
      limit('challenge', 30)
      const action = management.parse(body)
      const nonce = random()
      const message = [
        'RISKIN agent management',
        'Chain ' + m.chainId,
        'Factory ' + m.factory,
        'Vault ' + vault,
        'Action ' + action.action,
        'Kind ' + action.kind,
        'Public description ' + JSON.stringify(action.description ?? ''),
        'A new credential allows trading requests for this vault for up to 7 days. Never share it.',
        'Nonce ' + nonce,
        'Expires ' + new Date((now + 180) * 1000).toISOString(),
      ].join('\n')
      db.prepare('DELETE FROM challenges WHERE expires<=?').run(now)
      db.prepare('INSERT INTO challenges VALUES(?,?,?,?,?)').run(
        nonce,
        vault,
        message,
        JSON.stringify(action),
        now + 180,
      )
      return send({ nonce, message })
    }
    if (route === 'manage') {
      limit('manage', 30)
      const payload = proof.parse(body)
      const challenge = db
        .prepare('SELECT * FROM challenges WHERE nonce=? AND vault=? AND expires>?')
        .get(payload.nonce, vault, now)
      if (!challenge) throw new Denied('CHALLENGE_INVALID', 401)
      const action = management.parse(JSON.parse(String(challenge.request)))
      const cached = db.prepare('SELECT owner,kind,version,name FROM agent_links WHERE vault=?').get(vault)
      // Never gate revocation on the availability of an RPC provider.
      const identity = cached ?? (await read(m, s, vault))
      if (
        !(await verifyMessage({
          address: String(identity.owner) as Address,
          message: String(challenge.message),
          signature: payload.signature as Hex,
        }))
      )
        throw new Denied('OWNER_REQUIRED', 403)
      if (
        identity.kind !== action.kind ||
        (action.kind === 'riskin-ai' && ['rotate', 'revoke'].includes(action.action))
      )
        throw new Denied('KIND_MISMATCH')
      db.exec('BEGIN IMMEDIATE')
      let token: string | undefined
      const expiresAt = seconds() + 7 * 86400
      try {
        if (
          !db.prepare('DELETE FROM challenges WHERE nonce=? AND expires>?').run(payload.nonce, seconds())
            .changes
        )
          throw new Denied('CHALLENGE_INVALID', 401)
        db.prepare('DELETE FROM challenges WHERE vault=?').run(vault)
        db.prepare(
          'INSERT OR IGNORE INTO agent_links(vault,version,owner,name,kind,registeredAt) VALUES(?,?,?,?,?,?)',
        ).run(vault, identity.version, identity.owner, identity.name, action.kind, now)
        if (action.action === 'rotate' || action.action === 'revoke') {
          token = action.action === 'rotate' ? random() : undefined
          db.prepare('UPDATE agent_links SET tokenHash=?,expiresAt=?,heartbeat=0 WHERE vault=?').run(
            token ? digest(token) : null,
            token ? expiresAt : 0,
            vault,
          )
        } else
          db.prepare('UPDATE agent_links SET public=?, description=? WHERE vault=?').run(
            action.action === 'publish' ? 1 : 0,
            action.description ?? '',
            vault,
          )
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
      return send({ ok: true, token, expiresAt: token ? expiresAt : undefined })
    }

    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization ?? '')?.[1]
    if (!token) throw new Denied('INVALID_CREDENTIAL', 401)
    const hash = digest(token)
    function authorized() {
      const row = db
        .prepare('SELECT owner,version,expiresAt FROM agent_links WHERE vault=? AND tokenHash=?')
        .get(vault, hash)
      if (!row) throw new Denied('INVALID_REVOKED_OR_OUT_OF_SCOPE', 401)
      if (Number(row.expiresAt) <= seconds()) throw new Denied('CREDENTIAL_EXPIRED', 401)
      return row
    }
    const link = authorized()
    limit(hash, 60)
    if (route === 'heartbeat') {
      z.strictObject({}).parse(body)
      db.prepare('UPDATE agent_links SET heartbeat=? WHERE vault=? AND tokenHash=?').run(now, vault, hash)
      return send({ ok: true })
    }
    if (route === 'history') {
      const rows = db
        .prepare(
          `SELECT d.id,d.requestId,d.action,d.amountInAtomic,d.expiresAt,j.activity
 FROM decisions_ext d LEFT JOIN jobs j ON d.id=j.id WHERE d.vault=? ORDER BY d.rowid DESC LIMIT 100`,
        )
        .all(vault)
      return send({
        decisions: rows.map(({ activity, ...d }) => {
          const job = activity && JSON.parse(String(activity))
          const status = job
            ? String(job.status).toUpperCase()
            : decisionValid(s, d.id as Hex)
              ? 'RECEIVED'
              : Number(d.expiresAt) <= now
                ? 'EXPIRED'
                : 'CANCELLED'
          return { ...d, status, hash: job?.hash }
        }),
      })
    }
    const order = route === 'decisions' ? instruction.parse(body) : null
    if (
      order &&
      db.prepare('SELECT 1 FROM decisions_ext WHERE vault=? AND requestId=?').get(vault, order.requestId)
    )
      throw new Denied('DUPLICATE_REQUEST', 409)
    const { quote, ...context } = await read(m, s, vault)
    if (context.version !== link.version || context.owner !== link.owner)
      throw new Denied('WRONG_VERSION', 403)
    if (!order) {
      const [buyOut, sellOut] = await Promise.all([
        quote(true, 1000000n).catch(() => null),
        quote(false, 10n ** 18n).catch(() => null),
      ])
      authorized()
      const snapshotId = random()
      const at = seconds()
      db.prepare('DELETE FROM observations_ext WHERE at<?').run(at - 86400)
      db.prepare('INSERT INTO observations_ext VALUES(?,?,?,?,?,?)').run(
        snapshotId,
        vault,
        hash,
        String(context.nonce),
        at,
        String(context.price),
      )
      if (context.liquidity) db.prepare('INSERT INTO dex_quotes VALUES(?,?)').run(snapshotId,JSON.stringify(context.liquidity))
      const recent = db
        .prepare('SELECT at,price FROM observations_ext WHERE vault=? ORDER BY rowid DESC LIMIT 12')
        .all(vault)
      return send({ ...context, buyOut, sellOut, snapshotId, recent })
    }
    const obs = db
      .prepare('SELECT * FROM observations_ext WHERE vault=? AND tokenHash=? AND snapshotId=?')
      .get(vault, hash, order.snapshotId)
    if (!obs || obs.nonce !== String(context.nonce)) throw new Denied('STALE_SNAPSHOT', 409)
    if (context.liquidity && db.prepare('SELECT reserves FROM dex_quotes WHERE snapshotId=?').get(order.snapshotId)?.reserves !== JSON.stringify(context.liquidity))
      throw new Denied('STALE_SNAPSHOT', 409)
    const expiresAt = Number(obs.at) + 90
    if (context.at >= context.endsAt) throw new Denied('AUTHORIZATION_EXPIRED', 409)
    if (context.state !== 'ACTIVE' || context.at < context.startsAt) throw new Denied('NOT_ACTIVE', 409)
    const amount = BigInt(order.amountInAtomic)
    const action = order.action === 'HOLD' ? 'WAIT' : order.action
    if (action === 'WAIT' ? amount !== 0n : amount === 0n) throw new Denied('INVALID_AMOUNT')
    if (action !== 'WAIT') {
      const buy = action === 'BUY'
      if (
        !context.remainingTrades ||
        amount > (buy ? context.maxBuy : context.maxSell) ||
        (buy && amount > context.remainingBudget)
      )
        throw new Denied('LIMIT_EXCEEDED', 422)
      if (amount > (buy ? context.cash : context.base)) throw new Denied('INSUFFICIENT_BALANCE', 422)
      if (!(await quote(buy, amount).catch(() => null))) throw new Denied('INSUFFICIENT_LIQUIDITY', 422)
    }
    authorized()
    if (seconds() >= expiresAt) throw new Denied('EXPIRED_DECISION', 409)
    const id = '0x' + random()
    if (
      !db
        .prepare('INSERT OR IGNORE INTO decisions_ext VALUES(?,?,?,?,?,?,?,?,?,?,?)')
        .run(
          id,
          vault,
          context.version,
          hash,
          String(context.nonce),
          order.snapshotId,
          order.requestId,
          action,
          order.amountInAtomic,
          order.reason,
          expiresAt,
        ).changes
    )
      throw new Denied('DUPLICATE_REQUEST_OR_SNAPSHOT', 409)
    return send({ id, requestId: order.requestId, status: 'RECEIVED' }, 202)
  } catch (e) {
    if (e instanceof Denied) return send({ code: e.message }, e.status)
    if (e instanceof z.ZodError || e instanceof SyntaxError) return send({ code: 'INVALID_REQUEST' }, 400)
    return send({ code: 'CHAIN_OR_STORAGE_UNAVAILABLE' }, 503)
  }
}
