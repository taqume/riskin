// Display only. Neither the strategy nor the settlement engine imports this module.
export function reference(data: unknown, now = Date.now()) {
  const coin = (
    data as { monad?: { usd?: number; last_updated_at?: number } } | null
  )?.monad;
  const usd = coin?.usd;
  const at = coin?.last_updated_at;
  if (
    typeof usd !== "number" ||
    !Number.isFinite(usd) ||
    usd <= 0 ||
    typeof at !== "number" ||
    !Number.isSafeInteger(at) ||
    at * 1000 > now ||
    now - at * 1000 > 300000
  )
    return null;
  return { usd, at };
}
let next = 0;
let pending: Promise<ReturnType<typeof reference>> | undefined;
export async function monUsd() {
  if (!pending || Date.now() >= next) {
    next = Date.now() + 60000;
    pending = fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=monad&vs_currencies=usd&include_last_updated_at=true",
      { signal: AbortSignal.timeout(4000), redirect: "error" },
    )
      .then(async (r) => (r.ok ? reference(await r.json()) : null))
      .catch(() => null);
  }
  const value = await pending;
  return value && Date.now() - value.at * 1000 <= 300000 ? value : null;
}
