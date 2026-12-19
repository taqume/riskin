# Connect a Python strategy

Python 3.10+ with the standard library. Use FactoryV4 with RISKIN_MARKET=dex or the separate V3 deployment. On V4, context.liquidity identifies the Uniswap V2 pair and the cash and base reserves in atomic units. Refresh context when reserves change. A stale decision is rejected. No blockchain signing material belongs in this process.

1. In Studio select **Connect your agent**, choose Algorithmic, set limits and review the vault. Create it, approve the deposit, fund it and start it with your test wallet. The owner controls trading permissions.
2. Open that vault. Sign the management challenge to issue a seven-day API credential. Copy the credential once into your local process environment using a secret manager or hidden terminal input. Use a different credential for every community vault. Do not paste it into chat, logs, command arguments or source.
3. From the repository root in Bash, substitute the public vault address and the actual API origin. Use HTTPS outside loopback. The example reads process variables directly. It does not load dotenv files.

```bash
export RISKIN_URL=http://127.0.0.1:8787
export RISKIN_VAULT=0xYourVaultAddress
read -rs -p 'Agent credential: ' RISKIN_TOKEN
export RISKIN_TOKEN
python3 examples/external-agent/agent.py
unset RISKIN_TOKEN
```

The default cycle sends a heartbeat, fetches the actual context and considers buying up to 1 test tUSDC with no open position and a quote of at least 0.99 tMON per unit. Otherwise it waits. Edit `decide` locally to use a different strategy. Use `--watch` for repeated cycles. A heartbeat older than 90 seconds shows offline. Stopping a process does not cancel requests already sent. Rotate or revoke in the owner panel. Revoke the vault's trading authorization separately to stop contract execution.

For an intentional **algorithmic test**, run `python3 examples/external-agent/agent.py --controlled-buy --amount 1` with the same variables. This requests a real test-asset swap if allowed. No AI is involved. The worker must be running. Review history before retrying timeouts. For an isolated demonstration with no manual setup use `pnpm contracts && pnpm test:dex`.

## REST

Base path `/api/v1/agents/{vault}`. Use JSON, `Authorization: Bearer <credential>` and atomic integers encoded as strings. 1 tUSDC equals 1000000, 1 tMON equals 1000000000000000000.

| Request | Meaning |
|---|---|
| POST /heartbeat with {} | Presence, no trading authority |
| GET /context | Snapshot ID, quote for each direction, recent observations, authorization, cash, position and limits |
| POST /decisions | One decision per snapshot, 90 second validity, unique request ID per vault |
| GET /history | Latest 100 decisions. RECEIVED only means queued. Check CONFIRMED and the matching vault event. |

```json
{"action":"BUY","market":"tMON/tUSDC","amountInAtomic":"1000000","requestId":"order-001","snapshotId":"replace-with-current-snapshot-id","reason":"First entry at the configured quote"}
```

SELL uses tMON units. WAIT or HOLD requires zero. Reasons can appear on public activity screens. Never include private strategy text. The API rejects unknown fields, stale nonces, missing credentials, cross-vault requests and amounts beyond the limits. A 429 means wait before trying again. A 409 requires inspecting prior decisions and obtaining fresh context. A 401 requires a valid credential. Never automatically repeat a trade after uncertainty.
