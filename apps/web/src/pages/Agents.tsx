import { message } from '../lib/messages.ts'
import { t } from '../lib/i18n.ts'
import { useState } from 'react'
import { ArrowLeft, ChevronRight, Pause, Play, Plus, ShieldOff, Undo2 } from 'lucide-react'
import type { Vault } from '../../../../packages/shared/types.ts'
import { useApp, useNow, type StepDef } from '../lib/app.tsx'
import { ago, dateTime, MON, readAmount, units, USDC } from '../lib/format.ts'
import {
  agentStatus,
  big,
  estimate,
  lastDecision,
  phase,
  PHASE,
  same,
  SOURCE,
  stageOf,
  STAGE,
} from '../lib/pool.ts'
import { Link } from '../lib/router.tsx'
import {
  Addr,
  Delta,
  Empty,
  Field,
  LoadingBlock,
  Notice,
  Stat,
  Status,
  TextInput,
} from '../components/ui.tsx'
import { PermissionReview, Timeline } from '../components/Trust.tsx'
import { AgentAccess, AmmNote, AmmTerms } from '../components/Connect.tsx'
import { kindLabel } from '../lib/agents.ts'

function useMine() {
  const { state, account } = useApp()
  const personal = state?.vaults.filter((v) => v.personal && same(v.owner, account)) ?? []
  const led = state?.vaults.filter((v) => !v.personal && same(v.owner, account)) ?? []
  return { personal, led }
}

function AgentRow({ v }: { v: Vault }) {
  const { state } = useApp()
  const now = useNow()
  const st = agentStatus(v, now, !!state?.workerOnline)
  const last = lastDecision(v)
  const est = estimate(v)
  const dep = big(v.deposited)
  return (
    <Link
      to={`/agents/${v.address}`}
      className="agent-row"
      aria-label={`${v.name}, ${st.label}. ${t('Open agent', 'Agentı aç')}`}
    >
      <div className="ar-id">
        <div className="pr-name">{v.name}</div>
        <div className="row" style={{ gap: 6, marginTop: 4 }}>
          <Status tone={st.tone} live={st.live}>
            {st.label}
          </Status>
          <span className="tag">v {v.version.slice(0, 8)}</span>
          {v.external && <span className="tag">{kindLabel(v.external)}</span>}
        </div>
      </div>
      <div className="pr-cell">
        <span className="pr-k">{t('Value estimate', 'Tahmini değer')}</span>
        <span className="num" style={{ fontWeight: 650 }}>
          {units(est)}{' '}
          <span className="subtle" style={{ fontWeight: 500 }}>
            tUSDC
          </span>
        </span>
        <span className="pr-sub">
          {dep > 0n ? <Delta value={est - dep} unit={null} /> : t('Not funded', 'Yatırım yok')}
          {dep > 0n && <span className="subtle"> {t('vs deposited', 'yatırıma göre')}</span>}
        </span>
      </div>
      <div className="pr-cell">
        <span className="pr-k">{t('Holdings', 'Varlıklar')}</span>
        <span className="num">
          {units(v.cash, 6, 6)} <span className="subtle">tUSDC</span>
        </span>
        <span className="num pr-sub">{units(v.base, MON, 6)} tMON</span>
      </div>
      <div className="pr-cell ar-last">
        <span className="pr-k">{t('Last decision', 'Son karar')}</span>
        {last ? (
          <>
            <span>
              <strong>{message(last.action.toUpperCase())}</strong>{' '}
              <span className="subtle">
                · {SOURCE[last.source]} · {state ? ago(state.now - last.at) : ''}
              </span>
            </span>
            <span className="pr-sub ar-reason">{message(last.reason) || STAGE[stageOf(last)].label}</span>
          </>
        ) : (
          <span className="subtle">{t('No decisions yet', 'Henüz karar yok')}</span>
        )}
      </div>
      <ChevronRight className="pr-go" aria-hidden />
    </Link>
  )
}

