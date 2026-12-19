import { useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { previewOutcome } from '../../../../packages/shared/economy.ts'
import { t } from '../lib/i18n.ts'
import { units, signed, tone } from '../lib/format.ts'
import { Link } from '../lib/router.tsx'
import { ReturnControl } from '../components/Simulator.tsx'

const U = 1_000_000n
const terms = { total: 1000n * U, amount: 100n * U, collateral: 200n * U, lossBps: 2000n, feeBps: 2000n }

function Mechanism() {
  const [bps, setBps] = useState(-2000)
  const result = previewOutcome({ ...terms, returnBps: BigInt(bps) })
  const { claim, cover, gross, fee, net } = result
  // The scale is the larger of gross proceeds and principal. It visualizes the breakdown, never price history.
  const scale = Number(gross > terms.amount ? gross : terms.amount)
  const core = Number(gross < terms.amount ? gross : terms.amount) / scale
  const share = Number(claim) / scale
  const label =
    cover > 0n
      ? t('From collateral', 'Teminattan')
      : fee > 0n
        ? t('Performance fee', 'Performans ücreti')
        : t('Unchanged', 'Değişim yok')
  return (
    <section className="instrument" aria-label={t('Outcome simulator', 'Sonuç simülatörü')}>
      <div className="dial">
        <svg viewBox="0 0 400 400" aria-hidden="true">
          <circle cx="200" cy="200" r="192" fill="none" stroke="var(--line)" />
          {Array.from({ length: 120 }, (_, i) => {
            const f = (i + 0.5) / 120
            const color =
              f < core
                ? 'var(--dial)'
                : f < share
                  ? cover
                    ? 'var(--violet-300)'
                    : 'var(--profit)'
                  : fee
                    ? 'var(--warn)'
                    : 'var(--loss)'
            return (
              <line
                key={i}
                x1="200"
                x2="200"
                y1="20"
                y2={i % 5 === 0 ? 56 : 49}
                stroke={color}
                strokeWidth="4.2"
                transform={`rotate(${i * 3} 200 200)`}
              />
            )
          })}
          <circle cx="200" cy="200" r="136" fill="none" stroke="var(--line)" strokeDasharray="1 4" />
        </svg>
        <div className="mech-flow" aria-live="polite">
          <span>{t('From 100 tUSDC', '100 tUSDC yatırırsan')}</span>
          <strong className="num">{units(claim)}</strong>
          <span className={`change num ${tone(net)}`}>{signed(net)} tUSDC</span>
        </div>
      </div>
      <div className="dial-key">
        <span>{t('Simulation', 'Simülasyon')}</span>
        <span className="num">
          {label} <b className={cover ? 'vio' : 'muted'}>{signed(cover - fee)} tUSDC</b>
        </span>
      </div>
      <ReturnControl bps={bps} onChange={setBps} />
    </section>
  )
}

export function Home() {
  return (
    <div className="landing">
      <div className="intro">
        <h1>
          {t('Autonomous Trading.', 'Otonom işlemler.')}
          <span>{t('Shared Responsibility.', 'Ortak sorumluluk.')}</span>
        </h1>
        <p>
          {t(
            'Earn a share of profits. Back at least the same share of losses.',
            'Kârdan pay alıyorsan zararın da en az aynı oranını teminatınla karşıla.',
          )}
        </p>
        <div className="btn-row">
          <Link to="/create" className="btn btn-primary btn-lg">
            {t('Create an agent', 'Agent oluştur')}
            <ArrowUpRight aria-hidden />
          </Link>
          <Link to="/discover" className="btn btn-lg">
            {t('Explore pools', 'Havuzları keşfet')}
          </Link>
        </div>
        <details className="example">
          <summary>
            {t('How is the result calculated?', 'Sonuç nasıl hesaplanıyor?')}{' '}
            <ChevronDown size={16} aria-hidden />
          </summary>
          <p>
            {t(
              'In this simulation, the creator covers 20% of the pool’s loss, up to 200 tUSDC. With a 1,000 tUSDC pool, a 20% loss leaves you 80 plus 4 from collateral. The creator takes 20% of profit only. Principal is at risk.',
              'Bu örnekte lider, 1.000 tUSDC’lik havuzun zararının %20’sini en fazla 200 tUSDC’ye kadar karşılar. Havuz %20 kaybederse 80 tUSDC payına teminattan 4 eklenir. Kâr edersen yalnızca kârın %20’si lidere gider. Anapara garantisi yoktur.',
            )}
          </p>
        </details>
      </div>
      <Mechanism />
    </div>
  )
}
