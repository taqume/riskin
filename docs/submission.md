# Evidence, hosting and recording guide

## Verify the record

Start with the [Monad Testnet receipts and addresses](../README.md#monad-testnet-evidence). All four links contain full transaction hashes. They refer to a historical controlled-market deployment on chain 10143. Current RPC availability and the agent's current authorization are separate checks.

| Receipt | Expected check | Recorded observation |
|---|---|---|
| Factory creation | Successful deployment, matching contract address, two test tokens and a separate executor | v2 deployment at block 89,472,552 |
| Personal vault creation | Factory emits VaultCreated with personal flag and version | Personal vault ending Eb31 |
| Owner deposit | Transfer into the same vault, 6 decimal units | 20,000,000 atomic units of tUSDC |
| Authorization | Vault emits a status change to active | Activation recorded. The authorization subsequently expired |

Use an archive RPC for historical calls. Check the receipt status, destination or creation address, block, event emitter and decoded amounts. A successful approval grants an allowance. Verify the deposit separately. Only count a trade after matching the vault's SwapExecuted event, decision identifier, amounts and nonce to a successful receipt. Confirm token transfers and the new vault balances. A quote, an AI decision, a successful simulation or an HTTP success alone cannot establish execution.

### Market selection and local evidence

At Monad Testnet block 89,507,797 the candidate addresses checked by [the read-only probe](../scripts/check-dex.ts) for [LFJ](https://developers.lfj.gg/deployment-addresses/monad_testnet) V1 and LB 2.2 and [zkSwap](https://docs.zkswap.finance/contracts-and-audits/contracts-addresses/dex-monad-testnet) V2 and V3 returned no bytecode. There was no verified router path to test quotes, liquidity or fee behavior for our pair. The [Uniswap announcement](https://blog.uniswap.org/monad-testnet) alone did not establish a current chain 10143 router in the [deployment reference](https://developers.uniswap.org/docs/protocols/v3/deployments/v3-monad-deployments). This is a bounded check. Repeat it before deployment. No mainnet addresses were substituted.

The fallback uses shared project reserves, isolated from deposits and collateral. Block 89,507,750 gave a deployment estimate of 5,544,544 gas at 102 gwei, or 0.565543488 test MON. Re-estimate after configuring the actual executor. Allow separate gas for wallet actions and worker transactions.

Run `pnpm build && sh scripts/test-amm.sh --apple-browser` after the prerequisites in the [README](../README.md#verification). These **disposable Anvil** identifiers document one run. They have no public explorer and will change on rerun.

| Source | Local hash | Result |
|---|---|---|
| Apple Foundation Models | `0xf6e2967afb6cd980a53d261b0bf11ab9a406cc1789cdade8c6c5db95ea083f33` | Chromium closed, autonomous 10 tUSDC BUY, 9.969900600091017092 tMON received. Same hash visible after reopening. Recovery preserved the nonce. |
| Controlled Python algorithm, personal | `0x157cab115010ba3a20ae6fb2c40de1894955f31648b41329bd7598cb8dee805d` | 1 tUSDC BUY, 0.996979096229980468 tMON received |
| Controlled Python algorithm, community | `0x2af8442278c40c7056d238c4017635fe6eb480375f9d5915112f58b306e09a36` | 1 tUSDC BUY, 0.996977105286610644 tMON received |

After the community sale, 1,000 tUSDC became 999.994009. The creator contributed 0.001198 from 200 tUSDC collateral. The second wallet received 999.995207 and the creator received 199.998802. The vault closed with zero cash. This local loss scenario is distinct from the homepage simulator and the separate profit tests.

### Capture next

For each new record keep chain ID, factory and vault, version, action, source, expected and actual atomic amounts, full hash, block, explorer link and receipt status. Keep secrets and prompts out of recordings and public evidence.

- Record the automated worker's decision, close the web page, wait for a fill, then reopen and match the receipt. For an external process, retain its request ID and the matching vault event. Distinguish algorithmic tests from inferred AI choices.
- Show a denied order and the exact contract limit. The controlled local rehearsal simulates a 401 tUSDC order against a 400 cap. The rejection happens before broadcast. There is no transaction hash for it.
- For a separate community vault, capture the creator's collateral transfer, second wallet's join, activation, trade, realized close, participant claim, creator's loss contribution and unused collateral return. Verify recipient balances. Record revocation separately on a personal vault.
- Label market sources throughout. The historical v2 market uses controlled quotes. [FactoryV3](../contracts/src/FactoryV3.sol) creates new project tokens and seeds a shared constant-product AMM from its own test inventory. The quoted tMON price is specific to this pool. A reserve cap or price guard can prevent liquidation. A pending close is not a realized profit or loss. Confirm the terminal event before displaying claims as available.

## Hosting decision

Prefer one operator-controlled, always-on host. Keep the API and one worker in separate supervised processes with the same working directory. Mount persistent local storage at `.runtime/` for SQLite and the verified manifest. Use SQLite-aware backups and test recovery. Keep a single writer for executor transactions. Closing the browser should not stop either process.

| Option | Inactivity and workers | Storage, credentials and cost |
|---|---|---|
| Existing Linux host or dedicated Mac | Disable sleep. Supervise the API and worker. A compatible Mac is needed for Apple model inference. | Local disk and OS-managed secrets. Existing hardware avoids a new hosting subscription. Uptime, networking and backups are the operator's responsibility. |
| Render free web service | Sleeps after 15 minutes without inbound traffic. Background workers aren't a free instance type. | Ephemeral filesystem. Unsuitable for this persistent SQLite setup even with environment secrets. [Free limits](https://render.com/docs/free) |
| Render paid instance with a disk | An always-on web service would need both processes supervised together. A separate managed worker cannot share that disk. | Paid compute and disk. Mount the full runtime directory. [Disk limits](https://render.com/docs/disks) and [environment secrets](https://render.com/docs/configure-environment-variables) |

No hosted service, domain or paid resource is provisioned by this guide.

### Release gate

1. Use a clean checkout and run the [checks](../README.md#verification). Build static assets with `pnpm build`. Serve only `apps/web/dist` over HTTPS with SPA fallback. Proxy `/api/` to a loopback Node process. Keep RPC signers, signing pages, development servers, SQLite, runtime files and Anvil private.
2. Use chain 10143. Verify the deployment manifest, executor, market and token addresses. Compare the configured RPC chain ID and a current block with the explorer. A public RPC can return 429. Keep writes blocked until reads recover.
3. Start with read-only access. For the existing v2 deployment use `pnpm testnet:api` on port 8789 and proxy only the necessary public GET routes. Rate-limit requests at the HTTPS edge. Confirm that responses contain no private prompts or credentials before exposing them. Disable public credential and strategy writes until origin checks, ownership, quotas and redacted logs pass review.
4. Enable write access only for reviewed endpoints. Restrict the worker signer to the testnet executor role. Check its gas separately. Keep AI quotas explicit, provider access opt-in and secrets server-side. An unavailable signer or model should stop the relevant action. A manual MetaMask bridge cannot demonstrate unattended execution.
5. From another device, inspect public histories, then verify an authorized action, an invalid credential and a duplicate decision. Restart the worker while a receipt is pending and reconcile the original hash before testing another request. Test recovery after RPC and provider outages. Retain the public URL only after independent verification.

## 90-second recording plan

Record the actual interface at 1920×1080 or 1440×900. Hide browser profiles, terminal history and all credentials. Show a historical label on replayed records. If a required receipt is missing, show the limitation or a labeled local example.

| Time | Screen and evidence |
|---|---|
| 0–10 s | Opening simulator. Move to −20% and compare 80 versus 84 tUSDC. Label this a simulation. |
| 10–25 s | Studio. Enter one sentence, inspect permissions, highlight the cap and show a denied order. |
| 25–40 s | Connect the Python agent. Show its status and the decision without showing a credential. |
| 40–55 s | Match a fill to the vault and explorer, identifying the actual market and decision source. If only activation is verified, show that receipt and the WAIT decision. |
| 55–75 s | Separate community vault, collateral and second-wallet participation. Show a settled statement with the participant payout and creator contribution. |
| 75–90 s | Creator history, loss and profit side by side, then the repository evidence table. |

## V4 release

The [89-second storyboard](../video/README.md) supersedes the timing sketch above. Its claims depend on the following gates.

**Venue.** A second read at chain 10143 block 89,511,135 again found no code at the eight LFJ and zkSwap candidate addresses. This says nothing about untested addresses. FactoryV4 creates a distinct deployment of the unmodified [Uniswap V2 Core](https://github.com/Uniswap/v2-core) factory from the pinned npm package 1.0.1 (GPL-3.0-or-later, see [source and licence](https://github.com/Uniswap/v2-core/blob/master/LICENSE)). The constructor checks the creation bytecode hash. The protocol fee administrator is zero. The initial liquidity tokens go to address zero. The pair receives one million project test units on each side. RISKIN supplies those units. This is not an official Uniswap deployment, external organic liquidity or a native MON/USD feed. Retain the upstream licence and corresponding source when distributing the dependency.

**Rehearsal.** On chain 31337, `pnpm test:dex:full` used pair `0xe9c3295a5c2BCfd475Bd743EB7085b21ccD1c4D9`. All IDs below identify disposable test transactions. They cannot be looked up on Monad.

| Test | Receipt | Verified result |
|---|---|---|
| Apple Foundation Models | `0x6df6310ccc2ac4a624784a909fae8f22f35bb06af6122a4fb8d8bbafb0327318` | Browser closed before worker launch. 10 tUSDC bought 9.969900600091017092 tMON. Same receipt after restart. |
| Python, fixed input | `0x4258bf3fee285fd859a5f28f65be260f8bcab50f93adc4086facb8f5799ccf17` | Pair event matched the adapter, personal recipient and exact vault amounts. |
| Python, separate community round | `0x4d4c3dbd9eee8cf32bbeceeb777f81dfd86fdf8165b4349731582fe93da0665a` | Pair event matched the community vault. After unwind, 999.995207 tUSDC went to the participant and 199.998802 to the creator. |

**Release gates, in order**

1. Resolve the permissionless pair risk before inviting public deposits. Arbitrary swaps, or direct token transfers followed by pair synchronization, can change spot reserves. The unrestricted test faucet magnifies this risk. The price band and depth checks can delay or prevent settlement. The ±20% simulator is illustrative, outside the ordinary V4 trading band. Do not promise that a public round can always unwind. No independent oracle or security audit is in place.
2. Provision an isolated gas-only testnet account and a private loopback signing service. Use `WORKER_ADDRESS`, `WORKER_SIGNER_URL`, comma-separated `EXECUTION_OWNERS` and a meaningful `MIN_GAS_WEI`. Never use the deployer, a participant or a personal wallet as the automated signer. Verify chain, account and signer policy before binding an immutable executor. The worker checks its allowlist. The on-chain contract enforces vault limits independently.
3. Run `RISKIN_MARKET=dex pnpm amm:estimate`. At block 89,511,577 the estimate was 11,117,426 gas at 102 gwei (1.133977452 test MON). This excludes later wallets and worker calls. Confirm pending transactions and fresh balances. With the deployer present use `RISKIN_MARKET=dex pnpm chain:sign` on 127.0.0.1:8791, approve the exact zero-value factory creation, wait for the receipt and stop the signer page. Keep all v2 and V3 manifests. Validate `.runtime/10143.dex.json` against factory, pair, adapter, token order and reserves.
4. Run `RISKIN_MARKET=dex pnpm testnet:api` and `CHAIN_ID=10143 RISKIN_MARKET=dex pnpm worker:dev` in separate processes. Start a single preview with `pnpm build && pnpm testnet:web` only during the supervised session. The [Caddy template](../deploy/Caddyfile) is untested and read-only. No signer or private credentials may be published.
5. Obtain fresh owner and participant signatures for V4. Repeat the receipt checks above on chain 10143 including a denial, expiry, settlement, balance deltas and claims. Capture the actual explorer pages before editing the video. Close services after testing.
