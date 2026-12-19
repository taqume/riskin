import { parsePercent, returnBps as netRate } from '../../../../packages/shared/economy.ts'
import { t } from '../lib/i18n.ts'
import { useId, useState, type ReactNode } from 'react'
import { RotateCcw } from 'lucide-react'
import { pct, readAmount, units, USDC } from '../lib/format.ts'
import { big, simulate, type Sim } from '../lib/pool.ts'
import type { Vault } from '../../../../packages/shared/types.ts'
import { Amount, Delta, Field, TextInput } from './ui.tsx'

type TermsIn = Pick<Vault, 'total' | 'maxTotal' | 'collateral' | 'lossBps' | 'feeBps'> &
  Partial<Pick<Vault, 'deposited'>>

/** Hypothetical return input: slider (−100..+100 %) + exact numeric field + neutral reset. */
export function ReturnControl({ bps, onChange }: { bps: number; onChange: (b: number) => void }) {
  const id = useId()
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? (bps / 100).toString().replace('.', t('.', ','))
  const neg = bps < 0 ? `${50 + bps / 200}%` : '50%'
  const pos = bps > 0 ? `${50 + bps / 200}%` : '50%'
  const commit = (raw: string) => {
    setText(raw)
    const value = raw.trim()
    const n = parsePercent(value.replace(/^[+-]/, ''))
    if (n !== null) onChange(value.startsWith('-') ? -n : n)
  }
  return (
    <div className="field">
      <div className="between">
        <label htmlFor={id} className="label" style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
          {t('Pool return', 'Havuz getirisi')}
        </label>
        <div className="row" style={{ gap: 6 }}>
          <div className="input-wrap" style={{ width: 112 }}>
            <input
              aria-label={t('Hypothetical return in percent', 'Varsayımsal getiri yüzdesi')}
              value={shown}
              onChange={(e) => commit(e.target.value)}
              onBlur={() => setText(null)}
              inputMode="decimal"
              style={{ textAlign: 'right', padding: '6px 4px 6px 10px' }}
            />
            <span className="unit">%</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setText(null)
              onChange(0)
            }}
            disabled={bps === 0}
            aria-label={t('Reset to neutral 0%', 'Getiriyi sıfırla')}
          >
            <RotateCcw /> 0%
          </button>
        </div>
      </div>
      <input
        id={id}
        className="range"
        type="range"
        min={-100}
        max={100}
        step={1}
        value={Math.round(bps / 100)}
        onChange={(e) => {
          setText(null)
          onChange(Number(e.target.value) * 100)
        }}
        aria-valuetext={`${t('Pool return', 'Havuz getirisi')} ${pct(bps, true)}`}
        style={{ ['--neg' as string]: neg, ['--pos' as string]: pos }}
      />
      <div className="range-scale num" aria-hidden>
        <span>{pct(-10000)}</span>
        <span>0</span>
        <span>{pct(10000, true)}</span>
      </div>
    </div>
  )
}

/** Visual split of the participant's money from shared results: kept, creator cover, loss, profit, fee. */
export function SplitBar({ amount, sim }: { amount: bigint; sim: Sim }) {
  const loss = sim.gross < amount
  const span = loss ? amount : sim.gross
  // Display widths only; every amount comes from the shared outcome.
  const w = (x: bigint) => (span > 0n ? `${Number((x * 10000n) / span) / 100}%` : '0%')
  const segs = loss
    ? [
        { k: 'kept', v: sim.gross, label: t('Pool share kept', 'Havuz payın'), cls: 'seg-kept' },
        {
          k: 'cover',
          v: sim.cover,
          label: t('Paid by creator collateral', 'Liderin teminatından'),
          cls: 'seg-cover',
        },
        { k: 'loss', v: -sim.net, label: t('Your loss', 'Zararın'), cls: 'seg-loss' },
      ]
    : [
        { k: 'kept', v: amount, label: t('Principal', 'Anapara'), cls: 'seg-kept' },
        {
          k: 'profit',
          v: sim.net,
          label: t('Your profit after fee', 'Ücret sonrası kârın'),
          cls: 'seg-profit',
        },
        {
          k: 'fee',
          v: sim.fee,
          label: t('Creator performance fee', 'Lider performans ücreti'),
          cls: 'seg-fee',
        },
      ]
  return (
    <div>
      <div
        className="splitbar"
        role="img"
        aria-label={segs
          .filter((s) => s.v > 0n)
          .map((s) => `${s.label} ${units(s.v)} tUSDC`)
          .join(', ')}
      >
        {segs.map((s) => (
          <span key={s.k} className={s.cls} style={{ width: w(s.v > 0n ? s.v : 0n) }} />
        ))}
      </div>
      <ul className="legend">
        {segs
          .filter((s) => s.v > 0n || s.k === 'kept')
          .map((s) => (
            <li key={s.k}>
              <i className={s.cls} aria-hidden />
              {s.label} <span className="num">{units(s.v)}</span>
            </li>
          ))}
      </ul>
    </div>
  )
}

