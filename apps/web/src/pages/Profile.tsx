import { CreatorHistory } from '../components/CreatorHistory.tsx'
import { t } from '../lib/i18n.ts'
import { useApp, useNow } from '../lib/app.tsx'
import { dateTime, pct, units } from '../lib/format.ts'
import { big, grossBps, phase, PHASE, same } from '../lib/pool.ts'
import { Link } from '../lib/router.tsx'
import { Addr, Empty, LoadingBlock, Status } from '../components/ui.tsx'
import { PoolRow } from './Discover.tsx'

export function Profile({ address }: { address: string | null }) {
  const { state, loading, account, connect } = useApp()
  const now = useNow()
  if (!address)
    return (
      <>
        <div className="page-head">
          <div>
            <h1>{t('Profile', 'Profil')}</h1>
          </div>
        </div>
        <div className="panel">
          <Empty
            title={t('Connect a wallet to open your profile', 'Profilin için cüzdanını bağla')}
            actions={
              <button className="btn btn-primary" onClick={() => void connect()}>
                {t('Connect wallet', 'Cüzdanı bağla')}
              </button>
            }
          >
            {t(
              'You can also open any leader’s profile from a pool page.',
              'Havuz sayfasından lider profiline ulaşabilirsin.',
            )}
          </Empty>
        </div>
      </>
    )
  if (loading && !state) return <LoadingBlock rows={6} />
  if (!state)
    return (
      <div className="panel">
        <Empty title={t('No records yet', 'Henüz kayıt yok')}>
          {t('Agents and results for this wallet appear here.', 'Bu cüzdanın agentları ve sonuçları burada görünür.')}
        </Empty>
      </div>
    )
  const agents = state.vaults.filter((v) => v.personal && same(v.owner, address))
  const rounds = state.vaults.filter((v) => !v.personal && same(v.owner, address))
  const closed = rounds.filter((v) => v.state === 'SETTLED')
  const cancelled = rounds.filter((v) => v.state === 'CANCELLED')
  const live = rounds.filter((v) => !['settled', 'cancelled'].includes(phase(v, now)))
  const first = state.vaults.filter(v=>same(v.owner,address)).flatMap(v=>v.activity.filter(a=>a.source==='Chain'&&a.action==='VaultCreated').map(a=>a.at)).sort((a,b)=>a-b)[0]
  const mine = same(address, account)
  return (
    <>
      <div className="page-head identity">
        <svg viewBox="0 0 5 5" className="identicon" aria-hidden>{Array.from({length:25},(_,i)=>{
          const col=i%5,row=Math.floor(i/5)
          const n=parseInt(address[2+row*3+Math.min(col,4-col)],16)
          return <rect key={i} x={col} y={row} width={1} height={1} fill={n<6?'transparent':n>10?'var(--violet-600)':'var(--violet-300)'}/>
        })}</svg>
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">
            {mine ? t('Your public profile', 'Herkese açık profilin') : t('Leader profile', 'Lider profili')}
          </div>
          <h1 className="mono" style={{ fontSize: 'var(--fs-lg)', marginTop: 4 }}>
            <Addr value={address} chainId={state.chainId} />
          </h1>
          {first && <p>{t('First recorded vault','İlk kasa kaydı')} · {dateTime(first)}</p>}
          <details className="explain"><summary>{t('Wallet details','Cüzdan ayrıntıları')}</summary><code>{address}</code><p>
            {t(
              'An address is not a verified person. Every figure below comes from on-chain round records on this network.',
              'Adres kimlik doğrulaması sağlamaz. Veriler zincir kayıtlarından gelir.',
            )}
          </p></details>
        </div>
      </div>
      <CreatorHistory owner={address} profile />
      {live.length > 0 && (
        <section className="section">
          <h2>{t('Open and active rounds', 'Açık ve aktif dönemler')}</h2>
          <div className="pool-list" style={{ marginTop: 'var(--s3)' }}>
            {live.map((v) => (
              <PoolRow key={v.address} v={v} all={state.vaults} />
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <h2>{t('Closed rounds', 'Kapanan dönemler')}</h2>

        {closed.length + cancelled.length ? (
          <div className="panel table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{t('Round', 'Dönem')}</th>
                  <th>{t('Status', 'Durum')}</th>
                  <th className="r">{t('Principal', 'Anapara')}</th>
                  <th className="r">{t('Gross result', 'Brüt sonuç')}</th>
                  <th className="r">{t('Collateral used', 'Kullanılan teminat')}</th>
                  <th className="r">{t('Fees', 'Ücretler')}</th>
                  <th className="r">{t('Closed', 'Kapanış')}</th>
                </tr>
              </thead>
              <tbody>
                {[...closed, ...cancelled]
                  .sort((a, b) => b.endsAt - a.endsAt)
                  .map((v) => {
                    const g = v.state === 'SETTLED' ? grossBps(big(v.total), big(v.value)) : null
                    return (
                      <tr key={v.address}>
                        <td>
                          <Link to={`/pools/${v.address}`}>{v.name}</Link>
                        </td>
                        <td>
                          <Status tone={PHASE[phase(v, now)].tone}>{PHASE[phase(v, now)].label}</Status>
                        </td>
                        <td className="r num">{units(v.total)}</td>
                        <td className={`r num ${g !== null && g < 0 ? 'loss' : g ? 'profit' : ''}`}>
                          {g === null ? (
                            <span className="subtle">{t('Cancelled', 'İptal')}</span>
                          ) : (
                            `${g > 0 ? '▲' : g < 0 ? '▼' : ''} ${pct(g, true)}`
                          )}
                        </td>
                        <td className="r num vio">{units(v.lossPaid)}</td>
                        <td className="r num">{units(v.totalFees)}</td>
                        <td className="r num subtle">{dateTime(v.endsAt)}</td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel">
            <Empty title={t('No closed rounds yet', 'Henüz kapanan dönem yok')}>
              {t(
                'This address has no settled history. That is not a 0% result.',
                'İlk kapanıştan sonra sonuçları görebilirsin.',
              )}
            </Empty>
          </div>
        )}
      </section>

      <section className="section">
        <h2>{t('Agents', 'Agentlar')}</h2>
        {agents.length ? (
          <div className="panel table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Agent</th>
                  <th>{t('Version', 'Sürüm')}</th>
                  <th className="r">{t('Rounds published', 'Yayınlanan dönemler')}</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((v) => (
                  <tr key={v.address}>
                    <td>{mine ? <Link to={`/agents/${v.address}`}>{v.name}</Link> : v.name}</td>
                    <td>
                      <Addr value={v.version} />
                    </td>
                    <td className="r num">{rounds.filter((r) => r.agentId === v.agentId).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel">
            <Empty
              title={t('No public agents found for this address', 'Bu adreste herkese açık agent yok')}
            />
          </div>
        )}
      </section>
    </>
  )
}
