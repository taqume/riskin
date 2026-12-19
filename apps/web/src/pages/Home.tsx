import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { ArrowUpRight, Check, ChevronDown, Lock, X } from 'lucide-react'
import { minimumCollateral, previewOutcome } from '../../../../packages/shared/economy.ts'
import { t } from '../lib/i18n.ts'
import { pct, signed, tone, units } from '../lib/format.ts'
import { Link } from '../lib/router.tsx'
import { ReturnControl } from '../components/Simulator.tsx'
import './showcase.css'

const U = 1_000_000n
const B = 10_000n
/** One illustrative pool for the whole page: 1,000 tUSDC capacity, 200 collateral, 20% fee and 20% loss share. */
const terms = { total: 1000n * U, amount: 100n * U, collateral: 200n * U, lossBps: 2000n, feeBps: 2000n }
type Outcome = ReturnType<typeof previewOutcome>

const whole = (x: bigint) => units(x, 6, 0)
const share = (part: bigint, of: bigint) =>
  of > 0n && part > 0n ? `${Number((part * 10000n) / of) / 100}%` : '0%'
const cssVars = (v: Record<string, string | number>) => v as CSSProperties
const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Reveal sections once as they enter the viewport. Without JS motion every element stays visible. */
function useReveal(root: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const el = root.current
    if (!el || reducedMotion() || typeof IntersectionObserver === 'undefined') return
    el.dataset.motion = 'on'
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const node = entry.target as HTMLElement
          node.dataset.in = 'true'
          io.unobserve(node)
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    el.querySelectorAll('[data-reveal]').forEach((node) => io.observe(node))
    return () => {
      io.disconnect()
      delete el.dataset.motion
    }
  }, [root])
}

/* ------------------------------------------------------------------ A · Hero */

function Mechanism({ bps, onChange }: { bps: number; onChange: (b: number) => void }) {
  const result = previewOutcome({ ...terms, returnBps: BigInt(bps) })
  const { claim, cover, gross, fee, net } = result
  // The scale is the larger of gross proceeds and principal. It visualizes the breakdown, never price history.
  const scale = Number(gross > terms.amount ? gross : terms.amount)
  const core = Number(gross < terms.amount ? gross : terms.amount) / scale
  const part = Number(claim) / scale
  const creator =
    cover > 0n
      ? { label: t('Creator contribution', 'Lider katkısı'), value: signed(cover), cls: 'vio' }
      : fee > 0n
        ? { label: t('Creator performance fee', 'Lider performans ücreti'), value: signed(-fee), cls: '' }
        : {
            label: t('Creator contribution or fee', 'Lider katkısı veya ücreti'),
            value: units(0n),
            cls: 'subtle',
          }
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
                : f < part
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
        <span className="sc-sim-tag">{t('Simulation', 'Simülasyon')}</span>
        <span className="num">
          {t(
            `Pool ${whole(terms.total)} · fee ${pct(terms.feeBps)} · loss share ${pct(terms.lossBps)}`,
            `Havuz ${whole(terms.total)} · ücret ${pct(terms.feeBps)} · zarar payı ${pct(terms.lossBps)}`,
          )}
        </span>
      </div>
      <ReturnControl bps={bps} onChange={onChange} />
      <details className="example">
        <summary>
          {t('How is the result calculated?', 'Sonuç nasıl hesaplanıyor?')}{' '}
          <ChevronDown size={16} aria-hidden />
        </summary>
        <dl className="sc-breakdown" aria-label={t('Simulated result', 'Simülasyon sonucu')}>
          <div>
            <dt>{t('Example investment', 'Örnek yatırım')}</dt>
            <dd className="num">{units(terms.amount)}</dd>
          </div>
          <div>
            <dt>{t('Hypothetical pool return', 'Varsayımsal havuz getirisi')}</dt>
            <dd className={`num ${bps > 0 ? 'profit' : bps < 0 ? 'loss' : ''}`}>{pct(bps, true)}</dd>
          </div>
          <div>
            <dt>{creator.label}</dt>
            <dd className={`num ${creator.cls}`}>{creator.value}</dd>
          </div>
          <div className="sc-strong">
            <dt>{t('Final balance', 'Son bakiye')}</dt>
            <dd className="num">{units(claim)}</dd>
          </div>
          <div className="sc-strong">
            <dt>{t('Net result', 'Net sonuç')}</dt>
            <dd className={`num ${tone(net)}`}>{signed(net)}</dd>
          </div>
        </dl>

        <p>
          {t(
            'In this simulation, the creator covers 20% of the pool’s loss, up to 200 tUSDC. With a 1,000 tUSDC pool, a 20% loss leaves you 80 plus 4 from collateral. The creator takes 20% of profit only. Principal is at risk.',
            'Bu örnekte lider, 1.000 tUSDC’lik havuzun zararının %20’sini en fazla 200 tUSDC’ye kadar karşılar. Havuz %20 kaybederse 80 tUSDC payına teminattan 4 eklenir. Kâr edersen yalnızca kârın %20’si lidere gider. Anapara garantisi yoktur.',
          )}
        </p>
      </details>
    </section>
  )
}

