import { strategyVersion } from '../packages/shared/proof.ts'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import type { Activity, Address, Strategy } from '../packages/shared/types.ts'
export const stringify = (obj: unknown) =>
  JSON.stringify(obj, (_, v) => (typeof v === 'bigint' ? String(v) : v))
export function store(key: string, amm?:Address) {
  mkdirSync('.runtime', { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(key === ':memory:' ? key : '.runtime/' + key + '.sqlite')
  db.exec(`PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS strategies(version TEXT PRIMARY KEY,owner TEXT,body TEXT,salt TEXT);
 CREATE TABLE IF NOT EXISTS scenario_checks(id TEXT PRIMARY KEY,vault TEXT,activity TEXT);
 CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,vault TEXT,slot INTEGER,nonce TEXT,observation TEXT,activity TEXT);
 PRAGMA temp_store=MEMORY;
 CREATE TEMP TABLE events(id TEXT PRIMARY KEY,height INTEGER,hash TEXT,vault TEXT,activity TEXT);
 CREATE TEMP TABLE cursor(height INTEGER PRIMARY KEY,hash TEXT);
 CREATE TABLE IF NOT EXISTS heartbeat(id INTEGER PRIMARY KEY,at INTEGER);`)
  return {
    db,
    strategy(version: Address, owner: Address) {
      const row = db
        .prepare('SELECT body,salt FROM strategies WHERE version=? AND owner=?')
        .get(version, owner.toLowerCase())
      if (!row) return undefined
      try {
        if (strategyVersion(owner, String(row.salt) as Address, String(row.body),amm) !== version)
          return undefined
        return JSON.parse(String(row.body)) as Strategy
      } catch {
        return undefined
      }
    },
    record(id: string, activity: Activity) {
      db.prepare('UPDATE jobs SET activity=? WHERE id=?').run(stringify(activity), id)
    },
    history(vault: Address): Activity[] {
      return db
        .prepare(
          'SELECT activity FROM scenario_checks WHERE vault=? UNION ALL SELECT activity FROM jobs WHERE vault=? AND activity IS NOT NULL UNION ALL SELECT activity FROM (SELECT activity FROM events WHERE vault=? ORDER BY height DESC,rowid DESC)',
        )
        .all(vault, vault, vault)
        .map((x) => JSON.parse(String(x.activity)))
        .sort((a, b) => b.at - a.at)
    },
  }
}
export type Store = ReturnType<typeof store>
