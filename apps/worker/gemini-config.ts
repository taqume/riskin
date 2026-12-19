import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
// Never mix a shell key with the free-tier acknowledgement of another project.
export function freeTierKey() {
  const file = new URL('../../.env.gemini.local', import.meta.url)
  try {
    const config = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : process.env
    return config.GEMINI_FREE_TIER_CONFIRMED === 'yes' ? config.GEMINI_API_KEY?.trim() : undefined
  } catch {
    return undefined
  }
}