function Hero({ bps, onChange }: { bps: number; onChange: (b: number) => void }) {
  return (
    <section className="landing sc-hero" aria-labelledby="sc-title">
      <div className="intro">
        <div className="sc-kicker">
          {t('Collateral-backed strategies on Monad', 'Monad’da teminatlı stratejiler')}
        </div>
        <h1 id="sc-title">
          {t('AI trades.', 'Agent işlem yapar.')}
          <span>{t('Creators share risk.', 'Lider riski paylaşır.')}</span>
        </h1>
        <p>
          {t(
            'Set the rules for your AI agent or join a pool where the creator locks collateral to cover a share of losses.',
            'Yapay zekâ agentına sınır koy. Ya da liderin zararın bir kısmını teminatıyla karşıladığı havuza katıl.',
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
      </div>
      <Mechanism bps={bps} onChange={onChange} />
      <a className="sc-cue" href="#how">
        {t('See how it works', 'Nasıl çalıştığını gör')}
        <ChevronDown aria-hidden />
      </a>
    </section>
  )
}

/* ------------------------------------------------------------------ B · Skin in the game */

const PRESETS = [-4000, -2000, 2000]

function ModelCard({
  riskin,
  sim,
  span,
  poolLoss,
}: {
  riskin: boolean
  sim: Outcome
  span: bigint
  poolLoss: bigint
}) {
  const amount = terms.amount
  const segments =
    sim.gross < amount
      ? [
          { k: 'kept', v: sim.gross, cls: 'seg-kept' },
          { k: 'cover', v: sim.cover, cls: 'seg-cover' },
          { k: 'loss', v: -sim.net, cls: 'seg-loss' },
        ]
      : [
          { k: 'kept', v: amount, cls: 'seg-kept' },
          { k: 'profit', v: sim.gross - amount - sim.fee, cls: 'seg-profit' },
          { k: 'fee', v: sim.fee, cls: 'seg-fee' },
        ]
  return (
    <article className="sc-model" data-model={riskin ? 'riskin' : 'plain'}>
      <h3>{riskin ? t('RISKIN · backed', 'Teminatlı · RISKIN') : t('No collateral', 'Teminatsız')}</h3>
      <div className="sc-model-total">
        <span>{t('Participant receives', 'Katılımcıya kalan')}</span>
        <strong className="num">
          {units(sim.claim)} <small>tUSDC</small>
        </strong>
        <span className={`num ${tone(sim.net)}`}>
          {signed(sim.net)} {t('net', 'net')}
        </span>
      </div>
      <div className="sc-bar" aria-hidden="true">
        {segments.map((s) => (
          <span key={s.k} className={s.cls} style={{ width: share(s.v > 0n ? s.v : 0n, span) }} />
        ))}
      </div>
      <dl className="sc-ledger">
        <div>
          <dt>{t('Trading result', 'İşlem sonucu')}</dt>
          <dd className="num">{units(sim.gross)}</dd>
        </div>
        <div>
          <dt>{t('Creator contribution', 'Lider katkısı')}</dt>
          <dd className={sim.cover > 0n ? 'num vio' : 'num subtle'}>
            {sim.cover > 0n ? signed(sim.cover) : units(0n)}
          </dd>
        </div>
        <div>
          <dt>
            {t('Performance fee', 'Performans ücreti')} ({pct(terms.feeBps)})
          </dt>
          <dd className={sim.fee > 0n ? 'num' : 'num subtle'}>
            {sim.fee > 0n ? signed(-sim.fee) : units(0n)}
          </dd>
        </div>
      </dl>
      {riskin ? (
        <div className="sc-coll">
          <div className="sc-coll-head">
            <span>
              <Lock aria-hidden /> {t('Creator collateral · whole pool', 'Lider teminatı · tüm havuz')}
            </span>
            <span className="num">
              {units(sim.lossPaid)} / {units(terms.collateral)}
            </span>
          </div>
          <div className="sc-coll-bar" aria-hidden="true">
            <span style={{ width: share(sim.lossPaid, terms.collateral) }} />
          </div>
          <p>
            {sim.lossPaid > 0n
              ? t(
                  `Pays ${pct(terms.lossBps)} of the pool’s ${units(poolLoss)} tUSDC loss. Your 100 of ${whole(terms.total)} tUSDC receives ${signed(sim.cover)}.`,
                  `Havuzun ${units(poolLoss)} tUSDC zararının ${pct(terms.lossBps)} kadarını öder. ${whole(terms.total)} tUSDC içindeki 100 tUSDC payına ${signed(sim.cover)} düşer.`,
                )
              : t(
                  'No trading loss to share. The full collateral returns to the creator at settlement.',
                  'Paylaşılacak işlem zararı yok. Teminatın tamamı kapanışta lidere döner.',
                )}
          </p>
        </div>
      ) : (
        <p className="sc-model-note">
          {t(
            'The creator earns from profits but has nothing at stake when the strategy loses.',
            'Lider kârdan kazanır, strateji kaybettiğinde ise hiçbir şey ortaya koymaz.',
          )}
        </p>
      )}
    </article>
  )
}

function SkinInTheGame({ bps, onChange }: { bps: number; onChange: (b: number) => void }) {
  const returnBps = BigInt(bps)
  const backed = previewOutcome({ ...terms, returnBps })
  const plain = previewOutcome({ ...terms, collateral: 0n, lossBps: 0n, returnBps })
  const span = backed.gross < terms.amount ? terms.amount : backed.gross
  const diff = backed.claim - plain.claim
  const required = minimumCollateral(terms.total, terms.lossBps)
  // Same pool value the shared formula uses: total × (1 + return).
  const value = (terms.total * (B + returnBps)) / B
  const poolLoss = terms.total > value ? terms.total - value : 0n
  return (
    <section id="how" className="sc-section" aria-labelledby="sc-skin-title">
      <header className="sc-head" data-reveal>
        <div className="eyebrow">{t('01 · Skin in the game', '01 · Ortak risk')}</div>
        <h2 id="sc-skin-title">
          {t('A share of profits means a share of losses.', 'Kâra ortak olan zarara da ortak.')}
        </h2>
        <p className="sc-lede">
          {t(
            '100 tUSDC invested. A 20% fee on profits requires at least 20% loss sharing on RISKIN.',
            '100 tUSDC yatırım. RISKIN’de kârdan %20 isteyen lider zararın en az %20’sini üstlenir.',
          )}
        </p>
      </header>

      <div className="sc-controls" data-reveal>
        <span className="status" data-tone="brand">
          <span className="dot" aria-hidden />
          {t('Illustrative example', 'Örnek senaryo')}
        </span>
        <div className="seg" role="group" aria-label={t('Pool return scenario', 'Havuz getirisi senaryosu')}>
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className="num"
              aria-pressed={bps === p}
              onClick={() => onChange(p)}
            >
              {pct(p, true)}
            </button>
          ))}
        </div>
        <span className="subtle sc-sync">
          {PRESETS.includes(bps)
            ? t('Linked to the simulator above', 'Yukarıdaki simülatörle bağlı')
            : t(
                `Linked to the simulator above · ${pct(bps, true)}`,
                `Yukarıdaki simülatörle bağlı · ${pct(bps, true)}`,
              )}
        </span>
      </div>

      <div className="sc-compare" data-reveal>
        <ModelCard riskin={false} sim={plain} span={span} poolLoss={poolLoss} />
        <ModelCard riskin sim={backed} span={span} poolLoss={poolLoss} />
      </div>

      <p className="sc-diff" aria-live="polite">
        {diff > 0n
          ? t(
              `With RISKIN the participant keeps ${signed(diff)} tUSDC more, paid automatically from the creator’s locked collateral.`,
              `RISKIN’de katılımcıya ${signed(diff)} tUSDC fazla kalır. Tutar liderin kilitli teminatından otomatik ödenir.`,
            )
          : bps > 0
            ? t(
                'In profit both models charge the same fee. The difference appears only when the pool loses.',
                'Kârda iki model aynı ücreti alır. Fark yalnızca havuz kaybettiğinde ortaya çıkar.',
              )
            : t(
                'No profit and no loss: there is nothing to share.',
                'Kâr da zarar da yok, paylaşılacak bir şey yok.',
              )}
      </p>

      <details className="extra">
        <summary>{t('Collateral limits and risks', 'Teminat sınırları ve riskler')}</summary>
        <div className="sc-rule">
          <p className="sc-rule-lead">
            {t(
              `On RISKIN, a creator who asks for ${pct(terms.feeBps)} of profits must lock collateral covering at least ${pct(terms.lossBps)} of realized trading losses, even at full pool capacity.`,
              `RISKIN’de kârın ${pct(terms.feeBps)} kadarını isteyen lider, havuz tamamen dolsa bile gerçekleşen işlem zararının en az ${pct(terms.lossBps)} kadarını karşılayacak teminatı kilitler.`,
            )}
          </p>
          <ul className="sc-facts">
            <li>
              <b>{t('Fee ≤ loss share', 'Ücret ≤ zarar payı')}</b>
              <span>
                {t(
                  'A pool whose fee is higher than its loss share cannot be published.',
                  'Ücreti zarar payından yüksek bir havuz yayınlanamaz.',
                )}
              </span>
            </li>
            <li>
              <b className="num">
                {whole(terms.total)} × {pct(terms.lossBps)} = {whole(required)} tUSDC
              </b>
              <span>
                {t(
                  'Minimum collateral, locked in the pool before anyone can join.',
                  'Asgari teminat. Kimse katılmadan önce havuzda kilitlenir.',
                )}
              </span>
            </li>
            <li>
              <b>{t('Limited protection', 'Sınırlı koruma')}</b>
              <span>
                {t(
                  'No principal guarantee. Contract, price-source and liquidity risks are not covered.',
                  'Anapara garantisi yok. Sözleşme, fiyat kaynağı ve likidite riskleri kapsam dışıdır.',
                )}
              </span>
            </li>
          </ul>
          <p className="sc-footnote">
            {t(
              'Illustrative comparison of two fee models. It does not describe any specific platform.',
              'İki ücret modelinin örnek karşılaştırmasıdır. Belirli bir platformu anlatmaz.',
            )}
          </p>
        </div>
      </details>
    </section>
  )
}