export function Agents() {
  const { state, loading, account, connect } = useApp()
  const { personal, led } = useMine()
  const now = useNow()
  const head = (
    <div className="page-head">
      <div>
        <h1>{t('My Agents', 'Agentlarım')}</h1>
      </div>
      <Link to="/create" className="btn btn-primary">
        <Plus /> {t('New agent', 'Yeni agent')}
      </Link>
    </div>
  )
  if (!account)
    return (
      <>
        {head}
        <div className="panel">
          <Empty
            title={t('Connect a wallet to see your agents', 'Agentlarını görmek için cüzdanını bağla')}
            actions={
              <button className="btn btn-primary" onClick={() => void connect()}>
                {t('Connect wallet', 'Cüzdanı bağla')}
              </button>
            }
          >
            {t(
              'Agents are tied to the wallet that created them.',
              'Agentlar oluşturuldukları cüzdana bağlıdır.',
            )}
          </Empty>
        </div>
      </>
    )
  if (loading && !state)
    return (
      <>
        {head}
        <LoadingBlock rows={5} />
      </>
    )
  const counts = {
    running: personal.filter(
      (v) => agentStatus(v, now, !!state?.workerOnline).label === t('Running', 'Çalışıyor'),
    ).length,
    paused: personal.filter((v) => v.state === 'PAUSED').length,
    attention: personal.filter((v) =>
      [
        t('Waiting for funds', 'Yatırım bekliyor'),
        t('Worker offline', 'Servis çevrimdışı'),
        t('Expired', 'Süresi doldu'),
      ].includes(agentStatus(v, now, !!state?.workerOnline).label),
    ).length,
  }
  return (
    <>
      {head}
      {personal.length > 0 && (
        <div className="stats" style={{ marginBottom: 'var(--s6)' }}>
          <Stat label={t('Running', 'Çalışıyor')}>{counts.running}</Stat>
          <Stat label={t('Paused', 'Duraklatıldı')}>{counts.paused}</Stat>
          <Stat
            label={t('Needs attention', 'Kontrol gerekli')}
            hint={t('Unfunded, expired or worker offline', 'Bakiye, süre veya servis sorunu')}
          >
            {counts.attention}
          </Stat>
          <Stat label={t('Worker', 'İşlem servisi')}>
            {state?.workerOnline ? (
              <span className="profit" style={{ fontSize: 'var(--fs-lg)' }}>
                {t('● Online', '● Çalışıyor')}
              </span>
            ) : (
              <span className="loss" style={{ fontSize: 'var(--fs-lg)' }}>
                {t('○ Offline', '○ Çevrimdışı')}
              </span>
            )}
          </Stat>
        </div>
      )}
      {personal.length ? (
        <div className="pool-list">
          {personal.map((v) => (
            <AgentRow key={v.address} v={v} />
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty
            title={t('No agents yet', 'Henüz agentın yok')}
            actions={
              <Link to="/create" className="btn btn-primary">
                {t('Create your first agent', 'İlk agentını oluştur')}
              </Link>
            }
          >
            {t(
              'Describe a strategy, confirm its limits and sign. Nothing trades until you fund it.',
              'Stratejini yaz, sınırlarını onayla ve imzala.',
            )}
          </Empty>
        </div>
      )}
      {led.length > 0 && (
        <section className="section">
          <h2>{t('Rounds you lead', 'Yönettiğin dönemler')}</h2>
          <p className="lede">
            {t(
              'Community rounds published from your agents. Collateral and fees are claimable after settlement.',
              'Kapanıştan sonra teminatını ve ücretlerini çekebilirsin.',
            )}
          </p>
          <div className="panel table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('Round', 'Dönem')}</th>
                  <th>{t('Status', 'Durum')}</th>
                  <th className="r">{t('Pool', 'Havuz')}</th>
                  <th className="r">{t('Collateral', 'Teminat')}</th>
                  <th className="r">{t('Claimable', 'Çekilebilir')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {led.map((v) => {
                  const p = phase(v, now)
                  return (
                    <tr key={v.address}>
                      <td>
                        <Link to={`/pools/${v.address}`}>{v.name}</Link>
                      </td>
                      <td>
                        <Status tone={PHASE[p].tone}>{PHASE[p].label}</Status>
                      </td>
                      <td className="r num">{units(v.total)}</td>
                      <td className="r num vio">{units(v.collateral)}</td>
                      <td className="r num">
                        {v.state === 'SETTLED' || v.state === 'CANCELLED' ? (
                          units(big(v.leaderFees) + big(v.bondDue))
                        ) : (
                          <span className="subtle">{t('After close', 'Kapanışta')}</span>
                        )}
                      </td>
                      <td className="r">
                        <Link to={`/pools/${v.address}`} className="btn btn-sm">
                          {t('Open', 'Aç')}
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  )
}

/* ---------------- Agent details ---------------- */
export function AgentPage({ id }: { id: string }) {
  const { state, loading, account, writeBlock, runTx } = useApp()
  const now = useNow()
  const [depText, setDepText] = useState('')
  if (loading && !state) return <LoadingBlock rows={8} />
  const v = state?.vaults.find((x) => same(x.address, id) && x.personal)
  if (!v || !state)
    return (
      <div className="panel">
        <Empty
          title={t('Agent not found', 'Agent bulunamadı')}
          actions={
            <Link to="/agents" className="btn">
              {t('My Agents', 'Agentlarım')}
            </Link>
          }
        >
          {t(
            'No personal vault exists at this address on the current network.',
            'Bu ağda bu adrese ait kişisel kasa yok.',
          )}
        </Empty>
      </div>
    )
  const owner = same(v.owner, account)
  const st = agentStatus(v, now, state.workerOnline)
  const est = estimate(v)
  const dep = big(v.deposited)
  const last = lastDecision(v)
  const rounds = state.vaults.filter((x) => !x.personal && x.agentId === v.agentId)
  const openRound = rounds.find((x) =>
    ['joining', 'starting', 'trading', 'closable', 'settling'].includes(phase(x, now)),
  )
  const { value: depAmount, error: depErr } = readAmount(depText, USDC)
  const hasFunds = big(v.cash) + big(v.base) > 0n

  const act = (
    title: string,
    label: string,
    kind: 'pause' | 'start' | 'revoke' | 'withdraw',
    detail: string,
  ) => runTx(title, [{ label, detail, kind: 'action', command: { kind, vault: v.address } }])
  const deposit = async () => {
    if (!depAmount || depAmount <= 0n) return
    const steps: StepDef[] = []
    if (big(v.allowance) < depAmount)
      steps.push({
        label: t(
          `Approve ${units(depAmount, 6, 6)} tUSDC for your vault`,
          `Kasan için ${units(depAmount, 6, 6)} tUSDC onayla`,
        ),
        detail: t('Exact amount, allowance only', 'Yalnızca belirtilen tutar için izin'),
        kind: 'approve',
        command: { kind: 'approve', spender: v.address, amount: depAmount.toString() },
      })
    steps.push({
      label: t(`Deposit ${units(depAmount, 6, 6)} tUSDC`, `${units(depAmount, 6, 6)} tUSDC yatır`),
      detail: t('Moves tUSDC into your personal vault', 'tUSDC kişisel kasana aktarılır'),
      kind: 'action',
      command: { kind: 'deposit', vault: v.address, amount: depAmount.toString() },
    })
    if (await runTx(t('Deposit to agent', 'Agenta yatır'), steps)) setDepText('')
  }
  const expired = now >= v.endsAt
  const trading = v.state === 'ACTIVE' && !expired
  const permissions =
    v.state === 'REVOKED'
      ? t('Revoked', 'Yetki kaldırıldı')
      : now >= v.endsAt
        ? t('Expired', 'Süresi doldu')
        : trading
          ? t('Active', 'Aktif')
          : t('Paused', 'Duraklatıldı')
  const waiting =
    trading && last && ['HOLD', 'WAIT', 'SKIP'].includes(last.action.toUpperCase()) ? last : null

  return (
    <>
      <Link to="/agents" className="crumb">
        <ArrowLeft size={14} aria-hidden /> {t('My Agents', 'Agentlarım')}
      </Link>
      <div className="page-head" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ marginBottom: 6 }}>
            <Status tone={st.tone} live={st.live}>
              {st.label}
            </Status>
            <span className="subtle" style={{ fontSize: 'var(--fs-sm)' }}>
              {st.hint}
            </span>
          </div>
          <h1 style={{ overflowWrap: 'anywhere' }}>{v.name}</h1>
          <div className="asset-line">tMON / tUSDC · {t('Personal vault','Kişisel kasa')}{state.amm && <> · {kindLabel(v.external)}</>}{state.liquidity && <> · Uniswap V2 Core · {t('Reserves','Rezervler')} {units(state.liquidity.cash)} tUSDC / {units(state.liquidity.base,18)} tMON</>} · {t('Daily buy limit','Günlük alım sınırı')} {units(v.dailyBudget)} tUSDC</div>
          <details className="explain"><summary>{t('Contract and version','Sözleşme ve sürüm')}</summary>
          <div className="row muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 6, gap: '4px 14px' }}>
            <span>
              {t('Owner', 'Sahip')} <Addr value={v.owner} chainId={state.chainId} />
            </span>
            <span>
              {t('Vault', 'Kasa')} <Addr value={v.address} chainId={state.chainId} />
            </span>
            <span>
              {t('Version', 'Sürüm')} <Addr value={v.version} />
            </span>
            <span className="tag">{t('Personal · no leader fee', 'Kişisel · lider ücreti yok')}</span>
          </div></details>
        </div>
      </div>

      <div className="stats" style={{ marginBottom: 'var(--s6)' }}>
        <Stat
          label={t('Value estimate', 'Tahmini değer')}
          hint={state.amm
            ? t('Mark-to-market at AMM spot, not realized', 'AMM spot fiyatıyla tahmin')
            : t('Mark-to-market at scenario price, not realized', 'Senaryo fiyatıyla tahmin')}
        >
          {units(est)}
          <small>tUSDC</small>
        </Stat>
        <Stat
          label={t('Deposited', 'Yatırılan')}
          hint={dep > 0n ? <Delta value={est - dep} unit="tUSDC" /> : t('Nothing deposited', 'Yatırım yok')}
        >
          {units(dep)}
          <small>tUSDC</small>
        </Stat>
        <Stat label={t('tUSDC in vault', 'Kasadaki tUSDC')}>{units(v.cash, 6, 6)}</Stat>
        <Stat
          label={t('tMON in vault', 'Kasadaki tMON')}
          hint={`${t('Price', 'Fiyat')} ${units(v.price, 6, 4)} tUSDC`}
        >
          {units(v.base, MON, 6)}
        </Stat>
      </div>

      <div className="split">
        <div className="stack-lg">
          <section className="panel" aria-labelledby="dec-h">
            <div className="panel-head">
              <h2 id="dec-h">{t('Decision timeline', 'Kararlar ve işlemler')}</h2>
              <span className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {t('Newest first', 'En yeni üstte')}
              </span>
            </div>
            <div className="panel-body">
              {last?.observation && <div className="receipt-summary"><span>{t('Last check','Son kontrol')} · {dateTime(last.at)}</span><strong>{t('Budget then','O an kalan bütçe')} · {last.observation.remainingBudget} tUSDC</strong></div>}
              {waiting && (
                <div style={{ marginBottom: 'var(--s4)' }}>
                  <Notice tone="info" title={t('Waiting', 'Beklemede')}>
                    {message(waiting.reason) ||
                      t('No order needed at the last check.', 'Son kontrolde emir gerekmedi.')}
                  </Notice>
                </div>
              )}
              <Timeline items={v.activity} chainId={state.chainId} />
            </div>
          </section>
          <section className="panel" aria-labelledby="perm2-h">
            <div className="panel-head">
              <h2 id="perm2-h">{t(`${permissions} permissions`, `İşlem yetkisi · ${permissions}`)}</h2>
              <span className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {trading ? t('Until', 'Bitiş') : t('Original expiry', 'İlk vade')} {dateTime(v.endsAt)}
              </span>
            </div>
            <div className="panel-body">
              <PermissionReview
                rules={v}
                mode="personal"
                chainId={state.chainId}
                executor={state.executor}
                durationLabel={
                  trading
                    ? `${t('Ends', 'Bitiş')} ${dateTime(v.endsAt)}`
                    : t('Trading disabled', 'İşlemler kapalı')
                }
              />
            </div>
          </section>
          {state.amm && (
            <section className="panel" aria-labelledby="mkt-h">
              <div className="panel-head">
                <h2 id="mkt-h">{t('Market', 'Piyasa')}</h2>
              </div>
              <div className="panel-body stack" style={{ gap: 8 }}>
                <AmmTerms />
                <AmmNote />
              </div>
            </section>
          )}
          {rounds.length > 0 && (
            <section className="panel" aria-labelledby="rounds-h">
              <div className="panel-head">
                <h2 id="rounds-h">{t('Community rounds from this agent', 'Bu agentın dönemleri')}</h2>
              </div>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>{t('Round', 'Dönem')}</th>
                      <th>{t('Status', 'Durum')}</th>
                      <th className="r">{t('Pool', 'Havuz')}</th>
                      <th className="r">{t('Collateral', 'Teminat')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rounds.map((r) => (
                      <tr key={r.address}>
                        <td>
                          <Link to={`/pools/${r.address}`}>{r.name}</Link>
                        </td>
                        <td>
                          <Status tone={PHASE[phase(r, now)].tone}>{PHASE[phase(r, now)].label}</Status>
                        </td>
                        <td className="r num">{units(r.total)}</td>
                        <td className="r num vio">{units(r.collateral)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)', padding: '0 var(--s5) var(--s4)' }}>
                {t(
                  'Personal and community results are tracked separately. Community capital is never added to this vault’s history.',
                  'Havuz ve kişisel kasa sonuçları ayrı tutulur.',
                )}
              </p>
            </section>
          )}
        </div>

        {owner ? (
          <aside className="sticky-col stack">
            <section className="panel panel-pad stack" aria-labelledby="ctl-h">
              <h2 id="ctl-h" style={{ fontSize: 'var(--fs-md)' }}>
                {t('Controls', 'Yönetim')}
              </h2>
              <ol className="mini-steps" aria-label={t('Withdrawal sequence', 'Çekim adımları')}>
                <li data-done={!trading || undefined} data-on={trading || undefined}>
                  {t('Pause · stops new orders', 'Duraklat · yeni emirleri durdur')}
                </li>
                <li
                  data-done={v.state === 'REVOKED' || undefined}
                  data-on={(v.state === 'PAUSED'||(expired&&v.state==='ACTIVE')) || undefined}
                >
                  {t(
                    'Revoke · removes executor authority on-chain',
                    'Yetkiyi kaldır · işlem iznini iptal et',
                  )}
                </li>
                <li data-on={v.state === 'REVOKED' || undefined}>
                  {t('Withdraw · both tokens to your wallet', 'Çek · iki varlığı cüzdanına aktar')}
                </li>
              </ol>
              {trading && (
                <button
                  className="btn btn-block"
                  disabled={!!writeBlock}
                  onClick={() =>
                    act(
                      t('Pause agent', 'Agentı duraklat'),
                      t('Pause agent', 'Agentı duraklat'),
                      'pause',
                      t(
                        'No new orders; executor stays authorized until you revoke',
                        'Yeni emir verilemez. Yetki kaldırılana kadar geçerlidir.',
                      ),
                    )
                  }
                >
                  <Pause /> {t('Pause agent', 'Agentı duraklat')}
                </button>
              )}
              {(v.state === 'PAUSED' || (expired && v.state==='ACTIVE')) && (
                <div className="grid-2" style={{ gap: 8 }}>
                  {!expired && <button
                    className="btn"
                    disabled={!!writeBlock || !hasFunds}
                    onClick={() =>
                      act(
                        t('Resume agent', 'Agentı başlat'),
                        t('Resume trading', 'İşlemlere devam et'),
                        'start',
                        t(
                          'Re-authorizes the executor within the same limits',
                          'Aynı sınırlarla yeniden yetki verir',
                        ),
                      )
                    }
                  >
                    <Play /> {t('Start agent', 'Agentı başlat')}
                  </button>}
                  <button
                    className="btn btn-danger"
                    disabled={!!writeBlock}
                    onClick={() =>
                      act(
                        t('Revoke executor', 'Yetkiyi kaldır'),
                        t('Revoke executor authority', 'İşlem yetkisini kaldır'),
                        'revoke',
                        t('Pending agent orders become invalid', 'Bekleyen emirler geçersiz olur'),
                      )
                    }
                  >
                    <ShieldOff /> {t('Revoke', 'Yetkiyi kaldır')}
                  </button>
                </div>
              )}
              {v.state === 'REVOKED' && (
                <div className="grid-2" style={{ gap: 8 }}>
                  <button
                    className="btn btn-primary"
                    disabled={!!writeBlock || !hasFunds}
                    onClick={() =>
                      act(
                        t('Withdraw', 'Çek'),
                        `${t('Withdraw', 'Çek')} ${units(v.cash, 6, 6)} tUSDC + ${units(v.base, MON, 6)} tMON`,
                        'withdraw',
                        t('Sends both tokens to your wallet', 'İki varlığı da cüzdanına gönderir'),
                      )
                    }
                  >
                    <Undo2 /> {t('Withdraw all', 'Tümünü çek')}
                  </button>
                  {!expired && <button
                    className="btn"
                    disabled={!!writeBlock || !hasFunds}
                    onClick={() =>
                      act(
                        t('Re-authorize agent', 'Agenta yeniden yetki ver'),
                        t('Re-authorize executor', 'Yeniden işlem izni ver'),
                        'start',
                        t(
                          'Agent may trade again within the same limits',
                          'Agent aynı sınırlarla tekrar işlem yapabilir',
                        ),
                      )
                    }
                  >
                    <Play /> {t('Re-authorize', 'Yeniden yetkilendir')}
                  </button>}
                </div>
              )}
              {!expired && <><hr className="divider" style={{ margin: '4px 0' }} />
              <Field
                label={t('Deposit tUSDC', 'tUSDC yatır')}
                error={depErr}
                help={`${t('Wallet', 'Cüzdan')} ${units(state.balance)} tUSDC · ${t('approval', 'izin')} ${units(v.allowance)}`}
              >
                {(fid, d) => (
                  <TextInput
                    id={fid}
                    value={depText}
                    onChange={setDepText}
                    unit="tUSDC"
                    invalid={!!depErr}
                    describedBy={d}
                    placeholder="0.00"
                  />
                )}
              </Field>
              <button
                className="btn btn-block"
                disabled={!!writeBlock || !depAmount || depAmount <= 0n || depAmount > big(state.balance)}
                onClick={() => void deposit()}
              >
                {depAmount && big(v.allowance) < depAmount
                  ? t('Approve & deposit', 'Onayla ve yatır')
                  : t('Deposit', 'Yatır')}
              </button>
              {depAmount !== null && depAmount > big(state.balance) && (
                <p className="err" style={{ color: 'var(--loss)', fontSize: 'var(--fs-xs)' }}>
                  {t('More than your wallet balance.', 'Cüzdan bakiyesini aşıyor.')}
                </p>
              )}
              </>}
              {writeBlock && (
                <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                  {writeBlock}
                </p>
              )}
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {t(
                  'Signing out of this page does not revoke anything. Your personal funds are never used for community losses.',
                  'Bağlantıyı kesmek yetkiyi kaldırmaz. Kişisel kasan havuz zararını karşılamaz.',
                )}
              </p>
            </section>
            {state.amm && <AgentAccess v={v} />}
            <section className="panel panel-pad stack">
              <h2 style={{ fontSize: 'var(--fs-md)' }}>{t('Share this strategy', 'Stratejini paylaş')}</h2>
              <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                {t(
                  'Publishing creates a separate round vault that references this exact version. Your personal funds stay here.',
                  'Bu sürümle ayrı bir havuz açılır. Kişisel bakiyen burada kalır.',
                )}
              </p>
              {openRound ? (
                <Notice tone="info">
                  {t('One open or active round per agent. Wait until “', 'Aynı anda tek dönem açılabilir. “')}
                  {openRound.name}
                  {t('” closes.', '” kapanana kadar bekle.')}
                </Notice>
              ) : (
                <Link to={`/pools/new?from=${v.address}`} className="btn btn-primary btn-block">
                  {t('Publish pool', 'Havuz yayınla')}
                </Link>
              )}
            </section>
          </aside>
        ) : (
          <aside className="sticky-col">
            <div className="panel panel-pad">
              <Notice tone="info">
                {t(
                  'You are viewing another wallet’s personal agent. Only its owner can fund, pause, revoke or withdraw.',
                  'Bu agentı yalnızca sahibi yönetebilir.',
                )}
              </Notice>
            </div>
          </aside>
        )}
      </div>
    </>
  )
}
