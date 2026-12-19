import { CreatorHistory } from '../components/CreatorHistory.tsx'
import { useState } from 'react'
import { Activity as ActivityIcon, ArrowLeft, FileText, Info, LoaderCircle, ReceiptText } from 'lucide-react'
import { totalEntitlement } from '../../../../packages/shared/economy.ts'
import type { Vault } from '../../../../packages/shared/types.ts'
import { useApp, useNow, type StepDef } from '../lib/app.tsx'
import {
  exact,
  ago,
  countdown,
  dateTime,
  duration,
  MON,
  pct,
  readAmount,
  units,
  USDC,
} from '../lib/format.ts'
import { language, t } from '../lib/i18n.ts'
import { big, claimFor, estimate, grossBps, joinCheck, phase, PHASE, same, SOURCE } from '../lib/pool.ts'
import { Link } from '../lib/router.tsx'
import {
  Addr,
  Amount,
  Check2,
  Delta,
  Empty,
  LoadingBlock,
  Meter,
  Notice,
  Stat,
  Status,
  TxLink,
} from '../components/ui.tsx'
import { Simulator } from '../components/Simulator.tsx'
import { CollateralCard, PermissionReview, SettlementStatement, Timeline } from '../components/Trust.tsx'
import { timing } from './Discover.tsx'
import { AgentAccess, AmmNote, AmmTerms } from '../components/Connect.tsx'
import { kindLabel } from '../lib/agents.ts'

type Tab = 'overview' | 'live' | 'settlement'

export function PoolPage({ id, tab }: { id: string; tab: Tab }) {
  const { state, loading } = useApp()
  const now = useNow()
  if (loading && !state) return <LoadingBlock rows={8} />
  const v = state?.vaults.find((x) => same(x.address, id) && !x.personal)
  if (!v || !state)
    return (
      <div className="panel">
        <Empty
          title={
            !state
              ? t('Performance history unavailable.', 'Performans geçmişi alınamadı.')
              : t('Pool not found', 'Havuz bulunamadı')
          }
          actions={
            <Link to="/discover" className="btn">
              {t('Back to Discover', 'Keşfet’e dön')}
            </Link>
          }
        >
          {state && t('No pool exists at this address on this network.', 'Bu ağda bu adreste havuz yok.')}
        </Empty>
      </div>
    )
  const p = phase(v, now)
  const meta = PHASE[p]
  const tm = timing(v, now)
  const hasStatement = p === 'settled' || p === 'cancelled' || p === 'settling'
  const base = `/pools/${v.address}`
  return (
    <>
      <Link to="/discover" className="crumb">
        <ArrowLeft size={14} aria-hidden /> {t('Discover', 'Keşfet')}
      </Link>
      <div className="page-head" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ marginBottom: 6 }}>
            <Status tone={meta.tone} live={p === 'trading'}>
              {meta.label}
            </Status>
            <span className="subtle" style={{ fontSize: 'var(--fs-sm)', fontVariantNumeric: 'tabular-nums' }}>
              {tm.label} {tm.value}
            </span>
          </div>
          <h1 style={{ overflowWrap: 'anywhere' }}>{v.name}</h1>
          <div className="row muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 6, gap: '4px 14px' }}>
            <Link to={`/profiles/${v.owner}`} className="profile-link">
              {t('Leader', 'Lider')} · {v.owner.slice(0, 6)}…{v.owner.slice(-4)}
            </Link>
            <span>
              {v.external
                ? kindLabel(v.external)
                : v.modelBound ? (v.decisionModel ?? t('AI agent', 'AI agent')) : t('Controlled test', 'Kontrollü test')} · tMON/tUSDC
            </span>
          </div>
        </div>
      </div>
      <nav className="tabs" aria-label={t('Pool sections', 'Havuz bölümleri')}>
        <Link to={base} aria-current={tab === 'overview' ? 'page' : undefined}>
          <FileText size={14} aria-hidden /> {t('Overview', 'Genel bakış')}
        </Link>
        <Link to={`${base}/live`} aria-current={tab === 'live' ? 'page' : undefined}>
          <ActivityIcon size={14} aria-hidden /> {t('Activity', 'İşlemler')}
        </Link>
        {hasStatement && (
          <Link to={`${base}/settlement`} aria-current={tab === 'settlement' ? 'page' : undefined}>
            <ReceiptText size={14} aria-hidden /> {t('Settlement', 'Hak ediş')}
          </Link>
        )}
      </nav>
      {tab === 'live' ? <Live v={v} /> : tab === 'settlement' ? <Settlement v={v} /> : <Overview v={v} />}
    </>
  )
}

