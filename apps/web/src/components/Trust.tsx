import { message } from '../lib/messages.ts'
import { t } from '../lib/i18n.ts'
// Signature trust components: B Collateral, C Decision timeline, D Before-activation review, E Settlement statement.
import { protection } from '../../../../packages/shared/economy.ts'
import type { ReactNode } from 'react'
import {
  Ban,
  Check,
  CircleCheck,
  CircleDot,
  CircleX,
  Lock,
  ShieldCheck,
  TriangleExclamationPoint,
} from 'lucide-react'
import type { Activity, Address, Rules, Vault } from '../../../../packages/shared/types.ts'
import { dateTime, short, MON, pct, units, USDC } from '../lib/format.ts'
import { big, claimFor, grossBps, SOURCE, stageOf, STAGE, type Stage } from '../lib/pool.ts'
import { Addr, Amount, Delta, Status, TxLink } from './ui.tsx'

/* ================= B · Creator collateral ================= */
export function CollateralCard({
  v,
  compact = false,
}: {
  v: Pick<Vault, 'collateral' | 'lossBps' | 'total' | 'maxTotal'>
  compact?: boolean
}) {
  const C = big(v.collateral)
  const r = BigInt(v.lossBps)
  const maxP = big(v.maxTotal)
  const P = big(v.total)
  const maxComp = (total: bigint) => protection(total, C, r).maximum
  const exhaustion = protection(maxP, C, r).exhaustionBps
  const ratio = maxP > 0n ? Number((C * 10000n) / maxP) / 100 : 0
  return (
    <div className="collat">
      <div className="collat-top">
        <div>
          <div className="eyebrow" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <Lock size={12} aria-hidden /> {t('Collateral', 'Teminat')}
          </div>
          <div className="collat-amt num">
            {units(C)} <small>tUSDC</small>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="eyebrow">{t('Loss share', 'Zarar payı')}</div>
          <div className="collat-amt num" style={{ fontSize: 'var(--fs-lg)' }}>
            {pct(r)}
          </div>
        </div>
      </div>
      <div
        className="collat-bar"
        role="img"
        aria-label={t(
          `Collateral equals ${ratio.toFixed(1)}% of maximum pool capital`,
          `Teminat kapasitenin %${ratio.toFixed(1).replace('.', ',')} kadarı`,
        )}
      >
        <span style={{ width: `${Math.max(1.5, Math.min(100, ratio))}%` }} />
      </div>
      <div className="range-scale num">
        <span>
          {t('At capacity', 'Tam kapasitede')} · {pct(ratio * 100)}
        </span>
        <span>
          {units(maxP, USDC, 0)} {t('cap', 'üst sınır')}
        </span>
      </div>
      {!compact && (
        <dl className="kv" style={{ marginTop: 'var(--s3)' }}>
          <div>
            <dt>{t('Max total compensation, current pool', 'Şu anki azami telafi')}</dt>
            <dd className="num">{units(maxComp(P))}</dd>
          </div>
          <div>
            <dt>{t('Max total compensation, full capacity', 'Tam kapasitede azami telafi')}</dt>
            <dd className="num">{units(maxComp(maxP))}</dd>
          </div>
          <div>
            <dt>{t('Collateral exhausted at pool loss of', 'Tam kapasitede tükenme')}</dt>
            <dd className="num">{exhaustion === null ? t('Not exhausted', 'Tükenmez') : pct(exhaustion)}</dd>
          </div>
        </dl>
      )}
      <p className="collat-warn">
        <TriangleExclamationPoint size={14} aria-hidden />{' '}
        {t(
          'Only realized trading losses count. You can lose most of your deposit. Contract, price feed and liquidity failures are not insured.',
          'Yalnız gerçekleşen işlem zararı paylaşılır. Yatırdığın tutarın çoğunu kaybedebilirsin. Sözleşme, fiyat kaynağı ve likidite hatalarına karşı sigorta yoktur.',
        )}
      </p>
    </div>
  )
}

/* ================= C · Decision timeline ================= */
const STAGE_ICON: Record<Stage, ReactNode> = {
  decision: <CircleDot aria-hidden />,
  rejected: <CircleX aria-hidden />,
  submitted: <CircleDot aria-hidden />,
  confirmed: <CircleCheck aria-hidden />,
  failed: <CircleX aria-hidden />,
  info: <CircleDot aria-hidden />,
}

