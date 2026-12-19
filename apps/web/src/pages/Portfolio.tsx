import { t } from '../lib/i18n.ts'
import type { Vault } from '../../../../packages/shared/types.ts'
import { useApp, useNow } from '../lib/app.tsx'
import { countdown, dateTime, MON, units } from '../lib/format.ts'
import { agentStatus, big, claimFor, estimate, phase, PHASE, same } from '../lib/pool.ts'
import { Link } from '../lib/router.tsx'
import { Amount, Delta, Empty, LoadingBlock, Notice, Stat, Status } from '../components/ui.tsx'

type Pos = { v: Vault; principal: bigint; value: bigint; final: boolean; claimable: bigint }

export function positions(vaults: Vault[], now: number): Pos[] {
  return vaults
    .filter((v) => !v.personal && big(v.deposited) > 0n)
    .map((v) => {
      const principal = big(v.deposited)
      const p = phase(v, now)
      if (p === 'cancelled')
        return { v, principal, value: principal, final: true, claimable: v.claimed ? 0n : principal }
      if (p === 'settled') {
        const c = claimFor(v, principal)
        return {
          v,
          principal,
          value: c?.claim ?? 0n,
          final: true,
          claimable: v.claimed ? 0n : (c?.claim ?? 0n),
        }
      }
      const total = big(v.total)
      const value =
        p === 'joining' || p === 'starting' || total === 0n
          ? principal
          : (claimFor({ ...v, value: String(estimate(v)) }, principal)?.gross ?? 0n)
      return { v, principal, value, final: false, claimable: 0n }
    })
}