/* ---------------- Overview ---------------- */
function Overview({ v }: { v: Vault }) {
  const { state } = useApp()
  const now = useNow()
  const tradeMin = (v.endsAt - v.startsAt) / 60
  const chainId = state?.chainId
  return (
    <div className="split pool-overview">
      <div className="stack-lg">
        <div className="stats">
          <Stat
            label={t('Pool filled', 'Havuz doluluğu')}
            hint={
              <>
                {t('min', 'en az')} {exact(v.minTotal)} · {t('cap', 'tavan')} {exact(v.maxTotal)}
              </>
            }
          >
            <span className="num">{exact(v.total)}</span>
            <small>tUSDC</small>
            <div style={{ marginTop: 8 }}>
              <Meter
                value={big(v.total)}
                max={big(v.maxTotal)}
                mark={big(v.minTotal)}
                label={t(
                  'Pool capacity used; marker shows minimum to activate',
                  'Kullanılan kapasite; işaret başlamak için gereken en az tutar',
                )}
              />
            </div>
          </Stat>
          <Stat label={t('Per wallet', 'Cüzdan başına')}>
            <span className="num">
              {exact(v.minWallet)}–{exact(v.maxWallet)}
            </span>
            <small>tUSDC</small>
          </Stat>
          <Stat
            label={t('Trading period', 'İşlem süresi')}
            hint={`${dateTime(v.startsAt)} → ${dateTime(v.endsAt)}`}
          >
            {duration(tradeMin)}
          </Stat>
          <Stat
            label={t('Performance fee', 'Performans ücreti')}
            hint={t(`Only on profit · cap ${pct(v.feeCapBps)}`, `Yalnız kârdan · tavan ${pct(v.feeCapBps)}`)}
          >
            <span className="num">{pct(v.feeBps)}</span>
          </Stat>
        </div>

        <CreatorHistory owner={v.owner} />
        <section className="panel" aria-labelledby="collat-h">
          <div className="panel-head">
            <h2 id="collat-h">{t('Loss sharing', 'Zarar paylaşımı')}</h2>
            <span className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {v.state === 'CANCELLED' || v.state === 'SETTLED'
                ? t('At publication', 'Yayın anında')
                : t('Locked in the pool contract', 'Havuz sözleşmesinde kilitli')}
            </span>
          </div>
          <div className="panel-body">
            <CollateralCard v={v} />
          </div>
        </section>

        <details className="panel fixed-terms">
          <summary>{t('Fixed terms and permissions', 'Sabit koşullar ve yetkiler')}</summary>
          <div className="panel-body">
            <PermissionReview
              rules={v}
              mode="pool"
              chainId={chainId}
              executor={state?.executor}
              durationLabel={t(
                `${duration(tradeMin)} · ends ${dateTime(v.endsAt)}`,
                `${duration(tradeMin)} · bitiş ${dateTime(v.endsAt)}`,
              )}
              dangers={[
                <>
                  <strong>{t('No early exit.', 'Erken çıkış yok.')}</strong>{' '}
                  {t(
                    `From ${dateTime(v.startsAt)} your principal is locked until the pool closes.`,
                    `${dateTime(v.startsAt)} itibarıyla anaparan havuz kapanana kadar kilitli.`,
                  )}
                </>,
                <>
                  <strong>{t('Collateral is limited.', 'Teminat sınırlı.')}</strong>{' '}
                  {t(
                    `It covers ${pct(v.lossBps)} of pool loss, at most ${units(v.collateral, 6, 6)} tUSDC. You can still lose most of your deposit.`,
                    `Havuz zararının ${pct(v.lossBps)} kadarını, en çok ${units(v.collateral, 6, 6)} tUSDC karşılar. Yatırdığın tutarın çoğunu kaybedebilirsin.`,
                  )}
                </>,
                <>
                  <strong>{t('Minimum not met?', 'En az tutara ulaşılmazsa?')}</strong>{' '}
                  {t(
                    `Below ${exact(v.minTotal)} tUSDC at start, everyone can claim a full refund.`,
                    `Başlangıçta ${exact(v.minTotal)} tUSDC altındaysa herkes tam iade alabilir.`,
                  )}
                </>,
              ]}
            />
            <dl className="kv" style={{ marginTop: 'var(--s4)' }}>
              <div>
                <dt>{t('Joining closes', 'Katılım kapanır')}</dt>
                <dd className="num">{dateTime(v.startsAt)}</dd>
              </div>
              <div>
                <dt>{t('Trading ends', 'İşlem biter')}</dt>
                <dd className="num">{dateTime(v.endsAt)}</dd>
              </div>
              {!state?.amm && (
                <div>
                  <dt>{t('Scenario price', 'Senaryo fiyatı')}</dt>
                  <dd className="num">
                    {t('1.00', '1,00')} → {v.up ? t('1.50', '1,50') : t('0.50', '0,50')}{' '}
                    {t('tUSDC per tMON', 'tUSDC / tMON')}
                  </dd>
                </div>
              )}
              <div>
                <dt>{t('Ticket · protocol share', 'Bilet · protokol payı')}</dt>
                <dd>{t('None', 'Yok')}</dd>
              </div>
            </dl>
            {state?.amm && (
              <div style={{ marginTop: 'var(--s4)' }}>
                <AmmTerms />
              </div>
            )}
            <details style={{ marginTop: 'var(--s3)' }}>
              <summary className="subtle" style={{ fontSize: 'var(--fs-xs)', cursor: 'pointer' }}>
                {t('Contracts', 'Sözleşmeler')}
              </summary>
              <dl className="kv" style={{ marginTop: 'var(--s2)' }}>
                <div>
                  <dt>{t('Leader', 'Lider')}</dt>
                  <dd>
                    <Addr value={v.owner} chainId={chainId} />
                  </dd>
                </div>
                <div>
                  <dt>{t('Pool contract', 'Havuz sözleşmesi')}</dt>
                  <dd>
                    <Addr value={v.address} chainId={chainId} />
                  </dd>
                </div>
                <div>
                  <dt>{t('Version', 'Sürüm')}</dt>
                  <dd>
                    <Addr value={v.version} chainId={undefined} />
                  </dd>
                </div>
                <div>
                  <dt>{state?.amm ? t('Market', 'Piyasa') : t('Scenario adapter', 'Senaryo adaptörü')}</dt>
                  <dd>
                    <Addr value={v.market} chainId={chainId} />
                  </dd>
                </div>
                {state?.amm && (
                  <div>
                    <dt>{t('Shared AMM', 'Ortak AMM')}</dt>
                    <dd>
                      <Addr value={state.amm} chainId={chainId} />
                    </dd>
                  </div>
                )}
                {state && (
                  <>
                    <div>
                      <dt>{t('tUSDC · 6 decimals', 'tUSDC · 6 ondalık')}</dt>
                      <dd>
                        <Addr value={state.usdc} chainId={chainId} />
                      </dd>
                    </div>
                    <div>
                      <dt>{t('tMON · 18 decimals', 'tMON · 18 ondalık')}</dt>
                      <dd>
                        <Addr value={state.mon} chainId={chainId} />
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </details>
            {state?.amm ? (
              <div style={{ marginTop: 'var(--s3)' }}>
                <AmmNote />
              </div>
            ) : (
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)', marginTop: 'var(--s3)' }}>
                {t(
                  'Token transfers are real test transfers; the price path is fixed at publish. Not live AI performance.',
                  'Test tokenları zincirde aktarılır. Fiyat senaryosu havuz açılırken sabitlenir. Gerçek piyasa performansını göstermez.',
                )}
              </p>
            )}
          </div>
        </details>
      </div>
      <aside className="sticky-col stack">
        <ActionPanel v={v} now={now} />
        {state?.amm && <AgentAccess v={v} />}
      </aside>
    </div>
  )
}

/* ---------------- Right column: join / position / lifecycle actions ---------------- */
function ActionPanel({ v, now }: { v: Vault; now: number }) {
  const { state, account, connect, writeBlock, runTx, refresh } = useApp()
  const [amountText, setAmountText] = useState('100')
  const [agree, setAgree] = useState(false)
  const p = phase(v, now)
  const deposited = big(v.deposited)
  const leader = same(v.owner, account)
  const balance = big(state?.balance)
  const { value: amount } = readAmount(amountText, USDC)
  const check = joinCheck(v, { amount, account, balance, now })

  const join = async () => {
    if (!amount || !agree || writeBlock) return
    const fresh = await refresh()
    const fv = fresh?.vaults.find((x) => same(x.address, v.address))
    if (!fv || !fresh?.creators?.[fv.owner.toLowerCase()]) return
    const recheck = joinCheck(fv, { amount, account, balance: big(fresh?.balance), now: fresh?.now ?? now })
    if (!recheck.ok) return
    const shown = units(amount, 6, 6)
    const steps: StepDef[] = []
    if (big(fv.allowance) < amount)
      steps.push({
        label: t(`Approve ${shown} tUSDC for this pool`, `Bu havuz için ${shown} tUSDC onayla`),
        detail: t('Exact amount, spender is the pool contract', 'Tam tutar; harcayan havuz sözleşmesi'),
        kind: 'approve',
        command: { kind: 'approve', spender: fv.address, amount: amount.toString() },
      })
    steps.push({
      label: t(`Join with ${shown} tUSDC`, `${shown} tUSDC ile katıl`),
      detail: t('Moves tUSDC from your wallet into the pool', 'tUSDC cüzdanından havuza geçer'),
      kind: 'action',
      command: { kind: 'join', vault: fv.address, amount: amount.toString() },
    })
    const ok = await runTx(t('Join pool', 'Havuza katıl'), steps)
    if (ok) setAgree(false)
  }
  const act = (
    title: string,
    label: string,
    kind: 'activate' | 'close' | 'claim' | 'claimLeader' | 'cancelJoin',
    detail?: string,
  ) => runTx(title, [{ label, detail, kind: 'action', command: { kind, vault: v.address } }])
  const toAddress = t('Pays only to your registered address', 'Yalnız kayıtlı adresine öder')

  const lifecycle = (
    <>
      {p === 'starting' && (
        <div className="panel panel-pad stack">
          <h2 style={{ fontSize: 'var(--fs-md)' }}>{t('Joining has closed', 'Katılım kapandı')}</h2>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
            {now >= v.endsAt
              ? t(
                  'Expired before activation. This call enables full refunds.',
                  'Başlamadan süresi doldu. Bu çağrı tam iadeyi açar.',
                )
              : big(v.total) >= big(v.minTotal)
                ? t(
                    'Minimum reached. Anyone can activate to start trading.',
                    'En az tutara ulaşıldı. İşlemi herkes başlatabilir.',
                  )
                : t(
                    'Minimum not reached. Activating cancels the pool and enables refunds.',
                    'En az tutara ulaşılmadı. Başlatmak havuzu iptal eder, iade açılır.',
                  )}
          </p>
          <button
            className="btn btn-block"
            disabled={!!writeBlock}
            onClick={() =>
              act(
                t('Activate pool', 'Havuzu başlat'),
                t('Activate pool', 'Havuzu başlat'),
                'activate',
                t(
                  'Public call; the start time does not move',
                  'Herkese açık çağrı; başlangıç saati değişmez',
                ),
              )
            }
          >
            {t('Activate round', 'Havuzu başlat')}
          </button>
        </div>
      )}
      {(p === 'closable' || p === 'settling') && (
        <div className="panel panel-pad stack">
          <h2 style={{ fontSize: 'var(--fs-md)' }}>
            {p === 'settling'
              ? t('Settlement pending', 'Hesaplaşma bekliyor')
              : t('Trading time ended', 'İşlem süresi bitti')}
          </h2>
          <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
            {t(
              'Anyone can close: positions convert to tUSDC and the final value is fixed.',
              'Herkes kapatabilir: pozisyonlar tUSDC’ye döner ve son değer sabitlenir.',
            )}
            {p === 'settling' &&
              t(
                ' A previous close did not finish; retrying is safe.',
                ' Önceki kapanış tamamlanmadı; tekrar denemek güvenli.',
              )}
          </p>
          <button
            className="btn btn-primary btn-block"
            disabled={!!writeBlock}
            onClick={() =>
              act(
                t('Close pool', 'Havuzu kapat'),
                p === 'settling'
                  ? t('Retry close', 'Kapatmayı tekrar dene')
                  : t('Close pool', 'Havuzu kapat'),
                'close',
              )
            }
          >
            {p === 'settling' ? t('Retry close', 'Kapatmayı tekrar dene') : t('Close round', 'Havuzu kapat')}
          </button>
        </div>
      )}
    </>
  )

  return (
    <>
      {deposited > 0n && (
        <PositionCard
          v={v}
          now={now}
          onCancel={() =>
            act(
              t('Cancel participation', 'Katılımı iptal et'),
              t(
                `Withdraw ${units(deposited, 6, 6)} tUSDC before start`,
                `Başlamadan ${units(deposited, 6, 6)} tUSDC geri çek`,
              ),
              'cancelJoin',
              t('Full principal returns to your wallet', 'Anaparanın tamamı cüzdanına döner'),
            )
          }
          onClaim={() =>
            act(
              p === 'cancelled' ? t('Claim refund', 'İadeyi al') : t('Claim settlement', 'Hak edişi al'),
              p === 'cancelled'
                ? t('Claim full refund', 'Tam iadeyi al')
                : t('Claim final amount', 'Son tutarı al'),
              'claim',
              toAddress,
            )
          }
        />
      )}
      {leader && (
        <LeaderCard
          v={v}
          onClaim={() =>
            act(
              t('Claim leader balance', 'Lider bakiyesini al'),
              t('Claim fees and returned collateral', 'Ücretleri ve dönen teminatı al'),
              'claimLeader',
            )
          }
        />
      )}
      {lifecycle}
      {p === 'joining' && !leader && (
        <section className="panel" aria-labelledby="join-h">
          <div className="panel-head">
            <h2 id="join-h">
              {deposited > 0n ? t('Add to your position', 'Pozisyonunu artır') : t('Join', 'Katıl')}
            </h2>
            <span className="subtle num" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(`closes in ${countdown(v.startsAt - now)}`, `${countdown(v.startsAt - now)} içinde kapanır`)}
            </span>
          </div>
          <div className="panel-body stack">
            <Simulator
              terms={v}
              amountText={amountText}
              onAmountText={(text) => {
                setAgree(false)
                setAmountText(text)
              }}
              minWallet={v.minWallet}
              maxWallet={v.maxWallet}
            />
            <hr className="divider" style={{ margin: 0 }} />
            <dl className="kv join-terms">
              <div>
                <dt>{t('Fixed pair', 'Sabit parite')}</dt>
                <dd>tMON / tUSDC</dd>
              </div>
              {state?.amm ? (
                <div>
                  <dt>{t('Market', 'Piyasa')}</dt>
                  <dd>{state.liquidity ? 'Uniswap V2 Core' : 'RISKIN AMM'} · {t('0.30% fee','%0,30 ücret')}</dd>
                  {state.liquidity && <dd>{t('Reserves','Rezervler')} · {units(state.liquidity.cash)} tUSDC / {units(state.liquidity.base,18)} tMON</dd>}
                </div>
              ) : (
                <div>
                  <dt>{t('Controlled price', 'Senaryo fiyatı')}</dt>
                  <dd>{v.up ? t('1.00 → 1.50', '1,00 → 1,50') : t('1.00 → 0.50', '1,00 → 0,50')}</dd>
                </div>
              )}
              <div>
                <dt>{t('Limited cover', 'Sınırlı teminat')}</dt>
                <dd>
                  {pct(v.lossBps)} · {t('max', 'en çok')} {exact(v.collateral)} tUSDC
                </dd>
              </div>
              <div>
                <dt>{t('Fee on profit only', 'Yalnızca kârdan ücret')}</dt>
                <dd>{pct(v.feeBps)}</dd>
              </div>
              <div>
                <dt>{t('Cancel before', 'İptal sınırı')}</dt>
                <dd>{dateTime(v.startsAt)}</dd>
              </div>
            </dl>
            <p className="subtle join-terms">
              {t(
                `Full refund if funding is below ${exact(v.minTotal)} tUSDC at the start.`,
                `Başlangıçta ${exact(v.minTotal)} tUSDC toplanmazsa tam iade alabilirsin.`,
              )}
            </p>
            <Check2 checked={agree} onChange={setAgree}>
              {amount
                ? t(
                    `I confirm ${units(amount, 6, 6)} tUSDC, locked after the start until settlement from ${dateTime(v.endsAt)}.`,
                    `${units(amount, 6, 6)} tUSDC yatırmayı onaylıyorum. Başladıktan sonra erken çıkış yok. Çekim için ${dateTime(v.endsAt)} ve sonrasındaki kapanışı beklemeliyim.`,
                  )
                : t(
                    `I confirm this amount, locked after the start until settlement from ${dateTime(v.endsAt)}.`,
                    `Başladıktan sonra erken çıkış yok. Çekim için ${dateTime(v.endsAt)} ve sonrasındaki kapanışı beklemeliyim.`,
                  )}
            </Check2>
            {account && amount && check.ok && big(v.allowance) < amount && (
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {t(
                  'Two signatures: exact approval (no funds move), then join (funds move).',
                  'İki imza: tam onay (fon hareket etmez), ardından katılım (fon hareket eder).',
                )}
              </p>
            )}
            {!check.ok && amount !== null && account && (
              <p className="err" style={{ color: 'var(--loss)', fontSize: 'var(--fs-sm)' }}>
                {check.reason}
              </p>
            )}
            {!account ? (
              <button className="btn btn-primary btn-lg btn-block" onClick={() => void connect()}>
                {t('Connect wallet to join', 'Katılmak için cüzdanı bağla')}
              </button>
            ) : (
              <button
                className="btn btn-primary btn-lg btn-block"
                disabled={!!writeBlock || !check.ok || !agree || !state?.creators?.[v.owner.toLowerCase()]}
                onClick={() => void join()}
              >
                {amount && big(v.allowance) < amount
                  ? t('Approve & join', 'Onayla ve katıl')
                  : t('Join round', 'Havuza katıl')}
              </button>
            )}
            {writeBlock && account && (
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {writeBlock}
              </p>
            )}
            {account && (
              <p className="subtle num" style={{ fontSize: 'var(--fs-xs)' }}>
                {t(
                  `Wallet ${units(balance)} tUSDC · approved ${units(v.allowance)} tUSDC`,
                  `Cüzdan ${units(balance)} tUSDC · onaylı ${units(v.allowance)} tUSDC`,
                )}
              </p>
            )}
          </div>
        </section>
      )}
      {p !== 'joining' && deposited === 0n && !leader && (
        <div className="panel panel-pad">
          <Notice tone="info">
            {t(
              'Joining is closed. Terms, live decisions and settlement stay visible.',
              'Katılım kapalı. Koşullar, canlı kararlar ve hesaplaşma görünür kalır.',
            )}
          </Notice>
        </div>
      )}
    </>
  )
}

