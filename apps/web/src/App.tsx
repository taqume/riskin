import { t, useLanguage } from './lib/i18n.ts'
import { useEffect } from 'react'
import { AppProvider, useApp } from './lib/app.tsx'
import { Link, match, navigate, useLocation } from './lib/router.tsx'
import { Shell } from './components/Shell.tsx'
import { Empty } from './components/ui.tsx'
import { Home } from './pages/Home.tsx'
import { Discover } from './pages/Discover.tsx'
import { PoolPage } from './pages/Pool.tsx'
import { Studio } from './pages/Studio.tsx'
import { Agents, AgentPage } from './pages/Agents.tsx'
import { PublishPage } from './pages/Publish.tsx'
import { Portfolio } from './pages/Portfolio.tsx'
import { Profile } from './pages/Profile.tsx'

const TITLES: [string, string, string][] = [
  ['/discover', 'Discover', 'Keşfet'],
  ['/create', 'Agent Studio', 'Agent stüdyosu'],
  ['/agents', 'My Agents', 'Agentlarım'],
  ['/portfolio', 'Portfolio', 'Portföy'],
  ['/pools/new', 'Publish pool', 'Havuz yayınla'],
  ['/pools', 'Pool', 'Havuz'],
  ['/profile', 'Profile', 'Profil'],
]

function Redirect({ to }: { to: string }) {
  useEffect(() => navigate(to, { replace: true }), [to])
  return null
}

function Routes() {
  const lang = useLanguage()
  const { path, query } = useLocation()
  const { account,walletEpoch } = useApp()
  useEffect(() => {
    document.documentElement.lang = lang
    const title = TITLES.find(([p]) => path.startsWith(p))
    document.title = title
      ? `${t(title[1], title[2])} · RISKIN`
      : t(
          'RISKIN · AI trades. Creators share risk.',
          'RISKIN · Agent işlem yapar. Lider riski paylaşır.',
        )
  }, [path, lang])

  useEffect(()=>{if(path==='/' && location.hash==='#how') document.getElementById('how')?.scrollIntoView()},[path])
  if (path === '/' || path === '') return <Home />
  if (path === '/discover') return <Discover />
  if (path === '/create') return <Studio key={walletEpoch} />
  if (path === '/agents') return <Agents />
  if (path === '/portfolio') return <Portfolio />
  if (path === '/pools/new')
    return <PublishPage key={query.get('from') + String(account)} from={query.get('from')} />
  if (path === '/profile')
    return account ? <Redirect to={`/profiles/${account}`} /> : <Profile address={null} />
  let m: Record<string, string> | null
  if ((m = match('/profiles/:address', path))) return <Profile address={m.address} />
  if ((m = match('/agents/:id', path))) return <AgentPage key={m.id + String(account)} id={m.id} />
  if ((m = match('/pools/:id/live', path))) return <PoolPage key={path + account} id={m.id} tab="live" />
  if ((m = match('/pools/:id/settlement', path)))
    return <PoolPage key={path + account} id={m.id} tab="settlement" />
  if ((m = match('/pools/:id', path))) return <PoolPage key={path + account} id={m.id} tab="overview" />
  return (
    <div className="panel">
      <Empty
        title={t('Page not found', 'Sayfa bulunamadı')}
        actions={
          <Link to="/" className="btn">
            {t('Go home', 'Ana sayfa')}
          </Link>
        }
      >
        {t('Check the address.', 'Adresi kontrol et.')}
      </Empty>
    </div>
  )
}

export function App() {
  useLanguage()
  return (
    <AppProvider>
      <Shell>
        <Routes />
      </Shell>
    </AppProvider>
  )
}
