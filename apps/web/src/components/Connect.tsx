import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, KeyRound } from 'lucide-react'
import type { Vault } from '../../../../packages/shared/types.ts'
import {
  accessStatus,
  kindLabel,
  kindOf,
  manage,
  type AgentAccessStatus,
  type Evidence,
  type ManageAction,
  milestones,
} from '../lib/agents.ts'
import { friendlyError, useApp } from '../lib/app.tsx'
import { dateTime } from '../lib/format.ts'
import { t } from '../lib/i18n.ts'
import { same } from '../lib/pool.ts'
import { Notice, Status } from './ui.tsx'

/* ---------- Market terms of the project-run shared AMM (P0.5 vaults) ---------- */
export function AmmTerms() {
  return (
    <dl className="kv">
      <div>
        <dt>{t('Market', 'Piyasa')}</dt>
        <dd>{t('RISKIN shared AMM · tMON/tUSDC', 'RISKIN ortak AMM · tMON/tUSDC')}</dd>
      </div>
      <div>
        <dt>{t('Swap fee', 'Takas ücreti')}</dt>
        <dd className="num">{t('0.30%', '%0,30')}</dd>
      </div>
      <div>
        <dt>{t('Largest trade', 'En büyük işlem')}</dt>
        <dd className="num">{t('1% of pool reserve', 'Havuz rezervinin %1’i')}</dd>
      </div>
      <div>
        <dt>{t('tMON held per vault', 'Kasa başına tMON')}</dt>
        <dd className="num">{t('at most 9,000', 'en çok 9.000')}</dd>
      </div>
      <div>
        <dt>{t('Trading corridor', 'İşlem koridoru')}</dt>
        <dd className="num">{t('1.00–1.05 tUSDC per tMON spot', 'Spot 1,00–1,05 tUSDC / tMON')}</dd>
      </div>
    </dl>
  )
}

export function AmmNote() {
  return (
    <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
      {t(
        'Reserve-priced test market with project-provided liquidity. Not an external DEX and not the real MON price.',
        'Proje tarafından sağlanan likiditeyle rezerv fiyatlı test piyasası. Harici bir DEX değildir, gerçek MON fiyatını göstermez.',
      )}
    </p>
  )
}

