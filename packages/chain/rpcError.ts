// EIP-1193 providers may wrap a JSON-RPC error in data.originalError.
export function rpcError(error: unknown) {
  let current = error
  let code: number | undefined
  let text = ''
  for (let i = 0; i < 5 && current && typeof current === 'object'; i++) {
    const value = current as Record<string, unknown>
    if (typeof value.code === 'number') code = value.code
    if (typeof value.message === 'string') text = value.message
    if (code === 4001 || /revert|user rejected/i.test(text)) break
    if (code === 429 || code === -32005 || /rate limit|too many requests/i.test(text))
      return { code, text, limited: true }
    current = value.originalError ?? value.data ?? value.cause
  }
  return { code, text, limited: false }
}

// Only for reads before a signature. Never retry transaction submission.
export async function preflightRead<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (!rpcError(error).limited) throw error
    await new Promise((resolve) => setTimeout(resolve, 1600))
    return read()
  }
}
