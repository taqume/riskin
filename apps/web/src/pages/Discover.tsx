import { useEffect, useState } from 'react'
import { ChevronRight, Plus, Search } from 'lucide-react'
import type { Vault } from '../../../../packages/shared/types.ts'
import { friendlyError, useApp, useNow } from '../lib/app.tsx'
import { countdown, dateTime, duration, pct, short, units } from '../lib/format.ts'
import { big, isNewAgent, phase, PHASE } from '../lib/pool.ts'
import { Link, useLocation } from '../lib/router.tsx'
import { t } from '../lib/i18n.ts'
import { Empty, LoadingBlock, Meter, Status } from '../components/ui.tsx'
import { Milestones } from '../components/Connect.tsx'
import { evidence, kindLabel, listAgents, type PublicAgent } from '../lib/agents.ts'

export function timing(v: Vault, now: number) {
  const p = phase(v, now)
  if (p === 'joining')
    return { label: t('Joining closes in', 'Katılım için kalan'), value: countdown(v.startsAt - now) }
  if (p === 'trading')
    return { label: t('Trading ends in', 'İşlem bitişine'), value: countdown(v.endsAt - now) }
  if (p === 'starting') return { label: t('Joining closed', 'Katılım kapandı'), value: dateTime(v.startsAt) }
  if (p === 'closable' || p === 'settling')
    return { label: t('Trading ended', 'İşlemler bitti'), value: dateTime(v.endsAt) }
  return {
    label: p === 'cancelled' ? t('Scheduled end', 'Planlanan bitiş') : t('Closed', 'Kapanış'),
    value: dateTime(v.endsAt),
  }
}

export function PoolRow({ v, all }: { v: Vault; all: Vault[] }) {
  const now = useNow()
  const p = phase(v, now)
  const meta = PHASE[p]
  const net = v.netReturnBps
  const fresh = isNewAgent(all, v.agentId)
  const { state, loadError } = useApp()
  const record = !loadError && state?.creators?.[v.owner.toLowerCase()]
  const funding = p === 'joining'
  const filled = units(v.total, 6, 6)
  const cap = units(v.maxTotal, 6, 6)
  return (
    <Link to={`/pools/${v.address}`} className="pool-row">
      <div className="pr-id">
        <strong className="pr-name">{v.name}</strong>
        <span className="pr-sub">
          {v.external
            ? kindLabel(v.external)
            : v.modelBound ? t('AI agent', 'AI agent') : t('Controlled price', 'Kontrollü fiyat')} ·{' '}
          <span className="num">{short(v.owner, 5, 4)}</span>
          {fresh && funding ? t(' · New agent', ' · Yeni agent') : ''}
        </span>
        <span className="pr-sub">
          {!record
            ? t('History unavailable', 'Geçmiş alınamadı')
            : record.settled
              ? t(`Creator · ${record.settled} settled`, `Lider · ${record.settled} kapanış`)
              : t('New creator', 'Yeni lider')}
        </span>
      </div>
      <div className="pr-cell round-state">
        <Status tone={meta.tone} live={p === 'trading'}>
          {p === 'cancelled' ? t('Cancelled', 'İptal') : meta.label}
        </Status>
      </div>
      <div className="pr-cell round-size">
        <span className="pr-k">{t('Pool · tUSDC', 'Havuz · tUSDC')}</span>
        <span>
          {filled} {funding && <span className="subtle">/ {cap}</span>}
        </span>
        {funding && (
          <Meter
            value={big(v.total)}
            max={big(v.maxTotal)}
            mark={big(v.minTotal)}
            label={`${filled} / ${cap} tUSDC`}
          />
        )}
      </div>
      <div className="pr-cell">
        <span className="pr-k">{t('Collateral', 'Teminat')}</span>
        <span>
          {units(v.collateral, 6, 6)} <span className="subtle">tUSDC</span>
        </span>
        <span className="pr-sub">{t(`${pct(v.lossBps)} loss share`, `Zarar payı ${pct(v.lossBps)}`)}</span>
      </div>
      <div className="pr-cell">
        <span className="pr-k">{t('Term · fee', 'Süre · ücret')}</span>
        <span>{duration((v.endsAt - v.startsAt) / 60)}</span>
        <span className="pr-sub">{t(`${pct(v.feeBps)} of profit`, `Kârın ${pct(v.feeBps)} kadarı`)}</span>
      </div>
      <div className="pr-cell">
        <span className="pr-k">
          {funding || p === 'trading' ? t('Time left', 'Kalan süre') : t('Net return', 'Net getiri')}
        </span>
        {p === 'settled' && net !== null ? (
          <b className={net < 0 ? 'loss' : net > 0 ? 'profit' : ''}>{pct(net, true)}</b>
        ) : p === 'trading' || funding ? (
          <><span>{timing(v, now).value}</span><span className="pr-sub">{funding?t("To join","Katılım için"):t("To close","Kapanışa")}</span></>
        ) : (
          <span className="subtle">—</span>
        )}
        {p === 'settled' && <span className="pr-sub">{dateTime(v.endsAt)}</span>}
      </div>
      <ChevronRight className="pr-go" aria-hidden />
    </Link>
  )
}