function PositionCard({
  v,
  now,
  onCancel,
  onClaim,
}: {
  v: Vault
  now: number
  onCancel: () => void
  onClaim: () => void
}) {
  const { writeBlock } = useApp()
  const p = phase(v, now)
  const deposited = big(v.deposited)
  const settled = claimFor(v, deposited)
  const est =
    big(v.total) > 0n ? (claimFor({ ...v, value: String(estimate(v)) }, deposited)?.gross ?? 0n) : 0n
  return (
    <section className="panel" aria-labelledby="pos-h">
      <div className="panel-head">
        <h2 id="pos-h">{t('Your position', 'Pozisyonun')}</h2>
        {v.claimed && <Status tone="profit">{t('Claimed', 'Alındı')}</Status>}
      </div>
      <div className="panel-body stack">
        <dl className="kv">
          <div>
            <dt>{t('Principal locked', 'Kilitli anapara')}</dt>
            <dd>
              <Amount value={deposited} />
            </dd>
          </div>
          {p === 'trading' && (
            <div>
              <dt>
                {t('Estimate', 'Tahmin')} <span className="subtle">{t('(not final)', '(kesin değil)')}</span>
              </dt>
              <dd>
                <Amount value={est} />
              </dd>
            </div>
          )}
          {p === 'settled' && settled && (
            <div>
              <dt>{t('Final claim', 'Son hak ediş')}</dt>
              <dd>
                <Amount value={settled.claim} />
              </dd>
            </div>
          )}
          {p === 'settled' && settled && (
            <div>
              <dt>{t('Net', 'Net')}</dt>
              <dd>
                <Delta value={settled.net} />
              </dd>
            </div>
          )}
          {p === 'cancelled' && (
            <div>
              <dt>{t('Refund', 'İade')}</dt>
              <dd>
                <Amount value={deposited} />
              </dd>
            </div>
          )}
        </dl>
        {p === 'joining' && (
          <button className="btn btn-danger btn-block" disabled={!!writeBlock} onClick={onCancel}>
            {t('Cancel before start', 'Başlamadan iptal et')}
          </button>
        )}
        {(p === 'settled' || p === 'cancelled') && !v.claimed && (
          <button className="btn btn-primary btn-block btn-lg" disabled={!!writeBlock} onClick={onClaim}>
            {p === 'cancelled'
              ? t('Claim refund', 'İadeyi al')
              : t(
                  `Claim ${settled ? units(settled.claim, 6, 6) : ''} tUSDC`,
                  `${settled ? units(settled.claim, 6, 6) : ''} tUSDC al`,
                )}
          </button>
        )}
        {p === 'settled' && (
          <Link to={`/pools/${v.address}/settlement`} className="btn btn-ghost btn-block">
            {t('View settlement', 'Hesaplaşmayı gör')}
          </Link>
        )}
      </div>
    </section>
  )
}