function amountLine(a: Activity) {
  const act = a.action.toUpperCase()
  const inDec = act === 'BUY' ? USDC : MON
  const outDec = act === 'BUY' ? MON : USDC
  const inSym = act === 'BUY' ? 'tUSDC' : 'tMON'
  const outSym = act === 'BUY' ? 'tMON' : 'tUSDC'
  if (!['BUY', 'SELL', 'REDUCE'].includes(act)) return null
  return (
    <span className="num">
      {a.amountIn && big(a.amountIn) > 0n && (
        <>
          {units(a.amountIn, inDec)} {inSym}
        </>
      )}
      {a.amountOut && big(a.amountOut) > 0n && (
        <>
          {' '}
          → {units(a.amountOut, outDec)} {outSym}
        </>
      )}
    </span>
  )
}

export function Timeline({
  items,
  chainId,
  limit,
  emptyText,
}: {
  items: Activity[]
  chainId?: number
  limit?: number
  emptyText?: string
}) {
  // Match the worker decision to its exact receipt, without folding unrelated chain events.
  const fills = new Map(
    items
      .filter((a) => a.source === 'Chain' && a.hash && ['BUY', 'SELL'].includes(a.action))
      .map((a) => [a.hash, a.decisionId]),
  )
  const paired = new Set(
    items
      .filter(
        (a) =>
          (a.source === 'AI' || a.source === 'External') &&
          a.hash &&
          a.decisionId &&
          fills.get(a.hash) === a.decisionId &&
          stageOf(a) === 'confirmed',
      )
      .map((a) => a.hash),
  )
  const sorted = items
    .filter((a) => !(a.source === 'Chain' && paired.has(a.hash) && ['BUY', 'SELL'].includes(a.action)))
    .sort((a, b) => b.at - a.at)
    .slice(0, limit ?? items.length)
  if (!sorted.length)
    return (
      <p className="muted" style={{ fontSize: 'var(--fs-sm)', padding: 'var(--s4) 0' }}>
        {emptyText ??
          t('No decisions recorded yet. An empty history is not a 0% result.', 'Henüz karar yok.')}
      </p>
    )
  return (
    <ol className="tl">
      {sorted.map((a, i) => {
        const st = stageOf(a)
        const meta = STAGE[st]
        return (
          <li key={`${a.at}-${i}-${a.hash ?? ''}`} className="tl-item" data-stage={st}>
            <span className="tl-node" data-tone={meta.tone || undefined}>
              {STAGE_ICON[st]}
            </span>
            <div className="tl-body">
              <div className="tl-head">
                <span className="tl-action">{message(a.action.replace(/([a-z])([A-Z])/g, '$1 $2'))}</span>
                {amountLine(a)}
                <span className="tag">
                  {paired.has(a.hash) && a.source === 'AI'
                    ? t('AI decision + receipt', 'Yapay zekâ kararı + makbuz')
                    : paired.has(a.hash) && a.source === 'External'
                      ? t('External decision + receipt', 'Harici karar + makbuz')
                      : (SOURCE[a.source] ?? a.source)}
                </span>
                <time
                  className="subtle num"
                  dateTime={new Date(a.at * 1000).toISOString()}
                  title={new Date(a.at * 1000).toUTCString()}
                  style={{ marginLeft: 'auto', fontSize: 'var(--fs-xs)' }}
                >
                  {dateTime(a.at)}
                </time>
              </div>
              {a.observation && <div className="tl-evidence">
                {a.marketSource ? a.marketSource : t('Controlled price','Kontrollü fiyat')} {a.observation.price} tUSDC · {t('Budget left','Kalan bütçe')} {a.observation.remainingBudget} tUSDC
              </div>}
              {a.strategyVersion && <details className="explain"><summary>{t('Decision details','Karar ayrıntıları')}</summary>
                <div className="tl-evidence">{a.model} · Agent #{a.agentId} · {t('Version','Sürüm')} {a.strategyVersion}
                {a.observation && <p>{t('Position','Pozisyon')} {a.observation.base} tMON</p>}
                {a.decisionId && <code>{a.decisionId}</code>}</div>
              </details>}
              {a.reason && <p className="tl-reason">{message(a.reason).replace(/0x[\da-f]{40,64}/gi, value => short(value))}</p>}
              <div className="tl-meta">
                <Status tone={meta.tone} icon={<span className="dot" aria-hidden />}>
                  {meta.label}
                </Status>
                {a.verifiedContent !== undefined && (
                  <span className="subtle">{a.verifiedContent
                    ? t('Decision matches on-chain digest', 'Karar zincirdeki özetle eşleşti')
                    : t('Decision could not be verified', 'Karar doğrulanamadı')}</span>
                )}
                {a.policy && (
                  <span className="subtle">
                    {
                      {
                        passed: t('Policy passed', 'Kurallara uygun'),
                        rejected: t('Policy rejected', 'Kurallar reddetti'),
                        unavailable: t('Check unavailable', 'Doğrulanamadı'),
                        'not-needed': t('No order', 'Emir yok'),
                      }[a.policy]
                    }
                  </span>
                )}
                {a.rejection && <span>{message(a.rejection)}</span>}
                {a.status &&
                  !/^(decision|confirmed|submitted|pending|success|recorded)$/i.test(a.status.trim()) && (
                    <span className="subtle">
                      {t('Status ·', 'Durum ·')} {message(a.status)}
                    </span>
                  )}
                {a.hash && <TxLink hash={a.hash} chainId={chainId} />}
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ================= D · Before activation review ================= */
export function PermissionReview({
  rules,
  executor,
  chainId,
  capital,
  durationLabel,
  mode,
  extraNever = [],
  dangers = [],
}: {
  rules: Rules
  executor?: Address
  chainId?: number
  capital?: bigint
  durationLabel: string
  mode: 'personal' | 'pool'
  extraNever?: string[]
  dangers?: ReactNode[]
}) {
  const can: [string, ReactNode][] = [
    [
      t('Market', 'Piyasa'),
      <>{t('tMON / tUSDC spot only, fixed adapter', 'tMON / tUSDC spot · sabit rota')}</>,
    ],
    [t('Max buy per trade', 'Tek alım sınırı'), <Amount frac={6} value={rules.maxBuy} />],
    [
      t('Max sell per trade', 'Tek satış sınırı'),
      <Amount frac={6} value={rules.maxSell} decimals={MON} unit="tMON" />,
    ],
    [t('Daily buy budget', 'Günlük alım bütçesi'), <Amount frac={6} value={rules.dailyBudget} />],
    [t('Trades per day', 'Günlük işlem adedi'), <span className="num">{rules.dailyTrades}</span>],
    [t('Max slippage', 'Azami fiyat kayması'), <span className="num">{pct(rules.slippageBps)}</span>],
    [t('Authorization period', 'Yetki süresi'), <span>{durationLabel}</span>],
  ]
  const never = [
    t('Withdraw or transfer funds to any address', 'Varlık çekemez veya aktaramaz'),
    t('Raise its own limits or change the pair', 'Sınırları artıramaz, pariteyi değiştiremez'),
    t('Borrow, use leverage or bridge', 'Borç, kaldıraç veya köprü kullanamaz'),
    mode === 'pool'
      ? t('Touch creator collateral or claimable balances', 'Teminata veya hak edişlere erişemez')
      : t('Access your wallet key or other vaults', 'Cüzdan anahtarına veya diğer kasalara erişemez'),
    ...extraNever,
  ]
  return (
    <div className="review">
      <div className="review-grid">
        <section aria-labelledby="perm-can">
          <h3 id="perm-can" className="review-h">
            <ShieldCheck size={15} aria-hidden /> {t('Agent can, within contract limits', 'İşlem yetkileri')}
          </h3>
          <dl className="kv">
            {can.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="muted">
            {t('Sales use 0.000001 tMON increments.', 'Satış adımı 0,000001 tMON.')}{' '}
            {mode === 'pool' &&
              t(
                'On the 0.50 price path, orders leaving just one increment are rejected because it would redeem for zero.',
                '0,50 kapanışında tek adımlık bakiye sıfıra yuvarlanır. Bunu bırakan emirler reddedilir.',
              )}
          </p>
        </section>
        <section aria-labelledby="perm-never">
          <h3 id="perm-never" className="review-h">
            <Ban size={15} aria-hidden /> {t('Agent can never', 'Yasak işlemler')}
          </h3>
          <ul className="never">
            {never.map((n) => (
              <li key={n}>
                <Ban size={13} aria-hidden /> {n}
              </li>
            ))}
          </ul>
          <dl className="kv" style={{ marginTop: 'var(--s3)' }}>
            {capital !== undefined && (
              <div>
                <dt>{t('Capital at risk', 'Riskteki tutar')}</dt>
                <dd>
                  <Amount frac={6} value={capital} />
                </dd>
              </div>
            )}
            <div>
              <dt>{t('Network', 'Ağ')}</dt>
              <dd>
                {chainId === 31337
                  ? t('Local Anvil · 31337', 'Yerel Anvil · 31337')
                  : 'Monad Testnet · 10143'}
              </dd>
            </div>
            {executor && (
              <div>
                <dt>{t('Executor (factory-assigned)', 'İşlem yetkilisi')}</dt>
                <dd>
                  <Addr value={executor} chainId={chainId} />
                </dd>
              </div>
            )}
            <div>
              <dt>{t('Leader fee', 'Lider ücreti')}</dt>
              <dd>
                {mode === 'personal'
                  ? t('None for personal use', 'Kişisel kullanımda yok')
                  : t('Set by round terms', 'Dönem koşullarına göre')}
              </dd>
            </div>
          </dl>
        </section>
      </div>
      {dangers.length > 0 && (
        <ul className="dangers" aria-label={t('Irreversible conditions', 'Geri alınamaz koşullar')}>
          {dangers.map((d, i) => (
            <li key={i}>
              <TriangleExclamationPoint size={14} aria-hidden /> <span>{d}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ================= E · Settlement statement ================= */
export function SettlementStatement({ v, amount }: { v: Vault; amount: bigint }) {
  const P = big(v.total)
  const V = big(v.value)
  const s = claimFor(v, amount)
  const g = grossBps(P, V)
  if (!s)
    return (
      <p className="muted">
        {t('No position in this round for the connected wallet.', 'Bu cüzdan döneme katılmamış.')}
      </p>
    )
  const line = (label: ReactNode, value: ReactNode, cls = '', note?: ReactNode) => (
    <tr className={cls}>
      <th scope="row">
        {label}
        {note && (
          <div className="subtle" style={{ fontWeight: 400, fontSize: 'var(--fs-xs)' }}>
            {note}
          </div>
        )}
      </th>
      <td className="r">{value}</td>
    </tr>
  )
  return (
    <table className="ledger statement" aria-label={t('Settlement statement', 'Hak ediş dökümü')}>
      <tbody>
        {line(
          t('Deposited principal', 'Yatırılan anapara'),
          <Amount value={amount} />,
          '',
          `${units(P)} tUSDC · ${t('Your share', 'Payın')} ${pct(Number((amount * 10000n) / P))}`,
        )}
        {line(
          t('Pool closing value', 'Havuz kapanış değeri'),
          <span className="num">
            {units(V)}{' '}
            <span className={g !== null && g < 0 ? 'loss' : g ? 'profit' : 'subtle'}>
              ({g === null ? '—' : pct(g, true)})
            </span>
          </span>,
          '',
          t('Realized, after swap costs, before fees', 'Takas masrafı sonrası, ücret öncesi'),
        )}
        {line(t('Your gross share', 'Brüt payın'), <Amount value={s.gross} />)}
        {line(
          t('+ Creator collateral compensation', '+ Teminattan telafi'),
          <span className={s.cover > 0n ? 'vio num' : 'num subtle'}>+{units(s.cover)}</span>,
          '',
          `${t('Total used', 'Toplam kullanılan')} ${units(big(v.lossPaid))} / ${units(big(v.collateral))} tUSDC`,
        )}
        {line(
          `− ${t('Profit fee', 'Kâr payı')} (${pct(v.feeBps)})`,
          <span className="num">
            {s.fee > 0n ? '−' : ''}
            {units(s.fee)}
          </span>,
        )}
        {line(t('Final claim', 'Net hak ediş'), <Amount value={s.claim} />, 'total')}
        {line(t('Net change', 'Net değişim'), <Delta value={s.net} />, 'net')}
      </tbody>
    </table>
  )
}

export function CheckItem({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="chk" data-ok={ok}>
      {ok ? <Check size={14} aria-hidden /> : <CircleX size={14} aria-hidden />}
      <span>{children}</span>
    </li>
  )
}