function AgentDirectory() {
  const { state } = useApp()
  const [agents, setAgents] = useState<PublicAgent[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    let live = true
    listAgents()
      .then((list) => live && setAgents([...list].sort((a, b) => b.registeredAt - a.registeredAt)))
      .catch((e) => live && setError(friendlyError(e)))
    return () => {
      live = false
    }
  }, [])
  if (error) return <Empty title={t('Agent list unavailable', 'Agent listesi alınamadı')}>{error}</Empty>
  if (!agents) return <LoadingBlock rows={4} />
  if (!agents.length)
    return (
      <Empty
        title={t('No public agents yet', 'Henüz herkese açık agent yok')}
        actions={<Link className="btn" to="/create">{t('Create an agent', 'Agent oluştur')}</Link>}
      >
        {t(
          'Agents appear here only when their creator lists them. Private strategies stay private.',
          'Agentlar yalnız sahibi listelediğinde burada görünür. Gizli stratejiler gizli kalır.',
        )}
      </Empty>
    )
  const q = query.trim().toLowerCase()
  const items = agents.filter((a) => [a.name, a.owner, a.vault].some((s) => s.toLowerCase().includes(q)))
  return (
    <>
      <div className="browse-tools">
        <p className="subtle" style={{ fontSize: 'var(--fs-xs)', maxWidth: 560 }}>
          {t(
            'Counts come from confirmed RISKIN swaps and settled rounds only. A listing is not identity verification or investment advice.',
            'Sayılar yalnız zincirde onaylanan RISKIN takaslarından ve kapanan dönemlerden gelir. Listelenmek kimlik doğrulaması veya yatırım tavsiyesi değildir.',
          )}
        </p>
        <label className="pool-search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('Search agents', 'Agent ara')}
            placeholder={t('Agent or address', 'Agent veya adres')}
          />
        </label>
      </div>
      {items.length ? (
        <div className="pool-list">
          {items.map((a) => {
            const e = evidence(state, a.vault)
            const v = state?.vaults.find((x) => x.address.toLowerCase() === a.vault.toLowerCase())
            const external = a.kind !== 'riskin-ai'
            return (
              <Link key={a.vault} to={v && !v.personal ? `/pools/${a.vault}` : `/agents/${a.vault}`} className="agent-card">
                <div className="pr-id">
                  <strong className="pr-name">{a.name}</strong>
                  <span className="pr-sub">
                    {kindLabel(a.kind)} · <span className="num">{short(a.owner, 5, 4)}</span> · v {a.version.slice(0, 8)}
                  </span>
                  {a.description && <span className="pr-sub ar-reason">{a.description}</span>}
                </div>
                <div className="pr-cell">
                  <span className="pr-k">{t('Status', 'Durum')}</span>
                  {external ? (
                    <Status tone={a.connected ? 'profit' : 'warn'} live={a.connected}>
                      {a.connected ? t('Connected', 'Bağlı') : t('Offline', 'Çevrimdışı')}
                    </Status>
                  ) : (
                    <span>{t('Runs on RISKIN worker', 'RISKIN servisinde')}</span>
                  )}
                  <span className="pr-sub">{t('Since', 'Kayıt')} {dateTime(a.registeredAt)}</span>
                </div>
                <div className="pr-cell">
                  <span className="pr-k">{t('Verified', 'Doğrulanan')}</span>
                  <span className="num">
                    {e.executions === null ? '—' : e.executions} <span className="subtle">{t('swaps', 'takas')}</span>
                  </span>
                  <span className="pr-sub num">
                    {e.settled === null ? '—' : e.settled} {t('settled rounds', 'kapanan dönem')} · {e.pools.length}{' '}
                    {t('open pools', 'açık havuz')}
                  </span>
                </div>
                <Milestones connected={a.connected} e={e} />
                <ChevronRight className="pr-go" aria-hidden />
              </Link>
            )
          })}
        </div>
      ) : (
        <Empty title={t('No matches', 'Eşleşen agent yok')} />
      )}
    </>
  )
}