function LeaderCard({ v, onClaim }: { v: Vault; onClaim: () => void }) {
  const { writeBlock } = useApp()
  const due = big(v.leaderFees) + big(v.bondDue)
  const closed = v.state === 'SETTLED' || v.state === 'CANCELLED'
  return (
    <section className="panel" aria-labelledby="lead-h">
      <div className="panel-head">
        <h2 id="lead-h">{t('You lead this pool', 'Bu havuzun lideri sensin')}</h2>
      </div>
      <div className="panel-body stack">
        <dl className="kv">
          <div>
            <dt>{t('Collateral locked', 'Kilitli teminat')}</dt>
            <dd>
              <Amount value={v.collateral} className="vio" />
            </dd>
          </div>
          {closed && (
            <div>
              <dt>{t('Used for compensation', 'Tazminatta kullanılan')}</dt>
              <dd>
                <Amount value={v.lossPaid} />
              </dd>
            </div>
          )}
          {closed && (
            <div>
              <dt>{t('Unclaimed collateral', 'Alınmamış teminat')}</dt>
              <dd>
                <Amount value={v.bondDue} />
              </dd>
            </div>
          )}
          {closed && (
            <div>
              <dt>{t('Fees available', 'Alınabilir ücret')}</dt>
              <dd>
                <Amount value={v.leaderFees} />
              </dd>
            </div>
          )}
        </dl>
        {closed && (
          <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
            {t(
              'Returned collateral is not income. Fees accrue as participants claim.',
              'Dönen teminat gelir değildir. Ücretler katılımcılar hak edişini aldıkça birikir.',
            )}
          </p>
        )}
        {closed && (
          <button
            className="btn btn-primary btn-block"
            disabled={!!writeBlock || due === 0n}
            onClick={onClaim}
          >
            {due === 0n
              ? t('Nothing to claim yet', 'Henüz alınacak tutar yok')
              : t(`Claim ${units(due, 6, 6)} tUSDC`, `${units(due, 6, 6)} tUSDC al`)}
          </button>
        )}
        {!closed && (
          <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
            {t(
              'Pool funds cannot be withdrawn. Collateral and fees are claimable after settlement.',
              'Havuz fonları çekilemez. Teminat ve ücretler hesaplaşmadan sonra alınabilir.',
            )}
          </p>
        )}
      </div>
    </section>
  )
}