function CreateFigure() {
  const rules = [
    { k: t('Market', 'Piyasa'), v: 'tMON / tUSDC', src: t('From your text', 'Metninden'), tone: 'text' },
    {
      k: t('Max per trade', 'İşlem başı en çok'),
      v: '50 tUSDC',
      src: t('From your text', 'Metninden'),
      tone: 'text',
    },
    { k: t('Budget', 'Bütçe'), v: '200 tUSDC', src: t('Follow-up answer', 'Takip sorusu'), tone: 'ask' },
    {
      k: t('Permissions', 'İzinler'),
      v: t('Spot swaps on this pair only', 'Yalnız bu çiftte spot takas'),
      src: t('Enforced by contract', 'Sözleşme uygular'),
      tone: 'chain',
    },
    {
      k: t('Agent decides', 'Agent karar verir'),
      v: t('When and how much, within limits', 'Ne zaman ve ne kadar, sınırlar içinde'),
      src: t('AI discretion', 'Agent takdiri'),
      tone: 'ai',
    },
  ]
  return (
    <>
      <div className="fig-quote">
        <span className="fig-label">{t('Your strategy', 'Stratejin')}</span>
        <p>
          {t(
            '“Buy MON gradually during price declines. Never spend more than 50 USDC per trade.”',
            '“Fiyat düştükçe kademeli MON al. Tek işlemde 50 USDC’den fazla harcama.”',
          )}
        </p>
      </div>
      <div className="fig-arrow" aria-hidden="true">
        <span />
        {t('Rules you confirm', 'Onayladığın kurallar')}
        <span />
      </div>
      <ul className="fig-rules">
        {rules.map((r, i) => (
          <li key={r.k} style={cssVars({ '--i': i })}>
            <span className="fig-k">{r.k}</span>
            <b>{r.v}</b>
            <em data-tone={r.tone}>{r.src}</em>
          </li>
        ))}
      </ul>
    </>
  )
}

