import { strategyVersion } from '../../packages/shared/proof.ts'
import { createServer } from 'node:http'
import { randomBytes, randomUUID } from 'node:crypto'
import { getAddress, toHex } from 'viem'
import { z } from 'zod'
import { manifest, rpc } from '../../packages/chain/node.ts'
import { snapshot } from '../../packages/chain/read.ts'
import { store, stringify } from '../../database/store.ts'
import { parse, schema } from './strategy.ts'
import { sync } from './indexer.ts'
process.umask(0o077)
const m = await manifest(),
  s = store(m.factory)
let running: Promise<bigint> | undefined
const api = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  function reply(body: unknown, status = 200) {
    res.statusCode = status
    res.end(stringify(body))
  }
  function fail(code: string, message: string, status: number, field = '') {
    reply({ code, message, field, retryable: status >= 500, requestId: randomUUID() }, status)
  }
  try {
    const url = new URL(req.url!, 'http://localhost')
    if (req.method === 'GET' && url.pathname === '/api/health') {
      return reply({
        chainId: m.chainId,
        block: Number(await rpc.getBlockNumber()),
        worker: s.db.prepare('SELECT at FROM heartbeat').get()?.at ?? null,
      })
    }
    if (req.method === 'GET' && url.pathname === '/api/state') {
      const account = url.searchParams.get('account')
      if (account && !/^0x[\da-f]{40}$/i.test(account)) return fail('INVALID', 'Invalid address', 400)
      running ??= sync(m, s).finally(() => {
        running = undefined
      })
      const blockNumber = await running
      return reply(await snapshot(m, s, account ? getAddress(account) : undefined, blockNumber))
    }
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
      return fail('NOT_FOUND', 'Unknown endpoint', 404)
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 4096) return fail('SIZE', 'Request too large', 413)
    }
    const input = JSON.parse(body)
    switch (url.pathname) {
      case '/api/strategy/parse':
        return reply(parse(z.string().max(500).parse(input.goal)))
      case '/api/strategy/validate':
        return reply(schema.parse(input))
      case '/api/strategy/prepare': {
        const strategy = schema.parse(input.strategy)
        if (strategy.cloudConsent && process.env.ENABLE_GEMINI !== 'yes')
          return fail('MODEL', 'Gemini disabled', 400)
        const owner = getAddress(
          z
            .string()
            .regex(/^0x[a-fA-F0-9]{40}$/)
            .parse(input.owner),
        )
        const salt = toHex(randomBytes(32))
        const version = strategyVersion(owner, salt, stringify(strategy))
        s.db
          .prepare('INSERT INTO strategies VALUES(?,?,?,?)')
          .run(version, owner.toLowerCase(), stringify(strategy), salt)
        return reply({ version, salt })
      }
      default:
        return fail('NOT_FOUND', 'Unknown endpoint', 404)
    }
  } catch (e) {
    if (e instanceof z.ZodError)
      return fail('INVALID', e.issues[0].message, 400, e.issues[0].path.join('.'))
    if (e instanceof SyntaxError) return fail('INVALID', 'Invalid JSON', 400)
    fail('OFFLINE', 'Chain or index unavailable. Retry.', 503)
  }
})
api.listen(Number(process.env.PORT ?? 8787), '127.0.0.1', () => console.log('RISKIN API', m.chainId))