/* ---------------- Live trading ---------------- */
function Live({ v }: { v: Vault }) {
  const { state, loadedAt } = useApp()
  const now = useNow()
  const p = phase(v, now)
  const est = ['settled', 'cancelled'].includes(p)
    ? big(v.value)
    : ['joining', 'starting'].includes(p)
      ? big(v.total)
      : estimate(v)
  const g = ['cancelled', 'joining', 'starting'].includes(p) ? null : grossBps(big(v.total), est)
  const age = loadedAt ? (Date.now() - loadedAt) / 1000 : 0
  const ai = v.activity.filter((a) => a.source === 'AI')
  const scenario = state?.amm
    ? v.activity.some((a) => a.source === 'Scenario')
    : !v.modelBound || v.activity.some((a) => a.source === 'Scenario')
  return (
    <div className="split pool-overview">
      <div className="stack-lg">
        <div className="stats">
          <Stat
            label={state?.amm ? t('Price · AMM spot', 'Fiyat · AMM spot') : t('Price · scenario', 'Fiyat · senaryo')}
            hint={t('tUSDC per tMON', 'tUSDC / tMON')}
          >
            <span className="num">{units(v.price, 6, 4)}</span>
          </Stat>
          <Stat label={t('tUSDC held', 'Tutulan tUSDC')}>
            <span className="num">{units(v.cash)}</span>
          </Stat>
          <Stat label={t('tMON held', 'Tutulan tMON')}>
            <span className="num">{units(v.base, MON, 4)}</span>
          </Stat>
          <Stat
            label={p === 'settled' ? t('Final value', 'Son değer') : t('Value estimate', 'Değer tahmini')}
            hint={
              g === null ? (
                t('No principal', 'Anapara yok')
              ) : (
                <span className={g < 0 ? 'loss' : g > 0 ? 'profit' : ''}>
                  {t(`${pct(g, true)} gross`, `${pct(g, true)} brüt`)}
                </span>
              )
            }
          >
            <span className="num">{units(p === 'settled' ? big(v.value) : est)}</span>
          </Stat>
        </div>
        <section className="panel" aria-labelledby="tl-h">
          <div className="panel-head">
            <h2 id="tl-h">{t('Decisions and executions', 'Kararlar ve işlemler')}</h2>
            <span className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {t('Newest first', 'En yeni üstte')}
            </span>
          </div>
          <div className="panel-body">
            <Timeline
              items={v.activity}
              chainId={state?.chainId}
              emptyText={
                p === 'joining'
                  ? t('Decisions appear once trading starts.', 'Kararlar işlem başlayınca görünür.')
                  : t(
                      'No decisions yet. Empty history is not a 0% result.',
                      'Henüz karar yok. Boş geçmiş %0 sonuç değildir.',
                    )
              }
            />
          </div>
        </section>
      </div>
      <aside className="sticky-col stack">
        <div className="panel panel-pad stack">
          <h2 style={{ fontSize: 'var(--fs-md)' }}>{t('Source and freshness', 'Kaynak ve güncellik')}</h2>
          <dl className="kv">
            <div>
              <dt>{t('Market', 'Piyasa')}</dt>
              <dd>
                {state?.amm
                  ? t('RISKIN shared AMM · tMON/tUSDC', 'RISKIN ortak AMM · tMON/tUSDC')
                  : t('Controlled scenario · tMON/tUSDC', 'Kontrollü senaryo · tMON/tUSDC')}
              </dd>
            </div>
            <div>
              <dt>{t('Chain state read', 'Zincir okuması')}</dt>
              <dd className="num">{ago(age)}</dd>
            </div>
            <div>
              <dt>{t('Block', 'Blok')}</dt>
              <dd className="num">
                {state?.block.toLocaleString(language() === 'tr' ? 'tr-TR' : 'en-US') ?? '—'}
              </dd>
            </div>
            <div>
              <dt>{t('Worker', 'Worker')}</dt>
              <dd>
                {state?.workerOnline ? (
                  <span className="profit">● {t('Online', 'Çevrimiçi')}</span>
                ) : (
                  <span className="loss">○ {t('Offline', 'Çevrimdışı')}</span>
                )}
              </dd>
            </div>
            <div>
              <dt>{t('AI decisions', 'AI kararları')}</dt>
              <dd className="num">{ai.length}</dd>
            </div>
            {state?.amm && (
              <div>
                <dt>{t('External decisions', 'Harici kararlar')}</dt>
                <dd className="num">{v.activity.filter((a) => a.source === 'External').length}</dd>
              </div>
            )}
          </dl>
          {state?.amm && <AmmNote />}
          {scenario && (
            <Notice tone="warn">
              {t(
                `“${SOURCE.Scenario}” entries follow a preset path, not AI performance.`,
                `“${SOURCE.Scenario}” kayıtları önceden belirli bir yolu izler; AI performansı değildir.`,
              )}
            </Notice>
          )}
          {!state?.workerOnline && (
            <Notice tone="loss">
              {t(
                'Automation is offline. No new decisions; anyone can still close after the end time.',
                'Otomasyon kapalı. Yeni karar gelmez; bitişten sonra herkes yine kapatabilir.',
              )}
            </Notice>
          )}
          <p className="subtle" style={{ fontSize: 'var(--fs-xs)', display: 'flex', gap: 6 }}>
            <Info size={13} aria-hidden style={{ flex: 'none', marginTop: 2 }} />
            {t(
              'A decision is not a trade. Only “Confirmed on-chain” entries moved tokens.',
              'Karar, işlem değildir. Yalnız “Zincirde onaylandı” kayıtları token taşıdı.',
            )}
          </p>
        </div>
      </aside>
    </div>
  )
}