function TradeFigure() {
  return (
    <>
      <div className="fig-chart">
        <div className="fig-chart-head">
          <span className="fig-label">tMON / tUSDC</span>
          <span className="fig-limit num">
            {t('Limit · 50 tUSDC per trade', 'Sınır · işlem başı 50 tUSDC')}
          </span>
        </div>
        <svg viewBox="0 0 300 96" aria-hidden="true">
          <line x1="0" x2="300" y1="88" y2="88" className="fig-axis" />
          <path
            className="fig-line"
            pathLength={1}
            d="M0 18 L28 14 L52 30 L74 24 L100 44 L122 38 L150 58 L172 50 L198 64 L222 60 L250 72 L274 66 L300 70"
          />
          <circle
            className="fig-dot"
            data-tone="loss"
            cx="100"
            cy="44"
            r="4.5"
            style={cssVars({ '--i': 0 })}
          />
          <circle
            className="fig-dot"
            data-tone="profit"
            cx="150"
            cy="58"
            r="4.5"
            style={cssVars({ '--i': 1 })}
          />
          <circle className="fig-dot" cx="222" cy="60" r="4.5" style={cssVars({ '--i': 2 })} />
          <text x="100" y="32" textAnchor="middle">
            1
          </text>
          <text x="150" y="46" textAnchor="middle">
            2
          </text>
          <text x="222" y="48" textAnchor="middle">
            3
          </text>
        </svg>
      </div>
      <ol className="fig-log">
        <li style={cssVars({ '--i': 0 })}>
          <span className="fig-n">1</span>
          <div>
            <b className="num">{t('BUY 75 tUSDC', 'AL 75 tUSDC')}</b>
            <span>{t('Above the 50 tUSDC per-trade limit', 'İşlem başı 50 tUSDC sınırının üstünde')}</span>
          </div>
          <span className="status" data-tone="loss">
            <X aria-hidden /> {t('Rejected by contract', 'Sözleşme reddetti')}
          </span>
        </li>
        <li style={cssVars({ '--i': 1 })}>
          <span className="fig-n">2</span>
          <div>
            <b className="num">{t('BUY 40 tUSDC', 'AL 40 tUSDC')}</b>
            <span>{t('Within every limit you signed', 'İmzaladığın tüm sınırların içinde')}</span>
          </div>
          <span className="status" data-tone="profit">
            <Check aria-hidden /> {t('Executed', 'Gerçekleşti')}
          </span>
        </li>
        <li style={cssVars({ '--i': 2 })}>
          <span className="fig-n">3</span>
          <div>
            <b>WAIT</b>
            <span>{t('No suitable buying signal', 'Uygun alım sinyali yok')}</span>
          </div>
          <span className="status">{t('No trade', 'İşlem yok')}</span>
        </li>
      </ol>
    </>
  )
}