export function Portfolio() {
  const { state, loading, account, connect } = useApp()
  const now = useNow()
  const head = (
    <div className="page-head">
      <div>
        <h1>{t('Portfolio', 'Portföy')}</h1>
      </div>
    </div>
  )
  if (!account)
    return (
      <>
        {head}
        <div className="panel">
          <Empty
            title={t('Connect a wallet to see your balances', 'Bakiyelerini görmek için cüzdanını bağla')}
            actions={
              <button className="btn btn-primary" onClick={() => void connect()}>
                {t('Connect wallet', 'Cüzdanı bağla')}
              </button>
            }
          />
        </div>
      </>
    )
  if (loading && !state)
    return (
      <>
        {head}
        <LoadingBlock rows={6} />
      </>
    )
  if (!state)
    return (
      <>
        {head}
        <div className="panel">
          <Empty title={t('No positions yet', 'Henüz pozisyon yok')}>
            {t('Your positions appear here once you join a strategy.', 'Bir stratejiye katıldığında pozisyonların burada görünür.')}
          </Empty>
        </div>
      </>
    )

  const pos = positions(state.vaults, now)
  const personal = state.vaults.filter((v) => v.personal && same(v.owner, account))
  const led = state.vaults.filter((v) => !v.personal && same(v.owner, account))
  const open = (v: Vault) => !['settled', 'cancelled'].includes(phase(v, now))
  const lockedPrincipal = pos.filter((p) => open(p.v)).reduce((s, p) => s + p.principal, 0n)
  const lockedCollateral = led.filter(open).reduce((s, v) => s + big(v.collateral), 0n)
  const unrealized =
    pos
      .filter((p) => !p.final && phase(p.v, now) !== 'joining' && phase(p.v, now) !== 'starting')
      .reduce((s, p) => s + p.value, 0n) + personal.reduce((s, v) => s + estimate(v), 0n)
  const leaderDue = led.filter((v) => !open(v)).reduce((s, v) => s + big(v.leaderFees) + big(v.bondDue), 0n)
  const claimable = pos.reduce((s, p) => s + p.claimable, 0n) + leaderDue
  const allocation = [
    [t('Wallet','Cüzdan'), big(state.balance),'var(--text-2)'],
    [t('Agents','Agentlar'), personal.reduce((s,v)=>s+estimate(v),0n),'var(--violet-500)'],
    [t('Pools','Havuzlar'),pos.reduce((s,p)=>s+(p.final?0n:p.value),0n),'var(--info)'],
    [t('Collateral','Teminat'),lockedCollateral,'var(--warn)'],
    [t('Claimable','Hak ediş'),claimable,'var(--profit)']
  ] as const
  const total = allocation.reduce((sum,[,amount])=>sum+amount,0n)
  const next = [...pos.filter((p) => open(p.v)).map((p) => p.v), ...led.filter(open)].sort(
    (a, b) => a.endsAt - b.endsAt,
  )[0]

  return (
    <>
      {head}
      <section className="allocation panel panel-pad">
        <div><span className="eyebrow">{state.amm?t('Estimated total · AMM spot','Tahmini toplam · AMM spot'):t('Estimated total · controlled prices','Tahmini toplam · kontrollü fiyatlar')}</span>
        <h2 className="num">{units(total)} <small>tUSDC</small></h2></div>
        {total>0n && <div className="allocation-bar" aria-hidden>{allocation.map(([name,amount,color])=><span key={name} style={{background:color,width:Number(amount*10000n/total)/100+'%'}}/>)}</div>}
        <div className="allocation-list">{allocation.map(([name,amount,color])=><div key={name}><i style={{background:color}}/>{name}<strong>{units(amount,6,6)}</strong></div>)}</div>
        <small>{t('Open positions are gross estimates. Excludes gas and wallet tMON.', 'Açık pozisyonlar brüt tahmindir. Ağ ücretleri ve cüzdandaki tMON hariçtir.')}</small>
      </section>
      <details className="explain"><summary>{t('Principal and valuation details','Anapara ve değerleme ayrıntıları')}</summary><div className="stats">
        <Stat
          label={t('Available in wallet', 'Kullanılabilir')}
          hint={t('Test tUSDC, spendable now', 'Cüzdanındaki test tUSDC')}
        >
          <Amount value={state.balance} unit={null} />
          <small>tUSDC</small>
        </Stat>
        <Stat
          label={t('Locked principal', 'Kilitli anapara')}
          hint={t('Community rounds, not withdrawable until close', 'Havuzlardaki toplam yatırım')}
        >
          <Amount value={lockedPrincipal} unit={null} />
          <small>tUSDC</small>
        </Stat>
        <Stat
          label={t('Collateral locked', 'Kilitli teminat')}
          hint={t('As leader, separate from principal', 'Lider olarak yatırdığın')}
        >
          <span className="vio">
            <Amount value={lockedCollateral} unit={null} />
          </span>
          <small>tUSDC</small>
        </Stat>
        <Stat
          label={t('Unrealized estimate', 'Tahmini değer')}
          hint={t('Mark-to-market, not final', 'Gerçekleşmemiş')}
        >
          <Amount value={unrealized} unit={null} />
          <small>tUSDC</small>
        </Stat>
        <Stat
          label={t('Claimable now', 'Çekilebilir')}
          hint={t('Settled claims, refunds, leader balance', 'Hak ediş, iade ve lider bakiyesi')}
        >
          <span className={claimable > 0n ? 'profit' : ''}>
            <Amount value={claimable} unit={null} />
          </span>
          <small>tUSDC</small>
        </Stat>
      </div>
      </details>
      {next && (
        <p className="muted" style={{ fontSize: 'var(--fs-sm)', marginTop: 'var(--s3)' }}>
          {t('Next maturity:', 'Sonraki vade')} <Link to={`/pools/${next.address}`}>{next.name}</Link>{' '}
          <span className="num">
            {now < next.endsAt
              ? t('in ','') + countdown(next.endsAt - now)
              : `${t('ended', 'bitti')} ${dateTime(next.endsAt)}`}
          </span>
        </p>
      )}


      <section className="section">
        <h2>{t('Community positions', 'Katıldığın havuzlar')}</h2>
        <p className="lede">
          {t('Rounds you joined as a participant.', 'Katılımcı olarak kayıtlı olduğun dönemler.')}
        </p>
        {pos.length ? (
          <div className="panel table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('Round', 'Dönem')}</th>
                  <th>{t('Status', 'Durum')}</th>
                  <th className="r">{t('Principal', 'Anapara')}</th>
                  <th className="r">{t('Value', 'Değer')}</th>
                  <th className="r">{t('Net', 'Net')}</th>
                  <th className="r">{t('Matures', 'Vade')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pos.map((p) => {
                  const ph = phase(p.v, now)
                  const showNet = p.final || (ph !== 'joining' && ph !== 'starting')
                  return (
                    <tr key={p.v.address}>
                      <td>
                        <Link to={`/pools/${p.v.address}`}>{p.v.name}</Link>
                      </td>
                      <td>
                        <Status tone={PHASE[ph].tone} live={ph === 'trading'}>
                          {PHASE[ph].label}
                        </Status>
                      </td>
                      <td className="r">
                        <Amount value={p.principal} unit={null} />
                      </td>
                      <td className="r">
                        <Amount value={p.value} unit={null} />{' '}
                        <span className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                          {p.final
                            ? 'final'
                            : ph === 'joining' || ph === 'starting'
                              ? 'not started'
                              : t('est.', 'tah.')}
                        </span>
                      </td>
                      <td className="r">
                        {showNet ? (
                          <Delta value={p.value - p.principal} unit={null} />
                        ) : (
                          <span className="subtle">—</span>
                        )}
                      </td>
                      <td className="r num subtle">{dateTime(p.v.endsAt)}</td>
                      <td className="r">
                        {p.claimable > 0n ? (
                          <Link to={`/pools/${p.v.address}/settlement`} className="btn btn-primary btn-sm">
                            {t('Claim', 'Çek')} {units(p.claimable)}
                          </Link>
                        ) : p.v.claimed ? (
                          <span className="subtle">{t('Claimed', 'Çekildi')}</span>
                        ) : (
                          <Link to={`/pools/${p.v.address}`} className="btn btn-sm">
                            {t('Open', 'Aç')}
                          </Link>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel">
            <Empty
              title={t('No community positions', 'Katıldığın havuz yok')}
              actions={
                <Link to="/discover" className="btn">
                  {t('Explore pools', 'Havuzları keşfet')}
                </Link>
              }
            >
              {t(
                'Join a round from Discover after simulating your outcome.',
                'Katılmadan önce olası sonuçları hesaplayabilirsin.',
              )}
            </Empty>
          </div>
        )}
      </section>

      <section className="section">
        <h2>{t('Personal agents', 'Kişisel agentlar')}</h2>
        <p className="lede">
          {t(
            'Your own vaults. No leader fee; never used to cover community losses.',
            'Kişisel kasanda lider ücreti yoktur. Havuz zararı bu kasadan karşılanmaz.',
          )}
        </p>
        {personal.length ? (
          <div className="panel table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>{t('Status', 'Durum')}</th>
                  <th className="r">{t('Deposited', 'Yatırılan')}</th>
                  <th className="r">tUSDC</th>
                  <th className="r">tMON</th>
                  <th className="r">{t('Estimate', 'Tahmin')}</th>
                </tr>
              </thead>
              <tbody>
                {personal.map((v) => {
                  const st = agentStatus(v, now, state.workerOnline)
                  return (
                    <tr key={v.address}>
                      <td>
                        <Link to={`/agents/${v.address}`}>{v.name}</Link>
                      </td>
                      <td>
                        <Status tone={st.tone} live={st.live}>
                          {st.label}
                        </Status>
                      </td>
                      <td className="r">
                        <Amount value={v.deposited} unit={null} />
                      </td>
                      <td className="r">
                        <Amount value={v.cash} unit={null} />
                      </td>
                      <td className="r">
                        <Amount value={v.base} decimals={MON} frac={4} unit={null} />
                      </td>
                      <td className="r">
                        <Amount value={estimate(v)} unit={null} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel">
            <Empty
              title={t('No personal agents', 'Kişisel agentın yok')}
              actions={
                <Link to="/create" className="btn">
                  {t('Create an agent', 'Agent oluştur')}
                </Link>
              }
            />
          </div>
        )}
      </section>

      {led.length > 0 && (
        <section className="section">
          <h2>{t('Leader balances', 'Lider bakiyeleri')}</h2>
          <p className="lede">
            {t(
              'Collateral and earned fees from rounds you published. Returned collateral is not income.',
              'Yayınladığın dönemlere ait ücretler ve teminatlar. İade edilen teminat gelir sayılmaz.',
            )}
          </p>
          <div className="panel table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('Round', 'Dönem')}</th>
                  <th>{t('Status', 'Durum')}</th>
                  <th className="r">{t('Collateral', 'Teminat')}</th>
                  <th className="r">{t('Used', 'Kullanılan')}</th>
                  <th className="r">{t('Fees earned', 'Kazanılan ücret')}</th>
                  <th className="r">{t('Claimable', 'Çekilebilir')}</th>
                </tr>
              </thead>
              <tbody>
                {led.map((v) => {
                  const ph = phase(v, now)
                  const closed = !open(v)
                  return (
                    <tr key={v.address}>
                      <td>
                        <Link to={`/pools/${v.address}`}>{v.name}</Link>
                      </td>
                      <td>
                        <Status tone={PHASE[ph].tone}>{PHASE[ph].label}</Status>
                      </td>
                      <td className="r vio">
                        <Amount value={v.collateral} unit={null} />
                      </td>
                      <td className="r">
                        {closed ? (
                          <Amount value={v.lossPaid} unit={null} />
                        ) : (
                          <span className="subtle">—</span>
                        )}
                      </td>
                      <td className="r">
                        {closed ? (
                          <Amount value={v.totalFees} unit={null} />
                        ) : (
                          <span className="subtle">—</span>
                        )}
                      </td>
                      <td className="r">
                        {closed ? (
                          <Amount value={big(v.leaderFees) + big(v.bondDue)} unit={null} />
                        ) : (
                          <span className="subtle">{t('After close', 'Kapanışta')}</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {!state.workerOnline && (
        <div style={{ marginTop: 'var(--s6)' }}>
          <Notice tone="warn">
            {t(
              'The automation worker is offline. Balances are read from chain; you can still pause, revoke, close expired rounds and claim.',
              'Servis çevrimdışı. Duraklatma, yetki kaldırma, kapanış ve çekim işlemlerini yapabilirsin.',
            )}
          </Notice>
        </div>
      )}
    </>
  )
}
