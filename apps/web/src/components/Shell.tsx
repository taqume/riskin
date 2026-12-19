import { Theme, Wordmark } from './Theme.tsx'
import { BookOpen } from 'lucide-react'
import { t, setLanguage, useLanguage } from '../lib/i18n.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  CircleExclamationPoint,
  Compass,
  Droplets,
  ExternalLink,
  Layers,
  LoaderCircle,
  LogOut,
  Plus,
  UserRound,
  Wallet,
  X,
} from 'lucide-react'
import { useApp } from '../lib/app.tsx'
import { Link, useLocation } from '../lib/router.tsx'
import { CHAINS, short, units } from '../lib/format.ts'
import { Addr, Modal, Notice, TxLink } from './ui.tsx'

const NAV = [
  {
    to: '/discover',
    get label() {
      return t('Discover', 'Keşfet')
    },
    icon: Compass,
    match: ['/discover', '/pools'],
  },
  {
    to: '/create',
    get label() {
      return t('Create', 'Oluştur')
    },
    icon: Plus,
    match: ['/create'],
  },
  {
    to: '/agents',
    get label() {
      return t('My Agents', 'Agentlarım')
    },
    icon: Layers,
    match: ['/agents'],
  },
  {
    to: '/portfolio',
    get label() {
      return t('Portfolio', 'Portföy')
    },
    icon: Wallet,
    match: ['/portfolio'],
  },
  {
    to: '/profile',
    get label() {
      return t('My profile', 'Profilim')
    },
    icon: UserRound,
    match: ['/profile'],
  },
]

function NetworkBadge() {
  const { state, walletChain, account, loadError } = useApp()
  if (loadError && !state)
    return (
      <span className="pill" style={{ color: 'var(--loss)' }}>
        <span className="dot" />
        {t('Offline', 'Çevrimdışı')}
      </span>
    )
  if (!state)
    return (
      <span className="pill">
        <LoaderCircle className="spin" />
        {t('Connecting', 'Bağlanıyor')}
      </span>
    )
  const wrong = account && walletChain !== null && walletChain !== state.chainId
  const c = CHAINS[state.chainId]
  return (
    <span
      className="pill"
      title={`${t('Chain', 'Ağ')} ${state.chainId} · ${t('Block', 'Blok')} ${state.block}`}
      style={wrong ? { color: 'var(--loss)', borderColor: 'rgba(255,122,122,.4)' } : undefined}
    >
      <span
        className="dot"
        style={{ color: wrong ? 'var(--loss)' : state.chainId === 10143 ? 'var(--profit)' : 'var(--warn)' }}
      />
      <span className="hide-sm">
        {wrong
          ? `${t('Wrong network', 'Yanlış ağ')} (${walletChain})`
          : (c?.short ?? `${t('Chain', 'Ağ')} ${state.chainId}`)}
      </span>
      <span className="sr-only">{wrong ? t('Wallet on wrong network', 'Cüzdan yanlış ağda') : c?.name}</span>
    </span>
  )
}