function ShareFigure() {
  const required = minimumCollateral(terms.total, terms.lossBps)
  return (
    <>
      <div className="fig-pool">
        <div className="fig-pool-head">
          <span className="fig-label">{t('Community pool', 'Topluluk havuzu')}</span>
          <span className="num subtle">{t('Round 1 · fixed terms', 'Dönem 1 · sabit koşullar')}</span>
        </div>
        <div className="fig-compartments">
          <div className="fig-capital">
            <span className="fig-k">{t('Participant trading capital', 'Katılımcı işlem sermayesi')}</span>
            <b className="num">
              {t('up to', 'en çok')} {whole(terms.total)} tUSDC
            </b>
            <span className="fig-slots" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} style={cssVars({ '--i': i })} />
              ))}
            </span>
          </div>
          <div className="fig-locked">
            <Lock aria-hidden />
            <span className="fig-k">{t('Creator collateral', 'Lider teminatı')}</span>
            <b className="num">{whole(required)} tUSDC</b>
            <span className="fig-sub">
              {t('Locked separately · never traded', 'Ayrı kilitli · işleme girmez')}
            </span>
          </div>
        </div>
      </div>
      <dl className="fig-terms">
        <div>
          <dt>{t('Maximum capacity', 'Azami kapasite')}</dt>
          <dd className="num">{whole(terms.total)} tUSDC</dd>
        </div>
        <div>
          <dt>{t('Performance fee', 'Performans ücreti')}</dt>
          <dd className="num">{pct(terms.feeBps)}</dd>
        </div>
        <div>
          <dt>{t('Loss sharing', 'Zarar paylaşımı')}</dt>
          <dd className="num">{pct(terms.lossBps)}</dd>
        </div>
        <div>
          <dt>{t('Required collateral', 'Gereken teminat')}</dt>
          <dd className="num vio">{whole(required)} tUSDC</dd>
        </div>
      </dl>
      <div className="fig-personal">
        <span className="fig-k">{t('Your personal vault', 'Kişisel kasan')}</span>
        <span>{t('Separate · its funds never move into the pool', 'Ayrı · fonları havuza taşınmaz')}</span>
      </div>
    </>
  )
}

