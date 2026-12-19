import { useMemo, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import {
  minimumCollateral,
  validateBacking,
  parsePercent as toBps,
  previewOutcome,
  protection,
} from '../../../../packages/shared/economy.ts'
import type { Terms } from '../../../../packages/shared/types.ts'
import { useApp, useNow, type StepDef } from '../lib/app.tsx'
import { dateTime, duration, pct, readAmount, toInput, units, USDC } from '../lib/format.ts'
import { language, t } from '../lib/i18n.ts'
import { big, phase, same } from '../lib/pool.ts'
import { Link, navigate } from '../lib/router.tsx'
import {
  Addr,
  Amount,
  Check2,
  Delta,
  Empty,
  Field,
  LoadingBlock,
  Notice,
  Segmented,
  TextInput,
} from '../components/ui.tsx'
import { CollateralCard, PermissionReview } from '../components/Trust.tsx'
import { AmmNote, AmmTerms } from '../components/Connect.tsx'

type F = {
  join: string
  trade: string
  minTotal: string
  maxTotal: string
  minWallet: string
  maxWallet: string
  collateral: string
  loss: string
  fee: string
  cap: string
  up: boolean
}
const DEFAULTS: F = {
  join: '5',
  trade: '3',
  minTotal: '300',
  maxTotal: '1000',
  minWallet: '10',
  maxWallet: '500',
  collateral: '200',
  loss: '20',
  fee: '20',
  cap: '30',
  up: false,
}

const HUNDRED = 100_000_000n

/** Shared ceil(maxTotal × loss / 10000). Null while capacity or loss share is invalid. */
function required(maxTotal: bigint, lossBps: number | null) {
  if (lossBps === null) return null
  try {
    return minimumCollateral(maxTotal, BigInt(lossBps))
  } catch {
    return null
  }
}

export function PublishPage({ from }: { from: string | null }) {
  const { state, loading, account, writeBlock, runTx, connect, refresh } = useApp()
  const now = useNow()
  const [f, setF] = useState<F>(DEFAULTS)
  const [acceptedAt, setAcceptedAt] = useState<number | null>(null)
  const agree = acceptedAt !== null
  const setAgree = (checked: boolean) => setAcceptedAt(checked ? now : null)
  const [touched, setTouched] = useState(false)
  // Every change, including a suggested correction, is an explicit user action and clears consent.
  const set = <K extends keyof F>(k: K, v: F[K]) => {
    setAgree(false)
    setF((x) => ({ ...x, [k]: v }))
  }
  const src = state?.vaults.find((v) => v.personal && same(v.address, from))
  const lang = language()

  const parsed = useMemo(() => {
    const e: Partial<Record<keyof F, string>> = {}
    const amt = (k: 'minTotal' | 'maxTotal' | 'minWallet' | 'maxWallet' | 'collateral') => {
      const r = readAmount(f[k], USDC)
      if (r.error || r.value === null) {
        e[k] = r.error ?? t('Required.', 'Zorunlu.')
        return 0n
      }
      if (r.value <= 0n) e[k] = t('Must be greater than zero.', 'Sıfırdan büyük olmalı.')
      return r.value
    }
    const minTotal = amt('minTotal'),
      maxTotal = amt('maxTotal'),
      minWallet = amt('minWallet'),
      maxWallet = amt('maxWallet'),
      collateral = amt('collateral')
    const collateralRead = !e.collateral
    const loss = toBps(f.loss),
      fee = toBps(f.fee),
      cap = toBps(f.cap)
    const pctRule = t('0–100%, up to two decimals.', '%0–100, en çok iki ondalık.')
    if (loss === null || loss === 0)
      e.loss = t('Loss share must be above 0%, up to 100%.', 'Zarar payı %0’dan büyük, en çok %100 olmalı.')
    if (fee === null) e.fee = pctRule
    if (cap === null) e.cap = pctRule
    const conflict = fee !== null && loss !== null && loss > 0 && fee > loss
    if (fee !== null && cap !== null && fee > cap)
      e.fee = t('Performance fee cannot exceed the fee cap.', 'Performans ücreti ücret tavanını aşamaz.')
    else if (conflict)
      e.fee = t('Performance fee cannot exceed the loss share.', 'Performans ücreti zarar payını aşamaz.')
    const join = Number(f.join),
      trade = Number(f.trade)
    const minRule = t('1–43,200 minutes.', '1–43.200 dakika.')
    if (!/^\d+$/.test(f.join) || join < 1 || join > 43200) e.join = minRule
    if (!/^\d+$/.test(f.trade) || trade < 1 || trade > 43200) e.trade = minRule
    if (maxTotal > 1_000_000_000_000n)
      e.maxTotal = t(
        'Test inventory supports up to 1,000,000 tUSDC.',
        'Test envanteri en çok 1.000.000 tUSDC destekler.',
      )
    // Required collateral follows the declared capacity, never the funded amount.
    const minimum = e.maxTotal || e.loss ? null : required(maxTotal, loss)
    // Suggested correction 1: raise the loss share to the fee. Shows the collateral that would need.
    const raised = conflict && !e.maxTotal ? required(maxTotal, fee) : null
    // Suggested correction 2: lower the fee to the loss share, only if that stays within the cap.
    const lowerOk = conflict && cap !== null && loss !== null && loss <= cap
    if (!e.collateral && minimum !== null && collateral < minimum)
      e.collateral = t(
        `Below the required ${units(minimum, USDC, 6)} tUSDC.`,
        `Gereken ${units(minimum, USDC, 6)} tUSDC’nin altında.`,
      )
    if (collateral > 1_000_000_000_000n)
      e.collateral = t('Maximum collateral is 1,000,000 tUSDC.', 'Teminat en çok 1.000.000 tUSDC olabilir.')
    if (!e.minTotal && !e.maxTotal && minTotal > maxTotal)
      e.minTotal = t('Minimum is above the maximum.', 'En az tutar en çok tutardan büyük.')
    if (!e.minWallet && !e.maxWallet && minWallet > maxWallet)
      e.minWallet = t('Minimum per wallet is above the maximum.', 'Cüzdan başına en az, en çoktan büyük.')
    if (!e.maxWallet && !e.maxTotal && maxWallet > maxTotal)
      e.maxWallet = t(
        'Per-wallet maximum exceeds pool capacity.',
        'Cüzdan başına en çok, havuz kapasitesini aşıyor.',
      )
    if (state && account && !e.collateral && collateral > big(state.balance))
      e.collateral = t(
        `Wallet has ${units(state.balance)} tUSDC.`,
        `Cüzdanda ${units(state.balance)} tUSDC var.`,
      )
    const startsAt = (acceptedAt ?? now) + join * 60
    const terms: Terms = {
      startsAt,
      endsAt: startsAt + trade * 60,
      minTotal: minTotal.toString(),
      maxTotal: maxTotal.toString(),
      minWallet: minWallet.toString(),
      maxWallet: maxWallet.toString(),
      collateral: collateral.toString(),
      lossBps: loss ?? 0,
      feeBps: fee ?? 0,
      feeCapBps: cap ?? 0,
      // P0.5 AMM pools ignore the scenario path; send the neutral value.
      up: state?.amm ? false : f.up,
    }
    // Examples are meaningful only once capacity, rates and collateral parse.
    const econ =
      minimum !== null &&
      !e.fee &&
      !e.cap &&
      collateralRead &&
      collateral >= minimum &&
      collateral <= 1_000_000_000_000n
    return {
      errors: e,
      terms,
      ok:
        Object.keys(e).length === 0 &&
        !validateBacking({
          maxTotal,
          collateral,
          feeBps: BigInt(terms.feeBps),
          lossBps: BigInt(terms.lossBps),
          feeCapBps: BigInt(terms.feeCapBps),
        }),
      minimum,
      conflict,
      raised,
      lowerOk,
      econ,
      collateralRead,
    }
    // Error messages are localized, so the language is a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f, now, state, account, acceptedAt, lang])

  if (loading && !state) return <LoadingBlock rows={8} />
  if (!account)
    return (
      <div className="panel">
        <Empty
          title={t("Connect the agent owner's wallet", 'Agent sahibinin cüzdanını bağla')}
          actions={
            <button className="btn btn-primary" onClick={() => void connect()}>
              {t('Connect wallet', 'Cüzdanı bağla')}
            </button>
          }
        >
          {t('Only the agent owner can publish a pool.', 'Havuzu yalnız agent sahibi yayınlayabilir.')}
        </Empty>
      </div>
    )
  if (!src || !state)
    return (
      <div className="panel">
        <Empty
          title={t('Choose an agent to publish', 'Yayınlanacak agentı seç')}
          actions={
            <Link to="/agents" className="btn">
              {t('My Agents', 'Agentlarım')}
            </Link>
          }
        >
          {t(
            'Open one of your agents and use “Publish pool”.',
            'Agentlarım’dan bir agent seç ve Havuzu yayınla’ya tıkla.',
          )}
        </Empty>
      </div>
    )
  if (!same(src.owner, account))
    return (
      <div className="panel">
        <Empty title={t('Not your agent', 'Bu agent sizin değil')}>
          {t(
            'Only the owner can publish a pool from this agent.',
            'Bu agenttan havuzu yalnız sahibi yayınlayabilir.',
          )}
        </Empty>
      </div>
    )
  const busy = state.vaults.find(
    (x) =>
      !x.personal &&
      x.agentId === src.agentId &&
      ['joining', 'starting', 'trading', 'closable', 'settling'].includes(phase(x, now)),
  )

  const terms = parsed.terms
  const err = (k: keyof F) => (touched ? (parsed.errors[k] ?? null) : null)
  const C = big(terms.collateral)
  const maxT = big(terms.maxTotal)
  const lossB = BigInt(terms.lossBps)
  const minimum = parsed.minimum
  const shortfall = minimum !== null && C < minimum ? minimum - C : 0n
  const balance = big(state.balance)

  // Maximum collateral the creator can pay: full capacity at a total loss (shared protection()).
  const maxLoss = (() => {
    if (!parsed.econ) return null
    try {
      return protection(maxT, C, lossB).maximum
    } catch {
      return null
    }
  })()
  const ex = (r: number, amount: bigint) => {
    if (!parsed.econ || amount <= 0n || maxT < amount) return null
    try {
      return previewOutcome({
        total: maxT,
        amount,
        collateral: C,
        lossBps: lossB,
        feeBps: BigInt(terms.feeBps),
        returnBps: BigInt(r),
      })
    } catch {
      return null
    }
  }
  // 100 tUSDC participant at full capacity.
  const down = ex(-2000, HUNDRED)
  const up = ex(2000, HUNDRED)
  // Whole pool as one position: an estimate of the creator's side before per-participant rounding.
  const poolDown = ex(-2000, maxT)
  const poolUp = ex(2000, maxT)
  const needsApproval = big(state.factoryAllowance) < C

  const publish = async () => {
    setTouched(true)
    if (!parsed.ok || !agree || terms.startsAt <= now) return
    if (parsed.minimum === null || C < parsed.minimum || terms.feeBps > terms.lossBps) return
    const before = new Set(state.vaults.map((v) => v.address.toLowerCase()))
    const steps: StepDef[] = []
    if (needsApproval)
      steps.push({
        label: t(`Approve ${units(C, 6, 6)} tUSDC collateral`, `${units(C, 6, 6)} tUSDC teminatı onayla`),
        detail: t('Exact amount; spender is the RISKIN factory', 'Tam tutar; harcayan RISKIN fabrikası'),
        kind: 'approve',
        command: {
          kind: 'approve',
          spender: state.factory,
          amount: C.toString(),
        },
      })
    steps.push({
      label: t(
        `Lock ${units(C, 6, 6)} tUSDC and publish pool`,
        `${units(C, 6, 6)} tUSDC kilitle ve havuzu yayınla`,
      ),
      detail: t(
        'Creates a new pool vault; terms become immutable',
        'Yeni havuz kasası oluşur; koşullar değişmez olur',
      ),
      kind: 'action',
      command: { kind: 'publish', vault: src.address, terms },
    })
    const ok = await runTx(t('Publish pool', 'Havuzu yayınla'), steps)
    if (!ok) return
    // Locate the round created by this publish in a fresh chain read.
    const fresh = await refresh()
    const created = fresh?.vaults
      .filter((v) => !v.personal && v.agentId === src.agentId && !before.has(v.address.toLowerCase()))
      .sort((a, b) => b.startsAt - a.startsAt)[0]
    if (created) navigate(`/pools/${created.address}`)
  }

  const amountField = (
    k: 'minTotal' | 'maxTotal' | 'minWallet' | 'maxWallet' | 'collateral',
    label: string,
    help?: string,
  ) => (
    <Field label={label} error={err(k)} help={help}>
      {(id, d) => (
        <TextInput
          id={id}
          value={f[k]}
          onChange={(v) => set(k, v)}
          unit="tUSDC"
          describedBy={d}
          invalid={!!err(k)}
        />
      )}
    </Field>
  )
  const pctField = (k: 'loss' | 'fee' | 'cap', label: string, help?: string) => (
    <Field label={label} error={err(k)} help={help}>
      {(id, d) => (
        <TextInput
          id={id}
          value={f[k]}
          onChange={(v) => set(k, v)}
          unit="%"
          describedBy={d}
          invalid={!!err(k)}
        />
      )}
    </Field>
  )
  const minutesField = (k: 'join' | 'trade', label: string) => (
    <Field label={label} error={err(k)} help={`= ${duration(Number(f[k]))}`}>
      {(id, d) => (
        <TextInput
          id={id}
          value={f[k]}
          onChange={(v) => set(k, v)}
          unit={t('min', 'dk')}
          inputMode="numeric"
          describedBy={d}
          invalid={!!err(k)}
        />
      )}
    </Field>
  )
  const money = (x: bigint | null) => (x === null ? '—' : <Amount value={x} frac={6} unit={null} />)

  return (
    <>
      <Link to={`/agents/${src.address}`} className="crumb">
        <ArrowLeft size={14} aria-hidden /> {src.name}
      </Link>
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('Publish pool', 'Havuzu yayınla')}</div>
          <h1>{t('Open a collateral-backed pool', 'Teminatlı havuz aç')}</h1>
          <p>
            {t('Uses version', 'Sürüm')} <span className="mono">{src.version.slice(0, 10)}…</span>
            {t('. Your personal vault is not touched.', '. Kişisel kasana dokunulmaz.')}
          </p>
        </div>
      </div>
      {busy && (
        <div style={{ marginBottom: 'var(--s5)' }}>
          <Notice tone="warn" title={t('Pool in progress.', 'Süren havuz var.')}>
            {t(
              `“${busy.name}” is still open. One pool per agent at a time.`,
              `“${busy.name}” hâlâ açık. Agent başına aynı anda tek havuz.`,
            )}
          </Notice>
        </div>
      )}
      <div className="split">
        <div className="stack-lg">
          <section className="panel" aria-labelledby="fee-h">
            <div className="panel-head">
              <h2 id="fee-h">{t('Fees and collateral', 'Ücret ve teminat')}</h2>
            </div>
            <div className="panel-body form-grid">
              {pctField(
                'fee',
                t('Performance fee', 'Performans ücreti'),
                t('Only on profit. At most the loss share.', 'Yalnız kârdan. Zarar payını aşamaz.'),
              )}
              {pctField(
                'loss',
                t('Loss share covered', 'Karşılanan zarar payı'),
                t('Share of realized trading loss you pay.', 'Gerçekleşen işlem zararından ödediğin pay.'),
              )}
              {amountField('maxTotal', t('Maximum pool capacity', 'Azami havuz kapasitesi'))}
              {pctField(
                'cap',
                t('Total fee cap', 'Toplam ücret tavanı'),
                t('Share of profit.', 'Kârın payı olarak.'),
              )}
              {amountField(
                'collateral',
                t('Collateral to lock', 'Kilitlenecek teminat'),
                minimum !== null
                  ? t(`At least ${units(minimum, USDC, 6)} tUSDC.`, `En az ${units(minimum, USDC, 6)} tUSDC.`)
                  : undefined,
              )}
              {parsed.conflict && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <Notice
                    tone="warn"
                    title={t('Fee is above the loss share.', 'Ücret zarar payından yüksek.')}
                  >
                    {t(
                      'Cover at least the share you take from profits. Choose one:',
                      'Kârdan aldığın payı zararda da üstlenmelisin. Birini seç:',
                    )}
                    <div
                      className="row"
                      style={{
                        gap: 'var(--s2)',
                        marginTop: 'var(--s2)',
                        flexWrap: 'wrap',
                      }}
                    >
                      <button type="button" className="btn btn-sm" onClick={() => set('loss', f.fee)}>
                        {t(`Loss share ${pct(terms.feeBps)}`, `Zarar payı ${pct(terms.feeBps)}`)}
                        {parsed.raised !== null &&
                          t(
                            ` · needs ${units(parsed.raised, USDC, 6)} tUSDC`,
                            ` · ${units(parsed.raised, USDC, 6)} tUSDC gerekir`,
                          )}
                      </button>
                      {parsed.lowerOk && (
                        <button type="button" className="btn btn-sm" onClick={() => set('fee', f.loss)}>
                          {t(`Fee ${pct(terms.lossBps)}`, `Ücret ${pct(terms.lossBps)}`)}
                        </button>
                      )}
                    </div>
                  </Notice>
                </div>
              )}
              <div className="stack" style={{ gridColumn: '1 / -1' }} aria-live="polite">
                <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                  {minimum !== null && !parsed.errors.fee
                    ? t(
                        `To earn ${pct(terms.feeBps)} of profits, you cover ${pct(terms.lossBps)} of realized trading losses. ${units(maxT, USDC, 6)} tUSDC capacity requires at least ${units(minimum, USDC, 6)} tUSDC locked collateral.`,
                        `Kârın ${pct(terms.feeBps)} kadarını almak için gerçekleşen işlem zararının ${pct(terms.lossBps)} kadarını karşılarsın. ${units(maxT, USDC, 6)} tUSDC kapasite için en az ${units(minimum, USDC, 6)} tUSDC teminat kilitlenir.`,
                      )
                    : t(
                        'Enter a valid fee, loss share and capacity to see the required collateral.',
                        'Gereken teminat için geçerli ücret, zarar payı ve kapasite gir.',
                      )}
                </p>
                <dl className="kv">
                  <div>
                    <dt>{t('Required minimum', 'Gereken en az teminat')}</dt>
                    <dd>{money(minimum)}</dd>
                  </div>
                  <div>
                    <dt>{t('Collateral to lock', 'Kilitlenecek teminat')}</dt>
                    <dd>{money(parsed.collateralRead ? C : null)}</dd>
                  </div>
                  <div>
                    <dt>{t('Wallet balance', 'Cüzdan bakiyesi')}</dt>
                    <dd>
                      <Amount value={balance} unit={null} />
                    </dd>
                  </div>
                  <div>
                    <dt>{t('Additional collateral needed', 'Eksik teminat')}</dt>
                    <dd>
                      {shortfall > 0n ? (
                        <span
                          className="row"
                          style={{
                            gap: 'var(--s2)',
                            justifyContent: 'flex-end',
                          }}
                        >
                          <span className="warn num">{units(shortfall, USDC, 6)}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => minimum !== null && set('collateral', toInput(minimum))}
                          >
                            {t('Use minimum', 'En azı kullan')}
                          </button>
                        </span>
                      ) : (
                        <span className="num subtle">{minimum === null ? '—' : units(0n)}</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>
                      {t('Maximum creator loss', 'Azami lider kaybı')}{' '}
                      <span className="subtle">{t('(full capacity, −100%)', '(tam kapasite, −%100)')}</span>
                    </dt>
                    <dd>{money(maxLoss)}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </section>
          <section className="panel" aria-labelledby="cap-h">
            <div className="panel-head">
              <h2 id="cap-h">{t('Size', 'Büyüklük')}</h2>
            </div>
            <div className="panel-body form-grid">
              {amountField(
                'minTotal',
                t('Minimum pool to activate', 'Başlamak için en az havuz'),
                t('Below this at start, everyone is refunded.', 'Başlangıçta altında kalırsa herkese iade.'),
              )}
              {amountField('minWallet', t('Minimum per wallet', 'Cüzdan başına en az'))}
              {amountField('maxWallet', t('Maximum per wallet', 'Cüzdan başına en çok'))}
            </div>
          </section>
          <section className="panel" aria-labelledby="time-h">
            <div className="panel-head">
              <h2 id="time-h">{t('Period', 'Dönem')}</h2>
            </div>
            <div className="panel-body form-grid">
              {minutesField('join', t('Joining window', 'Katılım süresi'))}
              {minutesField('trade', t('Trading period', 'İşlem dönemi'))}
              {state.amm ? (
                <div className="stack" style={{ gridColumn: '1 / -1', gap: 8 }}>
                  <div className="label" style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
                    {t('Market (fixed for every pool)', 'Piyasa (her havuz için sabit)')}
                  </div>
                  <AmmTerms />
                  <AmmNote />
                </div>
              ) : (
              <div className="field" style={{ gridColumn: '1 / -1' }}>
                <div className="label" style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
                  {t('Scenario price path (test market)', 'Senaryo fiyat yolu (test piyasası)')}
                </div>
                <Segmented
                  label={t('Scenario price path', 'Senaryo fiyat yolu')}
                  value={f.up ? 'up' : 'down'}
                  onChange={(v) => set('up', v === 'up')}
                  options={[
                    { value: 'down', label: t('1.00 → 0.50', '1,00 → 0,50') },
                    { value: 'up', label: t('1.00 → 1.50', '1,00 → 1,50') },
                  ]}
                />
                <div className="help">
                  {t(
                    'Fixed now and shown to participants. Not live AI performance.',
                    'Şimdi sabitlenir ve katılımcılara gösterilir. Canlı AI performansı değildir.',
                  )}
                </div>
              </div>
              )}
            </div>
          </section>
          <section className="panel" aria-labelledby="inh-h">
            <div className="panel-head">
              <h2 id="inh-h">{t('Agent authority (from the version)', 'Agent yetkisi (sürümden)')}</h2>
            </div>
            <div className="panel-body">
              <PermissionReview
                rules={src}
                mode="pool"
                chainId={state.chainId}
                executor={state.executor}
                durationLabel={duration(Number(f.trade))}
              />
            </div>
          </section>
        </div>
        <aside className="sticky-col stack">
          <section className="panel panel-pad stack" aria-labelledby="final-h">
            <h2 id="final-h" style={{ fontSize: 'var(--fs-md)' }}>
              {t('Review and lock', 'İncele ve kilitle')}
            </h2>
            <CollateralCard
              compact
              v={{
                collateral: terms.collateral,
                lossBps: terms.lossBps,
                total: '0',
                maxTotal: terms.maxTotal,
              }}
            />
            <table
              className="ledger"
              aria-label={t('Scenario examples at full capacity', 'Tam kapasitede senaryo örnekleri')}
            >
              <thead>
                <tr>
                  <td className="subtle">{t('Full capacity · scenario', 'Tam kapasite · senaryo')}</td>
                  <th className="r" scope="col">
                    {pct(-2000, true)}
                  </th>
                  <th className="r" scope="col">
                    {pct(2000, true)}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{t('Your fee (est.)', 'Ücretin (tahmini)')}</th>
                  <td className="r num">{poolDown ? units(poolDown.fee) : '—'}</td>
                  <td className="r num">{poolUp ? units(poolUp.fee) : '—'}</td>
                </tr>
                <tr>
                  <th scope="row">{t('Collateral you pay', 'Ödediğin teminat')}</th>
                  <td className="r num">{poolDown ? units(poolDown.lossPaid) : '—'}</td>
                  <td className="r num">{poolUp ? units(poolUp.lossPaid) : '—'}</td>
                </tr>
                <tr>
                  <th scope="row">{t('100 tUSDC participant gets', '100 tUSDC katılımcı alır')}</th>
                  <td className="r num">{down ? units(down.claim) : '—'}</td>
                  <td className="r num">{up ? units(up.claim) : '—'}</td>
                </tr>
                <tr className="net">
                  <th scope="row">{t('Participant net', 'Katılımcı net')}</th>
                  <td className="r">{down ? <Delta value={down.net} unit={null} /> : '—'}</td>
                  <td className="r">{up ? <Delta value={up.net} unit={null} /> : '—'}</td>
                </tr>
              </tbody>
            </table>
            <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(
                'Hypothetical. Fee is a pool-level estimate before per-participant rounding.',
                'Varsayımsal. Ücret, katılımcı bazında yuvarlamadan önceki havuz geneli tahmindir.',
              )}
            </p>
            <dl className="kv">
              <div>
                <dt>{t('Joining closes', 'Katılım kapanır')}</dt>
                <dd className="num">{dateTime(terms.startsAt)}</dd>
              </div>
              <div>
                <dt>{t('Trading ends', 'İşlem biter')}</dt>
                <dd className="num">{dateTime(terms.endsAt)}</dd>
              </div>
              <div>
                <dt>{t('Fee · loss share · cap', 'Ücret · zarar payı · tavan')}</dt>
                <dd className="num">
                  {pct(terms.feeBps)} · {pct(terms.lossBps)} · {pct(terms.feeCapBps)}
                </dd>
              </div>
              <div>
                <dt>{t('Spender (factory)', 'Harcayan (fabrika)')}</dt>
                <dd>
                  <Addr value={state.factory} chainId={state.chainId} />
                </dd>
              </div>
            </dl>
            <ul className="dangers">
              <li>
                <span>
                  <strong>
                    {t(`${units(C, 6, 6)} tUSDC is locked`, `${units(C, 6, 6)} tUSDC kilitlenir`)}
                  </strong>{' '}
                  {t(
                    'until settlement or cancellation, even if the pool is not full.',
                    'havuz dolmasa bile hesaplaşma veya iptale kadar.',
                  )}
                </span>
              </li>
              <li>
                <span>
                  <strong>{t('Terms are immutable.', 'Koşullar değiştirilemez.')}</strong>{' '}
                  {t(
                    'You cannot withdraw pool funds or join your own pool.',
                    'Havuz fonlarını çekemezsin ve kendi havuzuna katılamazsın.',
                  )}
                </span>
              </li>
              <li>
                <span>
                  {t(
                    `You cover ${pct(terms.lossBps)} of realized trading loss, up to ${units(C, 6, 6)} tUSDC. Participants bear the rest.`,
                    `Gerçekleşen işlem zararının ${pct(terms.lossBps)} kadarını en çok ${units(C, 6, 6)} tUSDC’ye kadar karşılarsın. Kalanı katılımcılara aittir.`,
                  )}
                </span>
              </li>
            </ul>
            <Check2 checked={agree} onChange={setAgree}>
              {t(
                `I lock this collateral and publish these terms: ${duration(Number(f.join))} joining, ${duration(Number(f.trade))} trading.`,
                `Bu teminatı kilitliyor ve koşulları yayınlıyorum: ${duration(Number(f.join))} katılım, ${duration(Number(f.trade))} işlem.`,
              )}
            </Check2>
            <button
              className="btn btn-primary btn-lg btn-block"
              disabled={
                !parsed.ok || !!writeBlock || !agree || !!busy || terms.startsAt <= now || shortfall > 0n
              }
              onClick={() => void publish()}
            >
              {needsApproval
                ? t('Approve & lock collateral', 'Onayla ve teminatı kilitle')
                : t('Lock collateral & publish', 'Teminatı kilitle ve yayınla')}
            </button>
            {shortfall > 0n && (
              <p className="warn" style={{ fontSize: 'var(--fs-xs)' }}>
                {t(
                  `Add ${units(shortfall, USDC, 6)} tUSDC collateral to publish.`,
                  `Yayınlamak için ${units(shortfall, USDC, 6)} tUSDC daha teminat gerekir.`,
                )}
              </p>
            )}
            {agree && terms.startsAt <= now && (
              <p role="alert">
                {t(
                  'This window expired. Uncheck, review the new dates and confirm again.',
                  'Süre doldu. Onayı kaldır, yeni tarihleri incele ve tekrar onayla.',
                )}
              </p>
            )}
            {touched && !parsed.ok && (
              <p className="err" style={{ color: 'var(--loss)', fontSize: 'var(--fs-xs)' }}>
                {t('Fix the highlighted fields first.', 'Önce işaretli alanları düzeltin.')}
              </p>
            )}
            {writeBlock && (
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {writeBlock}
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