function WalletButton() {
  const { account, connect, connecting, disconnect, state, writeBlock, runTx, walletChain } = useApp()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node))
        setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!account) {
    return (
      <button title={state ? CHAINS[state.chainId]?.name : undefined} type="button" className="btn btn-primary" onClick={() => void connect()} disabled={connecting}>
        {connecting ? <LoaderCircle className="spin" /> : <Wallet />}
        {connecting ? (
          t('Connecting', 'Bağlanıyor')
        ) : (
          <>
            <span className="hide-sm">{t('Connect wallet', 'Cüzdanı bağla')}</span>
            <span className="mobile-only">{t('Connect', 'Bağla')}</span>
          </>
        )}
      </button>
    )
  }
  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="num hide-sm">
          {state ? units(state.balance, 6, 2) : '—'} <span className="subtle">tUSDC</span>
        </span>
        <span className="mono">{short(account, 5, 4)}</span>
        <ChevronDown />
      </button>
      {open && (
        <div className="popover" role="dialog" aria-label={t('Wallet', 'Cüzdan')}>
          <div className="eyebrow">{t('Connected wallet', 'Bağlı cüzdan')}</div>
          <p className="subtle">{state?.liquidity ? t('Test assets · Uniswap V2 Core · RISKIN pair','Test varlıkları · Uniswap V2 Core · RISKIN çifti') : state?.amm ? t('Valueless test assets · RISKIN reserve prices','Parasal değeri olmayan test varlıkları · RISKIN rezerv fiyatları') : t('Test assets have no monetary value. Prices are controlled.', 'Test varlıklarının parasal değeri yoktur. Fiyatlar kontrollüdür.')}</p>
          <div style={{ margin: '6px 0 12px' }}>
            <Addr value={account} chainId={state?.chainId} full />
          </div>
          <dl className="kv">
            <div>
              <dt>{t('Wallet network', 'Cüzdan ağı')}</dt>
              <dd>
                {walletChain ? (CHAINS[walletChain]?.short ?? `${t('Chain', 'Ağ')} ${walletChain}`) : '—'}
              </dd>
            </div>
            <div>
              <dt>{t('Available test tUSDC', 'Kullanılabilir tUSDC')}</dt>
              <dd className="num">{state ? units(state.balance) : '—'}</dd>
            </div>
            <div>
              <dt>{t('Worker', 'İşlem servisi')}</dt>
              <dd>
                {state?.workerOnline ? (
                  <span className="profit">{t('● Online', '● Çalışıyor')}</span>
                ) : (
                  <span className="loss">{t('○ Offline', '○ Çevrimdışı')}</span>
                )}
              </dd>
            </div>
          </dl>
          <div className="stack" style={{ marginTop: 12, gap: 8 }}>
            <button
              type="button"
              className="btn btn-block"
              disabled={!!writeBlock}
              onClick={() => {
                setOpen(false)
                void runTx(t('Get test tUSDC', 'Test tUSDC al'), [
                  {
                    label: t('Mint 2,000 test tUSDC', '2.000 test tUSDC oluştur'),
                    detail: t('Test asset with no monetary value', 'Parasal değeri olmayan test varlığı'),
                    kind: 'action',
                    command: { kind: 'faucet' },
                  },
                ])
              }}
            >
              <Droplets /> {t('Get 2,000 test tUSDC', '2.000 test tUSDC al')}
            </button>
            {state?.chainId === 10143 && (
              <a
                className="btn btn-ghost btn-block"
                href="https://faucet.monad.xyz/"
                target="_blank"
                rel="noreferrer"
              >
                {t('Test MON for gas', 'İşlem ücreti için test MON al')} <ExternalLink />
              </a>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-block"
              onClick={() => {
                setOpen(false)
                disconnect()
              }}
            >
              <LogOut /> {t('Disconnect view', 'Bağlantıyı kes')}
            </button>
            <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(
                'Disconnecting this view does not revoke agent permissions. Use Revoke on My Agents for that.',
                'Bağlantıyı kesmek yetkileri kaldırmaz. Yetkileri Agentlarım ekranından kaldırabilirsin.',
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export function TxDialog() {
  const { tx, closeTx, state } = useApp()
  const open = !!tx
  const done = tx?.done
  return (
    <Modal open={open} onClose={closeTx} title={tx?.title ?? ''} dismissable={!!done}>
      {tx && (
        <div className="stack">
          <div className="subtle">{state && CHAINS[state.chainId]?.short} · {t('Test assets only · Network gas applies','Test varlıkları · Ağ ücreti uygulanır')}</div>
          <ol className="steps">
            {tx.steps.map((s, i) => (
              <li key={i} data-s={s.status}>
                <span className="step-ico" aria-hidden>
                  {s.status === 'confirmed' ? (
                    <Check />
                  ) : s.status === 'failed' ? (
                    <X />
                  ) : s.status === 'signing' || s.status === 'submitted' ? (
                    <LoaderCircle className="spin" />
                  ) : (
                    i + 1
                  )}
                </span>
                <div>
                  <div className="step-title">
                    {s.label}{' '}
                    {s.kind === 'approve' && (
                      <span className="tag">
                        {t('Allowance only · no funds move', 'Yalnızca izin · para aktarılmaz')}
                      </span>
                    )}
                  </div>
                  <div className="step-meta">
                    <span>
                      {s.status === 'idle'
                        ? t('Waiting', 'Bekliyor')
                        : s.status === 'signing'
                          ? t('Awaiting signature in wallet', 'Cüzdan imzası bekleniyor')
                          : s.status === 'submitted'
                            ? t('Submitted · waiting for receipt', 'Gönderildi · makbuz bekleniyor')
                            : s.status === 'confirmed'
                              ? t('Receipt confirmed', 'Makbuz doğrulandı')
                              : t('Not completed', 'Tamamlanmadı')}
                    </span>
                    {s.hash && <TxLink hash={s.hash} chainId={state?.chainId} />}
                  </div>
                  {s.detail && <div className="step-meta">{s.detail}</div>}
                </div>
              </li>
            ))}
          </ol>
          {tx.error && (
            <Notice
              tone="loss"
              title={
                tx.steps.some((s) => s.status === 'submitted')
                  ? t('Receipt pending', 'Makbuz bekleniyor')
                  : t('Transaction stopped.', 'İşlem durdu.')
              }
            >
              {tx.error}
            </Notice>
          )}
          {done && !tx.error && (
            <Notice tone="info" title={t('Done.', 'Tamamlandı.')}>
              {t(
                'Receipts confirmed and balances re-read from chain.',
                'Makbuzlar doğrulandı ve bakiyeler güncellendi.',
              )}
            </Notice>
          )}
          {!done && (
            <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(
                'Keep this window open. Sending again is disabled while a transaction is pending.',
                'İşlem sonuçlanana kadar pencereyi açık tut.',
              )}
            </p>
          )}
          {done && (
            <button type="button" className="btn btn-primary btn-block" onClick={closeTx} autoFocus>
              {t('Close', 'Kapat')}
            </button>
          )}
        </div>
      )}
    </Modal>
  )
}

function Banners() {
  const { state, loadError, account, writeBlock, pending, notice, flash, refresh } = useApp()
  const [hiddenHash, hidePending] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const showWrite = !loadError && account && writeBlock && !/in progress|İşlem sürüyor/.test(writeBlock)
  return (
    <>
      {state && state.economyVersion !== 2 && (
        <div className="banner" data-tone="warn" role="status">
          {t(
            'Legacy deployment. New rounds and deposits require v2.',
            'Eski sözleşme. Yeni dönem ve katılım için v2 gerekli.',
          )}
        </div>
      )}
      {/* Without any snapshot the static showcase stays quiet; pages show their own empty states. */}
      {loadError && state && (
        <div className="banner" data-tone="loss" role="alert">
          <CircleExclamationPoint size={15} aria-hidden />{' '}
          {t(
            'Showing the last verified snapshot. Signing paused.',
            'Son doğrulanan kayıt gösteriliyor. İmzalar geçici olarak kapalı.',
          )}
          {' '}{loadError}
          <button type="button" className="btn btn-ghost btn-sm" disabled={retrying}
            onClick={async () => {
              setRetrying(true)
              try { await refresh() } finally { setRetrying(false) }
            }}>
            {retrying ? t('Refreshing…', 'Yenileniyor…') : t('Refresh data', 'Verileri yenile')}
          </button>
        </div>
      )}
      {showWrite && (
        <div className="banner" data-tone="warn" role="status">
          <CircleExclamationPoint size={15} aria-hidden /> {writeBlock}{' '}
          {t('All signing actions are disabled.', 'İmza işlemleri kapalı.')}
        </div>
      )}
      {pending && (pending.hash !== hiddenHash || !!account) && pending.chainId === state?.chainId && (!account || !pending.owner || pending.owner === account) && (
        <div className="banner" data-tone="info">
          {t(
            'Transaction status unconfirmed.',
            'Önceki işlemin sonucu henüz doğrulanamadı.',
          )}{' '}
          {account && pending.owner === account ?
            <TxLink hash={pending.hash} chainId={pending.chainId} label={pending.label} /> :
            t('Reconnect the sending wallet to check it.', 'Kontrol için işlemi gönderen cüzdanı bağla.')}
          {!account && <button type="button" className="btn btn-ghost btn-sm" onClick={() => hidePending(pending.hash)}>
            {t('Dismiss', 'Gizle')}
          </button>}
        </div>
      )}
      {notice && (
        <div className="banner" data-tone="info" role="status">
          {notice}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => flash('')}>
            {t('Dismiss', 'Gizle')}
          </button>
        </div>
      )}
    </>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { account } = useApp()
  const items=account?NAV:[...NAV.slice(0,2),{to:'/#how',label:t('How it works','Nasıl çalışır?'),icon:BookOpen,match:[]}]
  const lang = useLanguage()
  const { path } = useLocation()
  const active = (m: string[]) =>
    m.some(
      (p) => path === p || path.startsWith(p + '/') || (p === '/profile' && path.startsWith('/profiles')),
    )
  return (
    <>
      <a href="#main" className="sr-only" style={{ position: 'absolute' }}>
        {t('Skip to content', 'İçeriğe geç')}
      </a>
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand" aria-label={t('RISKIN home', 'RISKIN ana sayfa')}>
            <Wordmark/>
          </Link>
          <nav className="nav" aria-label={t('Primary', 'Ana menü')}>
            {items.map((n) => (
              <Link key={n.to} to={n.to} aria-current={active(n.match) ? 'page' : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="topbar-right">
            {account && <NetworkBadge />}<Theme/>
            <div className="languages" role="group" aria-label={t('Language', 'Dil')}>
              {(['tr', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  lang={code}
                  aria-label={code === 'tr' ? 'Türkçe' : 'English'}
                  title={code === 'tr' ? 'Türkçe' : 'English'}
                  aria-pressed={lang === code}
                  onClick={() => setLanguage(code)}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
            <WalletButton key={account??"guest"}/>
          </div>
        </div>
      </header>
      <Banners />
      <main id="main">{children}</main>
      <footer className="foot">
        <div className="in">
          <Wordmark/>
          <Link to="/#how">{t('How it works', 'Nasıl çalışır?')}</Link>
          <Link to="/discover">{t('Explore pools','Havuzları keşfet')}</Link>
          <a href="https://testnet.monadscan.com" target="_blank" rel="noreferrer">Monadscan ↗</a>
          <button type="button" className="btn btn-ghost btn-sm" onClick={()=>setLanguage(lang==='tr'?'en':'tr')}>{lang==='tr'?'EN · English':'TR · Türkçe'}</button>
        </div>
      </footer>
      <nav style={{gridTemplateColumns:"repeat("+items.length+",1fr)"}} className="bottom-nav" aria-label={t('Primary mobile', 'Mobil menü')}>
        {items.map((n) => (
          <Link key={n.to} to={n.to} aria-current={active(n.match) ? 'page' : undefined}>
            <n.icon aria-hidden />
            {n.label}
          </Link>
        ))}
      </nav>
      <TxDialog />
    </>
  )
}