function Walkthrough() {
  const [active, setActive] = useState(0)
  const steps = [
    {
      key: 'create',
      label: t('Create', 'Oluştur'),
      title: t('Describe it in your own words', 'Kendi cümlelerinle anlat'),
      body: t(
        'Describe your strategy. Review the budget, order size and duration before signing.',
        'Stratejini yaz. Bütçeyi, emir sınırını ve süreyi imzadan önce kontrol et.',
      ),
      figure: <CreateFigure />,
    },
    {
      key: 'trade',
      label: t('Trade', 'İşlem'),
      title: t('The agent decides. The contract enforces.', 'Agent karar verir. Sözleşme sınırı uygular.'),
      body: t(
        'A 50 tUSDC limit blocks a 75 tUSDC order, even when the model recommends it.',
        'Sınırın 50 tUSDC ise model önerse bile 75 tUSDC’lik emir reddedilir.',
      ),
      figure: <TradeFigure />,
    },
    {
      key: 'share',
      label: t('Share', 'Paylaş'),
      title: t('Open a pool and back it', 'Havuz aç ve arkasında dur'),
      body: t(
        'Set the fee and lock collateral in a separate pool. Your personal vault stays separate.',
        'Ücretini belirle ve ayrı bir havuza teminat yatır. Kişisel kasan ayrı kalır.',
      ),
      figure: <ShareFigure />,
    },
  ]

  return (
    <section className="sc-section" aria-labelledby="sc-flow-title">
      <header className="sc-head" data-reveal>
        <div className="eyebrow">{t('02 · How an agent works', '02 · Agent nasıl çalışır')}</div>
        <h2 id="sc-flow-title">{t('Your strategy, your limits.', 'Strateji senin. Sınırlar da.')}</h2>
      </header>
      <div className="walk">
        <div>
          <div className="seg" role="group" aria-labelledby="sc-flow-title">
            {steps.map((step, i) => (
              <button key={step.key} aria-pressed={active === i} onClick={() => setActive(i)}>
                {i + 1} · {step.label}
              </button>
            ))}
          </div>
          <article className="walk-copy" aria-live="polite">
            <h3>{steps[active].title}</h3>
            <p>{steps[active].body}</p>
          </article>
        </div>
        <figure
          key={active}
          className={`flow-fig fig-${steps[active].key}`}
          data-active="true"
          data-seen="true"
        >
          <div className="fig-top">
            <span>{active + 1} / 3</span>
            <span className="tag">{t('Illustration', 'Örnek görsel')}</span>
          </div>
          {steps[active].figure}
        </figure>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ D · Transparent performance */

const ROUNDS = [
  { round: 1, version: 'v1', bps: 1200 },
  { round: 2, version: 'v1', bps: -2000 },
  { round: 3, version: 'v2', bps: 800 },
  { round: 4, version: 'v2', bps: -600 },
  { round: 5, version: 'v2', bps: 1500 },
]

function TrackRecord() {
  // Whole-pool view of the same shared formula: participants net, creator fee and collateral paid per round.
  const rows = ROUNDS.map((r) => {
    const o = previewOutcome({ ...terms, amount: terms.total, returnBps: BigInt(r.bps) })
    return { ...r, fee: o.fee, paid: o.lossPaid, net: o.net, netBps: Number((o.net * B) / terms.total) }
  })
  const max = Math.max(...rows.map((r) => Math.abs(r.netBps)))
  const wins = rows.filter((r) => r.net > 0n).length
  const losses = rows.filter((r) => r.net < 0n).length
  const fees = rows.reduce((s, r) => s + r.fee, 0n)
  const paid = rows.reduce((s, r) => s + r.paid, 0n)
  const creatorNet = fees - paid
  return (
    <section className="sc-section" aria-labelledby="sc-record-title">
      <header className="sc-head" data-reveal>
        <div className="eyebrow">{t('03 · Transparent performance', '03 · Şeffaf performans')}</div>
        <h2 id="sc-record-title">
          {t('What did the creator pay when trades lost?', 'Lider kaybedince ne ödedi?')}
        </h2>
        <p className="sc-lede">
          {t(
            'Compare what the creator earned in fees with what they paid back from collateral.',
            'Liderin aldığı ücretle zararda ödediği teminatı yan yana gör.',
          )}
        </p>
      </header>

      <div className="sc-record" data-reveal>
        <div className="sc-record-chart">
          <div className="between">
            <span className="fig-label">
              {t('Participants’ net result per round', 'Dönem başına katılımcı neti')}
            </span>
            <span className="tag">
              {t('Illustrative creator · not real data', 'Örnek lider · gerçek veri değil')}
            </span>
          </div>
          <ol className="sc-rounds">
            {rows.map((r) => (
              <li
                key={r.round}
                data-tone={r.net > 0n ? 'profit' : r.net < 0n ? 'loss' : 'flat'}
                style={cssVars({ '--h': max ? Math.abs(r.netBps) / max : 0, '--i': r.round - 1 })}
              >
                <span className="sr-only">
                  {t(
                    `Round ${r.round}, version ${r.version}: participants ${pct(r.netBps, true)}, creator fee ${units(r.fee)} tUSDC, collateral paid ${units(r.paid)} tUSDC.`,
                    `Dönem ${r.round}, sürüm ${r.version}: katılımcılar ${pct(r.netBps, true)}, lider ücreti ${units(r.fee)} tUSDC, ödenen teminat ${units(r.paid)} tUSDC.`,
                  )}
                </span>
                <div className="sc-col" aria-hidden="true">
                  <span className="sc-col-val num">{pct(r.netBps, true)}</span>
                  <span className="sc-col-bar" />
                  {r.paid > 0n && (
                    <span className="sc-col-paid num">
                      <Lock />+{whole(r.paid)}
                    </span>
                  )}
                </div>
                <span className="sc-col-label num" aria-hidden="true">
                  R{r.round} · {r.version}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <details className="extra">
          <summary>{t('Reading the record', 'Geçmişi nasıl okurum?')}</summary>
          <ul className="sc-explain">
            <li>
              <b>{t('Profitable and losing rounds', 'Kârlı ve zararlı dönemler')}</b>
              <span>
                {t('Counted side by side. Losses are never hidden.', 'Yan yana sayılır. Kayıplar gizlenmez.')}
              </span>
            </li>
            <li>
              <b>{t('Fees and collateral paid', 'Ücretler ve ödenen teminat')}</b>
              <span>
                {t(
                  'What the creator earned from you and what they paid back from collateral.',
                  'Liderin senden kazandığı ve teminatından geri ödediği tutar.',
                )}
              </span>
            </li>
            <li>
              <b>{t('Strategy versions', 'Strateji sürümleri')}</b>
              <span>
                {t(
                  'Each round is tied to the exact agent version that traded it.',
                  'Her dönem, onu işleten agent sürümüne bağlıdır.',
                )}
              </span>
            </li>
            <li>
              <b>{t('Verifiable settlement', 'Doğrulanabilir kapanış')}</b>
              <span>
                {t(
                  'Settled rounds come with a statement built from contract records.',
                  'Kapanan her dönemin sözleşme kayıtlarından oluşan bir dökümü vardır.',
                )}
              </span>
            </li>
          </ul>
        </details>
      </div>

      <div className="stats sc-stats" data-reveal>
        <div className="stat">
          <div className="label">{t('Profitable rounds', 'Kârlı dönem')}</div>
          <div className="value num">{wins}</div>
        </div>
        <div className="stat">
          <div className="label">{t('Losing rounds', 'Zararlı dönem')}</div>
          <div className="value num">{losses}</div>
        </div>
        <div className="stat">
          <div className="label">{t('Creator fees', 'Lider ücretleri')}</div>
          <div className="value num">
            {units(fees)}
            <small>tUSDC</small>
          </div>
        </div>
        <div className="stat">
          <div className="label">{t('Collateral paid', 'Ödenen teminat')}</div>
          <div className="value num vio">
            {units(paid)}
            <small>tUSDC</small>
          </div>
        </div>
        <div className="stat">
          <div className="label">{t('Creator net', 'Lider neti')}</div>
          <div className={`value num ${tone(creatorNet)}`}>
            {signed(creatorNet)}
            <small>tUSDC</small>
          </div>
        </div>
      </div>
      <p className="sc-footnote">
        {t(
          `Example creator with five rounds in a ${whole(terms.total)} tUSDC pool, computed with the settlement formula. Real creator histories are on each pool and profile page.`,
          `${whole(terms.total)} tUSDC’lik havuzda beş dönemlik örnek lider, kapanış formülüyle hesaplandı. Gerçek lider geçmişleri her havuz ve profil sayfasında yer alır.`,
        )}{' '}
        <Link to="/discover" className="sc-inline">
          {t('Browse live pools', 'Havuzlara göz at')}
        </Link>
      </p>
    </section>
  )
}

/* ------------------------------------------------------------------ E · Built on Monad */

function OnChain() {
  const flow = [
    {
      k: t('Your rules', 'Kuralların'),
      v: t(
        'Pair, per-trade cap, budget and duration you signed.',
        'İmzaladığın parite, işlem tavanı, bütçe ve süre.',
      ),
    },
    {
      k: t('AI decision', 'AI kararı'),
      v: t(
        'The model uses the scenario price to suggest buying, selling or waiting.',
        'Model senaryo fiyatına göre al, sat veya bekle önerisi verir.',
      ),
    },
    {
      k: t('Contract check', 'Sözleşme kontrolü'),
      v: t('Anything outside your limits is rejected.', 'Sınırlarının dışındaki her şey reddedilir.'),
    },
    {
      k: t('Execution', 'Gerçekleşme'),
      v: t('Only a valid swap on the approved pair runs.', 'Yalnız onaylı paritede geçerli takas çalışır.'),
    },
    {
      k: t('Settlement', 'Kapanış'),
      v: t('Every claim follows the published formula.', 'Her hak ediş yayımlanmış formülle hesaplanır.'),
    },
  ]
  const benefits = [
    {
      k: t('On-chain creator collateral', 'Zincirde lider teminatı'),
      v: t(
        'Locked in the pool before anyone joins. You can check the amount before you deposit.',
        'Kimse katılmadan önce havuzda kilitlenir. Yatırmadan önce tutarı kontrol edebilirsin.',
      ),
    },
    {
      k: t('Contract-enforced limits', 'Sözleşmenin uyguladığı sınırlar'),
      v: t(
        'The agent cannot exceed your cap or send funds elsewhere, even if the model gets it wrong.',
        'Model yanılsa bile agent tavanını aşamaz, fonları başka yere gönderemez.',
      ),
    },
    {
      k: t('Transparent settlement', 'Şeffaf kapanış'),
      v: t(
        'Fees and collateral payouts follow fixed terms. Nobody decides your share by hand.',
        'Ücretler ve teminat ödemeleri sabit koşullara uyar. Payını kimse elle belirlemez.',
      ),
    },
    {
      k: t('Verifiable activity', 'Doğrulanabilir geçmiş'),
      v: t(
        'The app records model decisions. You can verify executed swaps and settlement on Monad.',
        'Model kararları uygulamada tutulur. Gerçekleşen takasları ve kapanışı Monad üzerinde doğrulayabilirsin.',
      ),
    },
  ]
  return (
    <section className="sc-section" aria-labelledby="sc-chain-title">
      <header className="sc-head" data-reveal>
        <div className="eyebrow">{t('04 · Built on Monad', '04 · Monad üzerinde')}</div>
        <h2 id="sc-chain-title">
          {t('AI proposes. The contract enforces your limits.', 'Agent önerir. Sözleşme sınır koyar.')}
        </h2>
        <p className="sc-lede">
          {t(
            'The vault holds test assets. Before a swap, the contract checks the limits you signed.',
            'Test varlıklarını kasa tutar. Sözleşme her takastan önce imzaladığın sınırları kontrol eder.',
          )}
        </p>
      </header>
      <ol className="sc-flow" data-reveal>
        {flow.map((f, i) => (
          <li key={f.k} style={cssVars({ '--i': i })} data-chain={i === 2 || undefined}>
            <span className="sc-node num" aria-hidden="true">
              {i + 1}
            </span>
            <b>{f.k}</b>
            <span>{f.v}</span>
          </li>
        ))}
      </ol>
      <details className="extra">
        <summary>{t('What the contract enforces', 'Sözleşmenin uyguladığı kurallar')}</summary>
        <ul className="sc-benefits">
          {benefits.map((b) => (
            <li key={b.k}>
              <b>{b.k}</b>
              <span>{b.v}</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}

/* ------------------------------------------------------------------ F · Final call to action */

function FinalCta() {
  return (
    <section className="sc-final" aria-labelledby="sc-final-title" data-reveal>
      <h2 id="sc-final-title">
        {t('Build your agent.', 'Agentını oluştur.')}
        <span>{t('Back your strategy.', 'Stratejinin arkasında dur.')}</span>
      </h2>
      <p>
        {t(
          'Describe your strategy first. Connect a wallet when you are ready to sign.',
          'Önce stratejini anlat. İmzaya hazır olduğunda cüzdanını bağla.',
        )}
      </p>
      <div className="btn-row">
        <Link to="/create" className="btn btn-primary btn-lg">
          {t('Open Agent Studio', 'Agent Studio’yu aç')}
          <ArrowUpRight aria-hidden />
        </Link>
        <Link to="/discover" className="btn btn-lg">
          {t('Browse community pools', 'Topluluk havuzlarına göz at')}
        </Link>
      </div>
    </section>
  )
}

function MonReference() {
  const [quote, setQuote] = useState<{at:number;usd:number}|null>(null)
  useEffect(() => {
    const controller = new AbortController()
    async function update() {
      try {
        const r = await fetch('/api/mon-usd',{signal:controller.signal})
        const q = r.ok ? await r.json() : null
        setQuote(q && q.at * 1000 >= Date.now()-300000 && Number.isFinite(q.usd) ? q : null)
      } catch { setQuote(null) }
    }
    void update()
    const timer = setInterval(update,60000)
    return () => { clearInterval(timer); controller.abort() }
  },[])
  return <p className="subtle" style={{textAlign:'center',padding:'12px'}}>
    <a href="https://www.coingecko.com/en/coins/monad" target="_blank" rel="noreferrer">CoinGecko · MON/USD</a>
    {' · '}{quote ? '$'+quote.usd.toFixed(6)+' · '+new Date(quote.at*1000).toLocaleTimeString() : t('Unavailable','Veri yok')}
    {' · '}{t('Reference only. tMON trades at its own pair price.','Referans fiyat. tMON kendi işlem çiftinde fiyatlanır.')}
  </p>
}

export function Home() {
  const [bps, setBps] = useState(-2000)
  const root = useRef<HTMLDivElement>(null)
  useReveal(root)
  useEffect(() => {
    if (location.hash !== '#how') return
    const frame = requestAnimationFrame(() => document.getElementById('how')?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div className="showcase" ref={root}>
      <Hero bps={bps} onChange={setBps} />
      <SkinInTheGame bps={bps} onChange={setBps} />
      <Walkthrough />
      <TrackRecord />
      <OnChain />
      <FinalCta />
      <MonReference />
    </div>
  )
}
