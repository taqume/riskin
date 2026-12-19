# RISKIN web · design system (P0)

Light or dark surfaces, a single primary action and a short explanation lead each task. Use violet for brand, selection, actions and creator collateral. Reserve tabular density for decisions involving money.

## Language and disclosure

- Start in Turkish. Keep the TR / EN buttons in the header at every width. Save `riskin.language` locally and preserve the current route, form, connected account and simulator when toggling.
- `lib/i18n.ts` controls locale. Use `lib/format.ts` for human-readable dates, decimals and rates. Keep atomic values, contract calls and user-authored strategies intact. `lib/messages.ts` translates known provider messages only.
- Home pairs the localized creator risk-sharing headline with two paths and one interactive simulation. The dial represents the split of a hypothetical 100 tUSDC investment. Include numeric signs and a text breakdown for people who cannot distinguish its colors.
- Discover exposes one searchable, filtered list, six rows at a time. Open rounds come first, then active rounds and history. Never rank by yield.
- Studio asks for a name and goal, then missing limits, then explicit review. On the pool overview, keep detailed permissions expandable and show the fixed market, cover limit, fee, cancellation time and lock terms at confirmation.

## Files
- `src/styles.css`: tokens, shell, primitives (buttons, pills, status, panels, kv ledger, stats, forms, range, notices, tables, modal, tabs, responsive).
- `src/components.css`: signature components and page layouts.
- `src/components/ui.tsx`: Amount, Delta, Addr (copy + explorer + full value in title), TxLink, Status, Notice, Field, TextInput, Segmented, Check2, Meter, Empty, Skeleton, Modal (native `<dialog>`), Stat.
- `src/components/Simulator.tsx` (A), `src/components/Trust.tsx` (B, C, D, E), `src/components/Shell.tsx` (nav, wallet, network, banners, tx dialog).

## Appearance and navigation

Use the system preference until a visitor chooses light or dark. Read `riskin.theme` before first paint. `src/components/Theme.tsx` follows OS changes in system mode. `src/refine.css` maps light surfaces to #F7F8FC and #FFFFFF with #181727 text, #6335E7 actions, #00724E gains and #B32640 losses. Use the supplied wordmark for each surface.

Guests can discover, draft and explore the mechanism. After connection show personal destinations. Keep creator URLs public. Put network disclosures in the wallet and signing flow. Keep unconfirmed hashes recoverable across disconnection.

The six homepage sections share one return input. Use `src/pages/showcase.css` for the scroll narrative. Use three step buttons to update one illustration in place. Fit each chapter between the navigation bars. Allow extra space for expanded explanations and browser zoom. Keep examples labeled and reveal content immediately under reduced motion.

## Tokens
| Group | Values |
|---|---|
| Brand | `--violet-600 #7145FC` (actions, collateral), `--violet-300 #A48AFF` (accent text), `--paper #F4F4FF`, `--ink #171427` |
| Surfaces | `--bg #0C0C11`, `--surface-1 #15151D`, `--surface-2 #1D1D28`, `--surface-3 #282833`, `--line #292933`, `--line-strong #424250` |
| Text | `--text #F4F4FF`, `--text-2 #B7B7C8`, `--text-3 #9999AC` (labels and metadata) |
| Semantics | profit `#3ED598`, loss `#FF7A7A`, warning `#F2B84B`, info `#7CB8FF`. Always paired with a non-color cue: `+`/`−` sign, ▲/▼, icon, or a word ("Rejected", "Confirmed on-chain"). Loss segments are also hatched. |
| Type | System UI stack (no font download, no license risk); mono stack for addresses/hashes. Scale 12/13/15/18/24/32, hero clamp up to 64.8px. |
| Numbers | `.num` = tabular figures + nowrap. Money is bigint atomic until render; `units()` truncates (never rounds up) to 2 dp, exact value in `title`. Signed values use U+2212. |
| Space | 4px grid (`--s1`…`--s16`). Radius 6/8/12 only. One elevation (`--shadow-pop`) for popovers/dialogs. |
| Motion | 120/220ms, `cubic-bezier(.2,.7,.2,1)`: slider/breakdown widths, timeline entry fade, pop-in. Pulse only on live status dots. `prefers-reduced-motion` disables all. Numbers never animate. |
| Breakpoints | 1100 (tables → card rows, hero stacks), 960 (top nav → bottom tab bar, split → single column), 720 (forms single column, stats 2-up), 380 (tight header). Verified 1440/1280/1024/768/390/360. |

## Rules
- Header: `riskin-header.svg` or `riskin-header-on-light.svg` (stylized R starts the wordmark; never add a second R). Favicons from `public/`.
- Show the connected environment (Anvil or Monad Testnet) and explain that the test assets have no monetary value. Scenario market is labeled wherever prices or scenario entries appear.
- One primary action per panel. Approval is always a separate, labeled step ("Allowance only · no funds move").
- Writes are disabled with a stated reason when: no wallet, wrong/unsupported chain (143 mainnet explicitly rejected), or a tx is pending.
- Tx progress: Waiting → Awaiting signature → Submitted (hash) → Receipt confirmed → balances re-read. Pending hash kept in sessionStorage for recovery after refresh.
- Empty history is never shown as 0%. Estimates are labeled "estimate / mark-to-market"; only settled values are "final".

## Signature components
- **A Personal Outcome Simulator**: amount, −100…+100% slider + exact numeric input + neutral reset; claim and net headline; split bar (kept / collateral cover / your loss or principal / profit / fee); ledger with "With you joined" vs "At full capacity"; maximum compensation now and at capacity. Personal compensation uses the published share at both funding levels. Uses `previewOutcome` from `packages/shared/economy.ts` only (planned amount counted once).
- **B CollateralCard**: locked amount, loss share, collateral vs max capital bar, max total compensation (current/capacity), full-loss coverage, explicit residual risk. Publish shows the capacity-based minimum rounded up to the next tUSDC atom and offers corrections without changing the terms.
- **C Timeline**: time (UTC in title), action, amounts in→out, source tag (AI / Scenario / On-chain / Automation), reason, stage chip that separates decision-only, rejected-before-sending, submitted, confirmed, failed, plus policy text and tx link.
- **D PermissionReview**: "Agent can" limits vs "Agent can never", network, factory-assigned executor, capital, fees, highlighted irreversible conditions.
- **E SettlementStatement**: principal → closing value (gross %) → gross share → + compensation → − performance fee → final claim → net. P0: no ticket, no protocol fee; gas excluded. Show creator fees, collateral used, collateral returned and net separately.
- **Creator history** uses one wallet across agents and versions. Show counts and participant net before entry. Expand for amounts, first registration and ranked rounds. Missing evidence and no settled rounds have distinct states.

## Resources
Reviewed [Impeccable](https://github.com/pbakaus/impeccable) for reducing density, [Linear](https://linear.app/) for hierarchy, [shadcn Questionnaire](https://ui.shadcn.com/docs/components/base/questionnaire) for staged inputs and [coss Number Field](https://coss.com/ui/docs/components/number-field) for amount presentation. The implementation uses existing React components and local SVG. No external component source or additional package was imported. Icons use the existing lucide-react dependency. See the generated license inventory for attribution.
