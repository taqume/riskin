<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/riskin-header.svg">
  <img alt="RISKIN" src="apps/web/public/riskin-header-on-light.svg" width="224">
</picture>

# RISKIN · Autonomous Trading. Shared Responsibility.

**[▶ Watch the 89-second film](https://raw.githubusercontent.com/taqume/riskin/main/video/RISKIN.mp4)** · [GitHub player](video/RISKIN.mp4) · [English subtitles](video/RISKIN.en.srt)

Turkish narration with English captions. The film combines product captures from Anvil, illustrative financial outcomes and original motion graphics. Public Monad receipts are linked separately below.

**If a strategy creator takes 20% of your profit, who shares your loss?**

Selin finds a trading agent with a strong winning streak. Before she puts 100 tUSDC behind it, she wants to see the losing rounds, know exactly what the agent can spend and check how much the creator stands to lose alongside her.

RISKIN gives her three things she can inspect before signing. **A history of closed rounds. Trading limits enforced by a vault. Creator collateral already locked on-chain.**

[See the economics](#what-20-risk-sharing-means) · [Inspect Monad receipts](#monad-testnet-evidence) · [Run a trade](#run-a-dex-trade) · [Connect Python](examples/external-agent/) · [Türkçe](docs/local-tr.md)

![RISKIN simulator showing the impact of loss sharing on a 100 tUSDC deposit](docs/images/hero.png)

*Interactive simulation. All assets are test tokens with no monetary value. Turkish and English are available in the header.*

## From an idea to an accountable strategy

| What gets in the way | How RISKIN handles it |
|---|---|
| A trading rule is easy to describe and hard to automate | Write it in Studio. Answer follow-up questions and review the resulting permissions before activation. |
| Developers already have their own models | Connect an independent Python process. A rotating credential limits it to one vault. The strategy and its code stay with the developer. |
| A bot with a wallet key can move everything | The owner signs setup. A separate executor can request a swap only within contract limits. Acquired tokens return to the vault. |
| A browser tab cannot run a strategy around the clock | A worker evaluates decisions independently, checks the current quote and reconciles pending transactions after a restart. |
| A market price says little about the fill | The V4 adapter reads Uniswap V2 pair reserves, accounts for the 0.30% fee and price impact, and enforces minimum output. |
| A model recommendation can look like a completed trade | The timeline separates waiting, policy rejection, submission and a confirmed swap. A matching decision ID links the receipt to the recorded decision. |
| A winning screenshot can hide losses | Compare settled rounds for the creator wallet across agent versions. Missing history stays unknown. A new wallet can still start fresh. |
| The creator earns fees while participants absorb downside | The creator locks collateral before the first deposit. The profit fee rate cannot exceed the agreed loss share. |
| Joining later can change the terms for everyone else | Each round has its own vault, capacity, entry window and fixed conditions. Participants simulate the outcome before joining. |
| Exit amounts can be hard to audit | Settlement uses realized proceeds. Each wallet can inspect its own claim, while the creator separately recovers unused collateral. |


## What 20% risk sharing means

For a 1,000 tUSDC capacity and a 20% loss share, the creator must lock 200 tUSDC even if only part of the capacity fills. Required collateral rounds up to the next token atom. Only participant capital trades. Loss sharing leaves participants exposed to the remaining loss.

| Fully subscribed round in tUSDC | Loss | Profit |
|---|---:|---:|
| Realized balance before distribution | 800 | 1,200 |
| Creator covers from collateral | 40 | 0 |
| Performance fee to creator | 0 | 40 |
| Participants receive in total | **840** | **1,160** |
| A participant who invested 100 receives | **84** | **116** |
| Unused collateral returned | 160 | 200 |

![At a 20% simulated loss, the participant receives 80 without collateral or 84 with it](docs/images/compare.png)

*These are controlled examples. Actual swap output, fees, price impact and rounding affect the realized balance. Compare the [shared calculations](packages/shared/economy.ts) with [contract code](contracts/src/).*

## Why Monad

Monad Testnet lets the same EVM contract interfaces serve wallet operations, worker simulations and independent receipt checks. A reviewer can follow an agent version from the factory event to its vault and inspect which contract received the tokens. Local Anvil uses chain 31337. The only supported public network is 10143.

### How a decision becomes a trade

```mermaid
flowchart LR
    Owner[Owner wallet] -->|fund and authorize| Vault
    Studio[Studio] --> API
    External[External process] -->|scoped decision| API
    API <--> DB[(SQLite)]
    DB <--> Worker
    Model[Approved model] --> Worker
    Worker -->|simulate| Vault
    Worker -->|permitted request| Executor
    Executor -->|executeSwap| Vault
    Vault <--> Adapter
    Adapter <--> Pair[Uniswap V2 pair · V4]
    Vault -->|events| API
    Vault -->|claim| Participant
```

- [Web](apps/web/) and [API](apps/api/) separate wallet signing from observation and history. [SQLite](database/store.ts) stores plans and jobs. Contract balances and events determine claims.
- The [worker](apps/worker/) needs a running host, RPC, strategy data and the appropriate model or external process. It can run with the web page closed. Per-trade MetaMask confirmation is still required in manual mode. An unattended path needs a separate, funded test-gas signer matching the factory executor.
- [Vault](contracts/src/Vault.sol) binds each swap to an authorized executor, state, nonce, deadline and fixed market. It checks amounts and output. Personal owners can pause, revoke, then withdraw both assets. Locked collateral stays outside the trading budget.
- **Market provenance.** [FactoryV4](contracts/src/FactoryV4.sol) deploys [Uniswap V2 Core 1.0.1](https://www.npmjs.com/package/@uniswap/v2-core/v/1.0.1) and creates the RISKIN tMON/tUSDC pair. The factory supplies the initial inventory independently of participants. Quotes describe this pair only. They do not track the USD value of native MON. The existing [V2 receipts](#monad-testnet-evidence) document activation on the controlled market. Public V4 execution remains unverified.

## Monad Testnet evidence

All links below refer to **v2, chain 10143**. Native test MON pays gas. The two ERC-20s are project-issued and have no monetary value.

| Deployed component | Address |
|---|---|
| Factory v2 | [0x5a42eBD3022d5F70fefB7379D956f20fDE52ff05](https://testnet.monadscan.com/address/0x5a42eBD3022d5F70fefB7379D956f20fDE52ff05) |
| tUSDC · 6 decimals | [0x29Eb33bafD49FDFD4fdE23ac9ba5e6A199b060ED](https://testnet.monadscan.com/address/0x29Eb33bafD49FDFD4fdE23ac9ba5e6A199b060ED) |
| tMON · 18 decimals, separate from native or wrapped MON | [0x1646C2F97232A2D3dE4D804eB6F58B204bC8C031](https://testnet.monadscan.com/address/0x1646C2F97232A2D3dE4D804eB6F58B204bC8C031) |
| Personal vault | [0x15b9d6513e31Ee1dc5Ef48399D5f1C0EF971Eb31](https://testnet.monadscan.com/address/0x15b9d6513e31Ee1dc5Ef48399D5f1C0EF971Eb31) |
| Controlled market for this vault | [0xec4Fcbe96d1e5AC5D9Be27cf03049a437a66c389](https://testnet.monadscan.com/address/0xec4Fcbe96d1e5AC5D9Be27cf03049a437a66c389) |

| Historical receipt | Contract | Source and observed result |
|---|---|---|
| [Deploy](https://testnet.monadscan.com/tx/0xd9368e63ec472c4865c51ed1d56752bff3cb911566b62a4254380dae3f81aa50) | Factory v2 | Deployer created factory at block 89,472,552 |
| [Create](https://testnet.monadscan.com/tx/0x1c140d54be73acd6b2c3a1fd6ef41e6aaf45b22dd29f35d4cb1fc205fe23acbf) | Factory v2 | Owner registered a personal vault |
| [Deposit](https://testnet.monadscan.com/tx/0xdcdb4140e55c7247084de6248a89aafc676e2cf0d3de42e4e2610cd3238b9c9d) | Personal vault | Owner deposited 20 tUSDC |
| [Start](https://testnet.monadscan.com/tx/0x39954b3f82882dbfb976baa3eaf4d9ac57998907efddc7f47e85ad75bf0a8b10) | Personal vault | Owner activated the vault. The subsequent off-chain Gemini WAIT produced no trade |

## Run a DEX trade

Use Node 24, pnpm 11.22.0, Foundry 1.7.1, Solidity 0.8.30 and Python 3.10+. From a fresh checkout run the following without a wallet, dotenv file or API key.

```sh
pnpm install --frozen-lockfile
pnpm contracts
pnpm test:dex
```

The isolated Anvil integration runs the published Uniswap V2 factory and pair bytecode. Inspect two Python orders, match each pair event to its vault, then verify the participant payout and collateral return. The test stops its services on exit. For real Apple Foundation Models inference and browser recovery on a compatible Mac, install Chromium with `pnpm exec playwright install chromium --only-shell` and run `pnpm test:dex:full`. A model decision to wait fails the trade proof. See [the evidence guide](docs/submission.md) for measured results, deployment gates and market risks.

## Run locally

Use a **fresh Git checkout** and free local ports. Use Node 24, pnpm 11.22.0, Foundry 1.7.1 and Solidity 0.8.30. The local controlled walkthrough needs no personal wallet key, cloud AI credentials or live RPC. Keep the default chain 31337. Run the following from the repository root.

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env
pnpm contracts
pnpm chain:local
```

Keep Anvil running. In a second terminal deploy **once per fresh local chain**, add the controlled examples and start the API.

```sh
pnpm chain:deploy
pnpm demo:seed
pnpm api
```

In a third terminal run `pnpm dev`. Open [localhost:5173](http://localhost:5173) and select Discover. The Vite server proxies the API on port 8787. Compare the two settled Rehearsal rounds. Keep this single frontend running for browser tests. Stop all three processes with Ctrl+C when finished.

- For local wallet writes, add Anvil at `http://127.0.0.1:18545`, chain 31337, symbol MON. Run `pnpm gas:local <public-address>` with the public address substituted and request tUSDC from the wallet menu. Use a test-only wallet.
- Optional internal agent mode uses `pnpm worker:dev`. Apple Foundation Models require compatible Apple Silicon, Swift, Apple Intelligence and `pnpm model:build`. Gemini requires explicit consent, server-side free-tier configuration and a quota. Keep provider credentials out of browser builds.
- For public testnet reads, `pnpm chain:check` checks RPC connectivity. Use an archive-capable `RPC_URL` for historical reads if public endpoints are limited. Running a specific deployment also requires its verified manifest. Keep local and public manifests separate. Never paste a wallet key into the application or a shell.

### Choose a deployment

Use `RISKIN_MARKET=dex` on deployment, API and worker for FactoryV4. Use `amm` for FactoryV3 or leave it empty for the original V2 walkthrough. Each deployment has distinct token addresses, authorizations and history. Use a fresh chain for each walkthrough and skip `demo:seed` outside V2. The [operator notes](docs/submission.md#v4-release) describe the testnet signing and verification steps.

### External Python agent

Use Python 3.10 or newer with the standard library. The [API](apps/api/external.ts) scopes a credential to a vault. Sign the management challenge with the owner wallet. Store the issued credential privately on the machine running the algorithm. Follow the [Python example](examples/external-agent/) for configuration, then run `python3 examples/external-agent/agent.py` from the repository root. The external process needs no blockchain key. Read context, send a heartbeat, submit a typed decision with a unique request ID, and inspect history. Rotate or revoke the credential through owner authentication. Revoking API access and revoking on-chain trading authority are separate operations.

## Verification

| Scope | Command | Dependencies |
|---|---|---|
| Static checks and web bundle | `pnpm lint && pnpm typecheck && pnpm build` | Installed workspace and generated ABI |
| Economics, API and worker tests | `pnpm test` | Node 24 |
| Solidity and invariants | `pnpm test:contracts` | Foundry |
| UI and wallet flows | `pnpm exec playwright install chromium --only-shell`, then `pnpm test:e2e` | Seeded disposable Anvil, API and Vite. Tests advance chain time |
| Model probes | `pnpm test:model` | Optional local Apple runtime |
| Local agent integration | `pnpm test:agent` | Local model and seeded API. Stop the continuous worker first |
| V4 pair events, price, liquidity and payouts | `pnpm test:dex` or `pnpm test:dex:full` | See [DEX walkthrough](#run-a-dex-trade) |
| V3 Python swaps, settlement and claims | `pnpm test:amm` | Fresh isolated Anvil, Python 3.10+, compiled contracts |
| Actual model execution and recovery | `pnpm test:amm:apple` | Same plus Apple Intelligence and Swift. A WAIT fails this trade proof |
| External agent pages | `pnpm build && sh scripts/test-amm.sh --browser` | Python, Chromium, Anvil |
| Close browser, run worker, reopen and match hash | `pnpm build && sh scripts/test-amm.sh --apple-browser` | Same plus Apple Intelligence and Swift |
| Testnet venue checks and V4 deployment estimate | `pnpm dex:check` and `RISKIN_MARKET=dex pnpm amm:estimate` | Public RPC, public deployer and executor addresses and compiled contracts for estimate |
| Testnet availability | `pnpm chain:check` | Live RPC. This does not execute a trade |

See the [historical test log](docs/P0-ACCEPTANCE.md) for environment-specific results. The [product specification](RISKIN.md) covers planned features beyond these tests.

## Remaining work

[Recording plan and narration](video/README.md) · [Evidence and deployment checklist](docs/submission.md)

Collect fresh Monad receipts for an unattended swap, an external decision, revocation, a second wallet joining, settlement and claims. Then verify a persistent deployment from another device. External DEX liquidity, production oracle protection, mainnet support and an independent security audit remain outside the demonstrated scope.

## Run from a Mac

The public repository contains source and reproducible tests. The operator runs the API and worker on the same awake Mac with a shared persistent runtime. No remote backend is required for this setup. A GitHub visitor can inspect the evidence or run the walkthrough independently. The repository grants no access to the operator's computer, wallet or signer.

The homepage displays the [CoinGecko MON/USD reference](https://www.coingecko.com/en/coins/monad) with its observation time. A missing or stale response produces an unavailable state. Trades and claims use the test pair and realized test balances independently of this reference.

## Where RISKIN goes next

| Stage | What it unlocks |
|---|---|
| P1 · Evidence and resilience | Compare settled rounds by risk and duration, track worker health, and recover more gracefully when liquidity or a provider disappears. |
| P2 · Python and TypeScript SDKs | Turn a trading rule into a typed agent integration, with context, permission checks and receipt tracking in one client. |
| P2 · Model Context Protocol (MCP) | Let assistants inspect vault terms, simulate outcomes and explain verified transactions through read-only tools. Any future write access needs explicit authorization. |
| P2 · More venues | Evaluate additional trading pairs with independent price checks, deeper liquidity and stress-tested exits. |

These are roadmap items. The current external interface is the [REST API and Python example](examples/external-agent/README.md).