/* ---------------- Settlement ---------------- */
function Settlement({ v }: { v: Vault }) {
  const { account, writeBlock, runTx, state, connect } = useApp()
  const now = useNow()
  const p = phase(v, now)
  const deposited = big(v.deposited)
  const P = big(v.total)
  const V = big(v.value)
  const claim = claimFor(v, deposited)
  const payouts = v.activity.filter((a) => a.source === 'Chain' && a.action === 'Claimed' && a.hash)
  const closeHash = [...v.activity].reverse().find((a) => a.action === 'RoundSettled' && a.hash)
  if (p === 'settling')
    return (
      <div className="panel panel-pad">
        <Notice tone="warn" title={t('Settlement pending.', 'Hesaplaşma bekliyor.')}>
          {t(
            'The final value is not fixed yet. Retry close from Overview; claims open after it succeeds.',
            'Son değer henüz sabit değil. Genel bakıştan kapatmayı tekrar dene. Başarılı olunca hak ediş açılır.',
          )}
        </Notice>
      </div>
    )
  return (
    <div className="split">
      <div className="stack-lg">
        {p === 'cancelled' ? (
          <section className="panel panel-pad stack">
            <h2 style={{ fontSize: 'var(--fs-lg)' }}>
              {t('Pool cancelled · full refunds', 'Havuz iptal · tam iade')}
            </h2>
            <p className="muted">
              {t(
                'Minimum not met or never activated. No trading, no fees; the leader reclaims all collateral.',
                'En az tutara ulaşılmadı veya başlatılmadı. İşlem ve ücret yok; lider teminatın tamamını geri alır.',
              )}
            </p>
            {deposited > 0n && (
              <dl className="kv">
                <div>
                  <dt>{t('Your refund', 'İaden')}</dt>
                  <dd>
                    <Amount value={deposited} />
                  </dd>
                </div>
              </dl>
            )}
          </section>
        ) : (
          <section className="panel" aria-labelledby="st-h">
            <div className="panel-head">
              <h2 id="st-h">{t('Your statement', 'Hesap özetin')}</h2>
              {v.claimed ? (
                <Status tone="profit">{t('Claimed', 'Alındı')}</Status>
              ) : deposited > 0n ? (
                <Status tone="brand">{t('Claimable', 'Alınabilir')}</Status>
              ) : null}
            </div>
            <div className="panel-body">
              {!account ? (
                <Notice tone="info">
                  {t(
                    'Connect the wallet that joined to see your statement.',
                    'Özetini görmek için katılan cüzdanı bağla.',
                  )}
                </Notice>
              ) : deposited > 0n ? (
                <SettlementStatement v={v} amount={deposited} />
              ) : (
                <p className="muted">
                  {t('This wallet has no position here.', 'Bu cüzdanın burada pozisyonu yok.')}
                </p>
              )}
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)', marginTop: 'var(--s3)' }}>
                {t(
                  'From on-chain values. Gas excluded. No ticket or protocol fee.',
                  'Zincir verisinden hesaplanır. Gas hariç. Bilet ve protokol ücreti yok.',
                )}
              </p>
            </div>
          </section>
        )}
        <section className="panel" aria-labelledby="pool-st-h">
          <div className="panel-head">
            <h2 id="pool-st-h">{t('Pool totals', 'Havuz toplamları')}</h2>
          </div>
          <div className="panel-body">
            <dl className="kv">
              <div>
                <dt>{t('Starting principal', 'Başlangıç anaparası')}</dt>
                <dd>
                  <Amount value={P} />
                </dd>
              </div>
              <div>
                <dt>{t('Closing value', 'Kapanış değeri')}</dt>
                <dd>
                  <Amount value={V} />
                </dd>
              </div>
              {v.dust !== null && (
                <div>
                  <dt>{t('Net participant total', 'Katılımcı net toplamı')}</dt>
                  <dd>
                    <Amount
                      value={totalEntitlement(V, big(v.lossPaid), big(v.totalFees), big(v.dust))}
                      frac={6}
                    />
                  </dd>
                </div>
              )}
              <div>
                <dt>{t('Rounding remainder', 'Yuvarlama artığı')}</dt>
                <dd>
                  {v.dust === null ? (
                    <span className="subtle">{t('Not computed yet', 'Henüz hesaplanmadı')}</span>
                  ) : (
                    <Amount value={v.dust} decimals={6} frac={6} />
                  )}
                </dd>
              </div>
            </dl>
            {closeHash?.hash && (
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)', marginTop: 'var(--s3)' }}>
                {t('Close receipt', 'Kapanış makbuzu')}{' '}
                <TxLink hash={closeHash.hash} chainId={state?.chainId} />
              </p>
            )}
          </div>
        </section>
        <section className="panel" aria-labelledby="leader-result">
          <div className="panel-head">
            <h2 id="leader-result">{t('Creator result', 'Lider sonucu')}</h2>
            <span className="subtle">{t('Gas excluded', 'Gas hariç')}</span>
          </div>
          <div className="panel-body">
            <dl className="kv">
              <div>
                <dt>{t('Initial collateral', 'İlk teminat')}</dt>
                <dd>
                  <Amount value={v.collateral} frac={6} />
                </dd>
              </div>
              <div>
                <dt>{t('Used for losses', 'Zarara ayrılan')}</dt>
                <dd>
                  <Amount value={v.lossPaid} frac={6} />
                </dd>
              </div>
              <div>
                <dt>{t('Collateral entitlement', 'Teminat iade hakkı')}</dt>
                <dd>
                  <Amount value={v.bondReturn} frac={6} />
                </dd>
              </div>
              <div>
                <dt>{t('Fees earned', 'Kazanılan ücret')}</dt>
                <dd>
                  {v.dust === null && p !== 'cancelled' ? '—' : <Amount value={v.totalFees} frac={6} />}
                </dd>
              </div>
              <div>
                <dt>{t('Net · fees less collateral used', 'Net · ücret eksi kullanılan teminat')}</dt>
                <dd>
                  {v.dust === null && p !== 'cancelled' ? (
                    '—'
                  ) : (
                    <Delta value={big(v.totalFees) - big(v.lossPaid)} />
                  )}
                </dd>
              </div>
            </dl>
            <p className="history-note">
              {t(
                'These are final rights. Returned collateral is excluded from earnings.',
                'Kesinleşen haklar gösterilir. Teminat iadesi kazanca dahil değildir.',
              )}
            </p>
          </div>
        </section>
        {payouts.length > 0 && (
          <section className="panel" aria-label={t('Historical payouts', 'Geçmiş ödemeler')}>
            <div className="panel-head">
              <h2>{t('Historical payouts', 'Geçmiş ödemeler')}</h2>
              <span className="subtle">{t(`${payouts.length} confirmed`, `${payouts.length} onaylı`)}</span>
            </div>
            <div className="panel-body">
              <Timeline items={payouts} chainId={state?.chainId} />
            </div>
          </section>
        )}
      </div>
      <aside className="sticky-col">
        <div className="panel panel-pad stack">
          <div className="eyebrow">
            {p === 'cancelled' ? t('Refund', 'İade') : t('Final claim', 'Son hak ediş')}
          </div>
          <div className="sim-claim num">
            {account && deposited > 0n ? (
              <Amount value={p === 'cancelled' ? deposited : (claim?.claim ?? 0n)} frac={6} />
            ) : (
              '—'
            )}
          </div>
          {claim && p !== 'cancelled' && (
            <div>
              <Delta value={claim.net} /> <span className="subtle">{t('net', 'net')}</span>
            </div>
          )}
          {!account ? (
            <button className="btn btn-primary btn-lg btn-block" onClick={() => void connect()}>
              {t('Connect to check your claim', 'Hak edişini görmek için bağlan')}
            </button>
          ) : v.claimed ? (
            <Notice tone="info">
              {t('Already claimed. It cannot be paid twice.', 'Zaten alındı. İkinci ödeme yapılamaz.')}
            </Notice>
          ) : (
            <button
              className="btn btn-primary btn-lg btn-block"
              disabled={!!writeBlock || deposited === 0n}
              onClick={() =>
                runTx(
                  p === 'cancelled' ? t('Claim refund', 'İadeyi al') : t('Claim settlement', 'Hak edişi al'),
                  [
                    {
                      label:
                        p === 'cancelled'
                          ? t('Claim full refund', 'Tam iadeyi al')
                          : t('Claim final amount', 'Son tutarı al'),
                      detail: t('Pays only to your registered address', 'Yalnız kayıtlı adresine öder'),
                      kind: 'action',
                      command: { kind: 'claim', vault: v.address },
                    },
                  ],
                )
              }
            >
              {deposited === 0n ? t('No position to claim', 'Alınacak pozisyon yok') : t('Claim', 'Al')}
            </button>
          )}
          {writeBlock && account && (
            <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {writeBlock}
            </p>
          )}
          <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
            {t(
              'Others’ claims do not affect yours. Unclaimed balances are never forfeited.',
              'Başkalarının hak edişi sizinkini etkilemez. Alınmayan bakiye kaybolmaz.',
            )}
          </p>
        </div>
      </aside>
    </div>
  )
}

export function Spinner() {
  return <LoaderCircle className="spin" aria-hidden />
}
