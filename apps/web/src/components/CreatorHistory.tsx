import { useApp } from '../lib/app.tsx'
import { t } from '../lib/i18n.ts'
import { dateTime, pct, short, units } from '../lib/format.ts'
import { Link } from '../lib/router.tsx'
import { Addr, Delta } from './ui.tsx'

export function CreatorHistory({ owner, profile = false }: { owner: string; profile?: boolean }) {
  const { state, loadError } = useApp()
  const record = !loadError && state?.creators?.[owner.toLowerCase()]
  const title = t('Creator track record', 'Lider geçmişi')
  if (!record)
    return (
      <section className="panel panel-pad" aria-label={title}>
        <h2>{title}</h2>
        <p className="subtle">{t('Performance history unavailable.', 'Performans geçmişi alınamadı.')}</p>
      </section>
    )
  const ranked = (row: typeof record.best) =>
    row && (
      <Link to={`/pools/${row.address}/settlement`}>
        {pct(row.netBps, true)} · {short(row.address)}
      </Link>
    )
  return (
    <section className="panel creator-history" aria-label={title}>
      <div className="panel-head">
        <h2>{title}</h2>
        {!profile && <Link to={`/profiles/${owner}`}>{t('All pools', 'Tüm havuzlar')} ↗</Link>}
      </div>
      <div className="panel-body">
        {record.settled === 0 ? (
          <p>
            {t(
              'New creator · No completed trading rounds yet.',
              'Yeni lider · Henüz kapanan işlem dönemi yok.',
            )}
          </p>
        ) : (
          <>
            <div className="history-main">
              <span>{t(`${record.settled} completed rounds`, `${record.settled} kapanan dönem`)}</span>
              <span>
                {t('Participant net', 'Katılımcı neti')} <Delta value={BigInt(record.participantNet!)} />
              </span>
            </div>
            <div className="history-bar" aria-hidden="true">
              <i style={{ flex: record.wins, background: 'var(--profit)' }} />
              <i style={{ flex: record.flat, background: 'var(--text-3)' }} />
              <i style={{ flex: record.losses, background: 'var(--loss)' }} />
            </div>
            <div className="history-key">
              <span>
                {record.wins} {t('profitable', 'kârlı')}
              </span>
              <span>
                {record.flat} {t('flat', 'başa baş')}
              </span>
              <span>
                {record.losses} {t('loss-making', 'zararlı')}
              </span>
            </div>
          </>
        )}
        <p className="history-note">
          {state?.amm ? t('All agents of this wallet · shared AMM','Bu cüzdanın tüm agentları · ortak AMM') : t(
            'On-chain rounds at controlled prices. All agents of this wallet.',
            'Kontrollü fiyatla zincirde kapanan dönemler. Bu cüzdanın tüm agentları.',
          )}
        </p>
        <details className="outcome-details">
          <summary>{t('Creator results and scope', 'Lider sonucu ve kapsam')}</summary>
          <dl className="kv">
            <div>
              <dt>{t('Creator', 'Lider')}</dt>
              <dd>
                <Addr value={owner} chainId={state?.chainId} />
              </dd>
            </div>
            <div>
              <dt>{t('First activity', 'İlk kayıt')}</dt>
              <dd>{dateTime(record.firstAt)}</dd>
            </div>
            <div>
              <dt>{t('Pools created', 'Toplam havuz')}</dt>
              <dd>{record.created}</dd>
            </div>
            <div>
              <dt>{t('Funding / Active / Cancelled', 'Katılım / Aktif / İptal')}</dt>
              <dd>
                {record.funding} / {record.active} / {record.cancelled}
              </dd>
            </div>
            {record.settled > 0 && (
              <>
                <div>
                  <dt>{t('Settled principal', 'Kapanan anapara')}</dt>
                  <dd>{units(record.principal, 6, 6)} tUSDC</dd>
                </div>
                <div>
                  <dt>{t('Best round', 'En iyi dönem')}</dt>
                  <dd>{ranked(record.best)}</dd>
                </div>
                <div>
                  <dt>{t('Worst round', 'En kötü dönem')}</dt>
                  <dd>{ranked(record.worst)}</dd>
                </div>
                <div>
                  <dt>{t('Fees earned', 'Kazanılan ücret')}</dt>
                  <dd>{units(record.fees, 6, 6)} tUSDC</dd>
                </div>
                <div>
                  <dt>{t('Collateral used', 'Kullanılan teminat')}</dt>
                  <dd>{units(record.paid, 6, 6)} tUSDC</dd>
                </div>
                <div>
                  <dt>{t('Creator net', 'Lider neti')}</dt>
                  <dd>
                    <Delta value={BigInt(record.net!)} />
                  </dd>
                </div>
              </>
            )}
          </dl>
          <p className="history-note">
            {t(
              'Best and worst use net participant return on principal. Unclaimed entitlements count. Creator net is fees less collateral used. Gas excluded. Other wallets are not linked.',
              'Sıralama katılımcı netinin anaparaya oranına göre yapılır. Çekilmemiş haklar dahildir. Lider neti, ücretten kullanılan teminat çıkarılarak bulunur. Gas hariçtir. Diğer cüzdanlar eşleştirilmez.',
            )}
          </p>
        </details>
      </div>
    </section>
  )
}