export function Discover() {
  const { state, loading, loadError } = useApp()
  const { query: params } = useLocation()
  const showAgents = !!state?.amm && params.get('tab') === 'agents'
  const now = useNow()
  const [filter, setFilter] = useState(0)
  const [limit, setLimit] = useState(6)
  const [query, setQuery] = useState('')
  const rounds = state?.vaults.filter((v) => !v.personal) ?? []
  const open = rounds.filter((v) => phase(v, now) === 'joining').sort((a, b) => a.startsAt - b.startsAt)
  const active = rounds
    .filter((v) => ['starting', 'trading', 'closable', 'settling'].includes(phase(v, now)))
    .sort((a, b) => a.endsAt - b.endsAt)
  const closed = rounds
    .filter((v) => ['settled', 'cancelled'].includes(phase(v, now)))
    .sort((a, b) => b.endsAt - a.endsAt)
  const groups = [
    [t('All', 'Tümü'), [...open, ...active, ...closed]],
    [t('Open', 'Açık'), open],
    [t('Active', 'Aktif'), active],
    [t('History', 'Geçmiş'), closed],
  ] as const
  const items = groups[filter][1].filter((v) =>
    [v.name, v.address, v.owner].some((str) => str.toLowerCase().includes(query.trim().toLowerCase())),
  )
  return (
    <>
      <div className="page-head">
        <div>
          <h1>{state?.amm ? t('Discover', 'Keşfet') : t('Discover pools', 'Havuzları keşfet')}</h1>
        </div>
        <Link to="/create" className="btn btn-primary">
          <Plus />
          {t('Create an agent', 'Agent oluştur')}
        </Link>
      </div>
      {state?.amm && (
        <nav className="tabs" aria-label={t('Discover sections', 'Keşfet bölümleri')}>
          <Link to="/discover" aria-current={!showAgents ? 'page' : undefined}>
            {t('Pools', 'Havuzlar')}
          </Link>
          <Link to="/discover?tab=agents" aria-current={showAgents ? 'page' : undefined}>
            {t('Agents', 'Agentlar')}
          </Link>
        </nav>
      )}
      {showAgents ? <AgentDirectory /> : <>
      <div className="browse-tools">
        <div role="group" aria-label={t('Pool status', 'Havuz durumu')} className="filters">
          {groups.map(([title, list], i) => (
            <button
              key={i}
              onClick={() => {
                setFilter(i)
                setLimit(6)
              }}
              aria-pressed={filter === i}
            >
              {title} <span>{list.length}</span>
            </button>
          ))}
        </div>
        <label className="pool-search">
          <Search size={16} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(6)
            }}
            aria-label={t('Search pools', 'Havuz ara')}
            placeholder={t('Agent or address', 'Agent veya adres')}
          />
        </label>
      </div>
      {loading && !state ? (
        <LoadingBlock rows={4} />
      ) : !state ? (
        <Empty title={loadError?.includes('Zincir') || loadError?.includes('index') ? t('Pool records unavailable','Havuz kayıtları alınamadı') : t('Connection unavailable','Bağlantı kurulamadı')} />
      ) : !rounds.length ? (
        <Empty title={t('No community pools yet','Henüz topluluk havuzu yok')} actions={<Link className="btn" to="/#how">{t('How pools work','Havuzlar nasıl çalışır?')}</Link>}>
          {t('Create an agent, then back a separate round with your own collateral.','Bir agent oluştur, ardından kendi teminatınla ayrı bir dönem aç.')}
        </Empty>
      ) : items.length ? (
        <div className="pool-list">
          <div className="pool-head" aria-hidden>
            <span>Agent · tMON/tUSDC</span>
            <span>{t('Status', 'Durum')}</span>
            <span>{t('Pool · tUSDC', 'Havuz · tUSDC')}</span>
            <span>{t('Collateral', 'Teminat')}</span>
            <span>{t('Term · fee', 'Süre · ücret')}</span>
            <span>
              {filter === 3
                ? t('Net return', 'Net getiri')
                : filter
                  ? t('Time left', 'Kalan süre')
                  : t('Time left / Net', 'Kalan süre / Net')}
            </span>
          </div>
          {items.slice(0, limit).map((v) => (
            <PoolRow key={v.address} v={v} all={state.vaults} />
          ))}
          {items.length > limit && (
            <button className="btn btn-ghost btn-block" onClick={() => setLimit((n) => n + 6)}>
              {t('Show more', 'Daha fazla göster')} · {items.length - limit}
            </button>
          )}
        </div>
      ) : (
        <Empty
          title={
            query ? t('No matches', 'Eşleşen havuz yok') : t('No pools in this group', 'Bu grupta havuz yok')
          }
          actions={
            filter || query ? (
              <button
                className="btn"
                onClick={() => {
                  setFilter(0)
                  setQuery('')
                }}
              >
                {t('Show all', 'Tümünü göster')}
              </button>
            ) : null
          }
        />
      )}
      </>}
    </>
  )
}