function Ledger({
  amount,
  sims,
  heads,
  feeBps,
  returnBps,
}: {
  amount: bigint
  sims: (Sim | null)[]
  heads: string[]
  feeBps: number
  returnBps: number
}) {
  const cols = sims.length
  const row = (label: string, render: (s: Sim) => ReactNode, cls = '') => (
    <tr className={cls}>
      <th scope="row">{label}</th>
      {sims.map((s, i) => (
        <td key={i} className="r">
          {s ? render(s) : <span className="subtle">—</span>}
        </td>
      ))}
    </tr>
  )
  return (
    <table className="ledger" aria-label={t('Simulated settlement breakdown', 'Örnek hak ediş dökümü')}>
      {cols > 1 && (
        <thead>
          <tr>
            <td />
            {heads.map((h) => (
              <th key={h} scope="col" className="r">
                {h}
              </th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {row(t('Initial investment', 'Yatırımın'), () => (
          <Amount value={amount} unit={null} />
        ))}
        {row(t('Hypothetical pool return', 'Varsayımsal havuz getirisi'), () => (
          <span className="num">{pct(returnBps, true)}</span>
        ))}
        {row(t('Trading profit or loss', 'İşlem kâr/zararı'), (s) => (
          <Delta value={s.gross - amount} unit={null} />
        ))}
        {row(`${t('Creator performance fee', 'Lider performans ücreti')} (${pct(feeBps)})`, (s) => (
          <span className="num">
            {s.fee > 0n ? '−' : ''}
            {units(s.fee)}
          </span>
        ))}
        {row(t('Creator loss contribution', 'Liderin zarar katkısı'), (s) => (
          <span className={s.cover > 0n ? 'vio num' : 'num subtle'}>
            {s.cover > 0n ? '+' : ''}
            {units(s.cover)}
          </span>
        ))}
        {row(
          t('Final claim', 'Hak ediş'),
          (s) => (
            <Amount value={s.claim} />
          ),
          'total',
        )}
        {row(
          t('Net result', 'Net sonuç'),
          (s) => (
            <Delta value={s.net} unit={null} />
          ),
          'net',
        )}
      </tbody>
    </table>
  )
}

export function Simulator({
  terms,
  amountText,
  onAmountText,
  initialBps = -2000,
  compact = false,
  minWallet,
  maxWallet,
}: {
  terms: TermsIn
  amountText: string
  onAmountText: (v: string) => void
  initialBps?: number
  compact?: boolean
  minWallet?: string
  maxWallet?: string
}) {
  const [bps, setBps] = useState(initialBps)
  const { value: amount, error: parseErr } = readAmount(amountText, USDC)
  const res = simulate(terms, amount ?? 0n, bps)
  const existing = BigInt(terms.deposited ?? 0)
  const position = existing + (amount ?? 0n)
  const sim = res.current
  const cap = res.atCapacity
  // Fill level does not change the declared loss share; show capacity only when the result differs.
  const capDiffers =
    !!sim && !!cap && (cap.claim !== sim.claim || cap.fee !== sim.fee || cap.cover !== sim.cover)
  const showCap = !compact && terms.maxTotal !== '0' && capDiffers
  // Integer basis points of the participant's own result, for the pool vs participant symmetry line.
  const netBps = sim && position > 0n ? Number(netRate(position, sim.claim)) : null
  const fullCollateralUsed = !!sim && big(terms.collateral) > 0n && sim.lossPaid === big(terms.collateral)

  return (
    <div className="sim">
      <div className="between" style={{ marginBottom: 'var(--s4)' }}>
        <span className="status" data-tone="brand">
          <span className="dot" aria-hidden />
          {t('Scenario · not a forecast', 'Senaryo · tahmin değil')}
        </span>
        {!compact && (
          <span className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
            {t('Same shared formula as settlement', 'Kapanış hesabıyla aynı formül')}
          </span>
        )}
      </div>

      <div className="stack">
        <Field
          label={existing ? t('Additional amount', 'Ek tutar') : t('Amount', 'Tutar')}
          help={
            minWallet || maxWallet
              ? `${t('Per wallet', 'Cüzdan başına')} ${units(minWallet ?? '0')}–${units(maxWallet ?? '0')} tUSDC`
              : undefined
          }
          error={parseErr}
        >
          {(id, d) => (
            <TextInput
              id={id}
              value={amountText}
              onChange={onAmountText}
              unit="tUSDC"
              invalid={!!parseErr}
              describedBy={d}
            />
          )}
        </Field>
        <ReturnControl bps={bps} onChange={setBps} />
      </div>

      {res.error && (
        <p className="err" style={{ color: 'var(--loss)', fontSize: 'var(--fs-sm)', marginTop: 'var(--s3)' }}>
          {res.error}
        </p>
      )}

      {sim && amount ? (
        <div className="stack" style={{ marginTop: 'var(--s5)' }} aria-live="polite">
          {existing > 0n && (
            <p className="muted">
              {t('Total position after joining ·', 'Katılım sonrası toplam ·')} {units(position, 6, 6)}{' '}
              {t('tUSDC, including', 'tUSDC ·')} {units(existing, 6, 6)}{' '}
              {t('already deposited.', 'önceden yatırıldı.')}
            </p>
          )}
          <div className="sim-result">
            <div>
              <div className="eyebrow">{t('You would claim', 'Alacağın tutar')}</div>
              <div className="sim-claim num">
                {units(sim.claim)} <small>tUSDC</small>
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="eyebrow">{t('Net', 'Net')}</div>
              <div className="sim-net">
                <Delta value={sim.net} />
              </div>
            </div>
          </div>
          {bps !== 0 && netBps !== null && (
            <p className="muted num" style={{ fontSize: 'var(--fs-sm)' }}>
              {t('Pool', 'Havuz')} {pct(bps, true)} → {t('you', 'sen')} {pct(netBps, true)}
            </p>
          )}
          <dl className="kv" aria-label={t('Creator side for your position', 'Pozisyonunda liderin payı')}>
            <div>
              <dt>{t('Creator earns from you', 'Liderin senden kazancı')}</dt>
              <dd className={sim.fee > 0n ? 'num' : 'num subtle'}>{units(sim.fee)}</dd>
            </div>
            <div>
              <dt>{t('Creator pays you from collateral', 'Liderin teminattan ödemesi')}</dt>
              <dd className={sim.cover > 0n ? 'vio num' : 'num subtle'}>{units(sim.cover)}</dd>
            </div>
          </dl>
          <SplitBar amount={position} sim={sim} />
          {fullCollateralUsed && (
            <p className="warn" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(
                'A total trading loss uses the entire collateral at full capacity.',
                'Tam kapasitede işlem sermayesinin tamamı kaybedildiğinde teminatın tümü kullanılır.',
              )}
            </p>
          )}
          <details className="outcome-details">
            <summary>{t('Breakdown and capacity', 'Hesap dökümü ve kapasite')}</summary>
            <Ledger
              amount={position}
              sims={showCap ? [sim, cap] : [sim]}
              heads={[t('With you joined', 'Katılımınla'), t('At full capacity', 'Tam kapasitede')]}
              feeBps={Number(terms.feeBps)}
              returnBps={bps}
            />
            {!compact && (
              <div className="cap-note">
                <div className="between" style={{ fontSize: 'var(--fs-sm)' }}>
                  <span className="muted">
                    {t('Your maximum cover (pool −100%)', 'Alabileceğin azami telafi (havuz −%100)')}
                  </span>
                  <Amount value={sim.maxCover} unit={null} />
                </div>
                {!showCap && cap && (
                  <p className="subtle" style={{ fontSize: 'var(--fs-xs)', marginTop: 'var(--s2)' }}>
                    {t('Same result at full capacity.', 'Tam kapasitede de sonuç aynı.')}
                  </p>
                )}
              </div>
            )}
          </details>
          <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
            {t(
              `Limited protection, no principal guarantee. The creator covers ${pct(terms.lossBps)} of realized trading loss, up to ${units(terms.collateral)} tUSDC collateral. Contract, price-source and liquidity risks are not covered. Gas excluded.`,
              `Sınırlı koruma, anapara garantisi yok. Lider, gerçekleşen işlem zararının ${pct(terms.lossBps)} kadarını en çok ${units(terms.collateral)} tUSDC teminatla karşılar. Sözleşme, fiyat kaynağı ve likidite riskleri kapsam dışıdır. Ağ ücreti hariç.`,
            )}
          </p>
        </div>
      ) : (
        <p className="muted" style={{ marginTop: 'var(--s5)', fontSize: 'var(--fs-sm)' }}>
          {t(
            'Enter an amount to see your claim at any hypothetical return.',
            'Sonucu görmek için tutar gir.',
          )}
        </p>
      )}
    </div>
  )
}