export function Milestones({ connected, e }: { connected: boolean; e: Evidence }) {
  return (
    <ul className="milestones" aria-label={t('Verified milestones', 'Doğrulanan aşamalar')}>
      {milestones({ connected }, e).map((m) => (
        <li key={m.id} data-on={m.on || undefined}>
          {m.on ? <Check size={12} aria-hidden /> : <span aria-hidden>·</span>}
          {m.label}
          <span className="sr-only">{m.on ? t(' · yes', ' · evet') : t(' · not yet', ' · henüz değil')}</span>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Owner panel: publication and external credentials ---------- */
export function AgentAccess({ v }: { v: Vault }) {
  const { account } = useApp()
  if (!same(v.owner, account)) return null
  // Remount per wallet so a revealed credential never survives an account switch.
  return <Access key={account + v.address} v={v} />
}

function Access({ v }: { v: Vault }) {
  const { account, writeBlock } = useApp()
  const kind = kindOf(v)
  const external = kind !== 'riskin-ai'
  const [status, setStatus] = useState<AgentAccessStatus | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [busy, setBusy] = useState<ManageAction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [token, setToken] = useState<{ value: string; expiresAt?: number } | null>(null)
  const [copied, setCopied] = useState(false)
  const [description, setDescription] = useState('')
  const canSign = !writeBlock

  const load = useCallback(async () => {
    try {
      setStatus(await accessStatus(v.address))
      setLoadErr(null)
    } catch (e) {
      setLoadErr(friendlyError(e))
    }
  }, [v.address])
  useEffect(() => {
    void load()
    // Heartbeat status changes without a page reload; poll only while visible.
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') void load()
    }, 30000)
    return () => clearInterval(id)
  }, [load])

  const run = async (action: ManageAction) => {
    if (!account || busy || !canSign) return
    setToken(null)
    setBusy(action)
    setError(null)
    try {
      const r = await manage(
        v.address,
        account,
        action,
        kind,
        action === 'publish' ? description.trim() : undefined,
      )
      if (action === 'rotate' && r.token) setToken({ value: r.token, expiresAt: r.expiresAt })
      if (action === 'revoke') setToken(null)
      await load()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(null)
    }
  }
  const copy = async () => {
    if (!token) return
    try {
      await navigator.clipboard.writeText(token.value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* Clipboard blocked: the field stays selectable. */
    }
  }

  const expired = !!status?.expiresAt && status.expiresAt * 1000 < Date.now()
  const conn = !status
    ? null
    : !status.registered
      ? { tone: '' as const, label: t('No credential', 'Kimlik bilgisi yok') }
      : expired
        ? { tone: 'warn' as const, label: t('Credential expired', 'Kimlik bilgisinin süresi doldu') }
        : status.connected
          ? { tone: 'profit' as const, label: t('Connected', 'Bağlı') }
          : { tone: 'warn' as const, label: t('Offline', 'Çevrimdışı') }

  return (
    <section className="panel panel-pad stack" aria-labelledby={`access-${v.address}`}>
      <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <h2 id={`access-${v.address}`} style={{ fontSize: 'var(--fs-md)' }}>
          {external ? t('Agent connection', 'Agent bağlantısı') : t('Public listing', 'Herkese açık liste')}
        </h2>
        <span className="tag">{kindLabel(kind)}</span>
      </div>
      {loadErr && <Notice tone="warn">{loadErr}</Notice>}
      {!canSign && (
        <Notice tone="info">
          {t(
            'Check wallet connection and pending actions before signing.',
            'İmzalamadan önce cüzdan bağlantısını ve bekleyen işlemleri kontrol et.',
          )}
        </Notice>
      )}

      {external && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="row" style={{ gap: 8 }}>
            {conn ? <Status tone={conn.tone}>{conn.label}</Status> : <span className="subtle">…</span>}
            {status?.expiresAt && (
              <span className="subtle num" style={{ fontSize: 'var(--fs-xs)' }}>
                {expired ? t('Expired', 'Bitti') : t('Expires', 'Bitiş')} {dateTime(status.expiresAt)}
              </span>
            )}
          </div>
          <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
            {t(
              'Your program submits BUY, SELL or WAIT decisions with this credential. It cannot withdraw, change limits or send raw transactions. Going offline does not cancel a submitted decision.',
              'Programın bu kimlik bilgisiyle AL, SAT veya BEKLE kararı gönderir. Çekim yapamaz, sınır değiştiremez, ham işlem gönderemez. Bağlantının kesilmesi gönderilmiş kararı iptal etmez.',
            )}
          </p>
          {token && (
            <div className="stack" style={{ gap: 6 }} role="status">
              <Notice tone="warn" title={t('Shown once.', 'Yalnız bir kez gösterilir.')}>
                {t(
                  'Copy it into your agent’s environment now. It will not be shown again; rotate to get a new one.',
                  'Şimdi agentının ortam değişkenine kopyala. Tekrar gösterilmez; yenisi için yenile.',
                )}
              </Notice>
              <div className="input-wrap">
                <input
                  readOnly
                  type="password"
                  className="mono"
                  value={token.value}
                  aria-label={t('Agent credential', 'Agent kimlik bilgisi')}
                  onFocus={(e) => e.currentTarget.select()}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => void copy()}
                  aria-label={
                    copied ? t('Copied', 'Kopyalandı') : t('Copy credential', 'Kimlik bilgisini kopyala')
                  }
                >
                  {copied ? <Check /> : <Copy />}
                </button>
              </div>
              {token.expiresAt && (
                <span className="subtle num" style={{ fontSize: 'var(--fs-xs)' }}>
                  {t('Valid until', 'Geçerlilik')} {dateTime(token.expiresAt)}
                </span>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setToken(null)}>
                {t('I saved it · hide', 'Kaydettim · gizle')}
              </button>
            </div>
          )}
          <div className="grid-2" style={{ gap: 8 }}>
            <button
              className="btn"
              disabled={!account || !canSign || !!busy}
              onClick={() => void run('rotate')}
            >
              <KeyRound />{' '}
              {busy === 'rotate'
                ? t('Sign in wallet…', 'Cüzdanda imzala…')
                : status?.registered
                  ? t('Rotate credential', 'Yenile')
                  : t('Issue credential', 'Kimlik bilgisi al')}
            </button>
            <button
              className="btn btn-danger"
              disabled={!account || !canSign || !!busy || !status?.registered}
              onClick={() => void run('revoke')}
            >
              {busy === 'revoke'
                ? t('Sign in wallet…', 'Cüzdanda imzala…')
                : t('Revoke credential', 'Kimlik bilgisini iptal et')}
            </button>
          </div>
          <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
            {t(
              'Revoking the credential stops new API decisions. On-chain executor authority is separate: pause or revoke it in Controls.',
              'Kimlik bilgisini iptal etmek yeni API kararlarını durdurur. Zincirdeki işlem yetkisi ayrıdır; Yönetim bölümünden durdur.',
            )}
          </p>
          <hr className="divider" style={{ margin: '4px 0' }} />
        </div>
      )}

      <div className="stack" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          {status ? (
            <Status tone={status.public ? 'brand' : ''}>
              {status.public ? t('Listed in Discover', 'Keşfet’te listelenir') : t('Private', 'Gizli')}
            </Status>
          ) : (
            <span className="subtle">…</span>
          )}
        </div>
        {!status?.public && (
          <>
            <label className="field">
              <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
                {t('Public description', 'Herkese açık açıklama')}{' '}
                <span className="subtle" style={{ fontWeight: 500 }}>
                  {description.length}/280
                </span>
              </span>
              <div className="input-wrap">
                <textarea
                  value={description}
                  maxLength={280}
                  rows={3}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t(
                    'What the agent does, in one or two sentences.',
                    'Agentın ne yaptığını bir iki cümleyle yaz.',
                  )}
                />
              </div>
            </label>
            <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(
                'Shows name, type, version, this text and verified on-chain counts. Your strategy text and credentials stay private.',
                'Ad, tür, sürüm, bu metin ve zincirde doğrulanan sayılar görünür. Strateji metnin ve kimlik bilgilerin gizli kalır.',
              )}
            </p>
          </>
        )}
        <button
          className={status?.public ? 'btn' : 'btn btn-primary'}
          disabled={
            !account || !canSign || !!busy || !status || (!status.public && description.trim().length < 5)
          }
          onClick={() => void run(status?.public ? 'unpublish' : 'publish')}
        >
          {busy === 'publish' || busy === 'unpublish'
            ? t('Sign in wallet…', 'Cüzdanda imzala…')
            : status?.public
              ? t('Remove from Discover', 'Keşfet’ten kaldır')
              : t('List in Discover', 'Keşfet’te listele')}
        </button>
      </div>
      {error && <Notice tone="loss">{error}</Notice>}
      <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
        {t('Signing a message moves no funds and costs no gas.', 'Mesaj imzası fon taşımaz, gas harcamaz.')}
      </p>
    </section>
  )
}
