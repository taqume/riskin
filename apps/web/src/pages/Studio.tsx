import { useMemo, useState } from 'react'
import { ArrowLeft, CircleExclamationPoint, LoaderCircle, Sparkle } from 'lucide-react'
import { parsePercent } from '../../../../packages/shared/economy.ts'
import type { Strategy, Vault } from '../../../../packages/shared/types.ts'
import { parseStrategy, validateStrategy } from '../../../../packages/chain/browser.ts'
import { friendlyError, useApp } from '../lib/app.tsx'
import { duration, MON, readAmount, toInput, units, USDC } from '../lib/format.ts'
import { language, t } from '../lib/i18n.ts'
import { message } from '../lib/messages.ts'
import { big, same } from '../lib/pool.ts'
import { Link } from '../lib/router.tsx'
import { Check2, Field, Notice, Segmented, TextInput } from '../components/ui.tsx'
import { PermissionReview } from '../components/Trust.tsx'
import { AmmNote, AmmTerms } from '../components/Connect.tsx'
import { kindLabel } from '../lib/agents.ts'

type Path = 'build' | 'connect'
type External = NonNullable<Strategy['external']>

type Form = {
  name: string
  goal: string
  capital: string
  maxBuy: string
  maxSell: string
  dailyBudget: string
  dailyTrades: string
  slippage: string
  durationMinutes: string
  intervalMinutes: number | null
}
type Key = Exclude<keyof Form, 'name' | 'goal'>
const EMPTY: Form = {
  name: '',
  goal: '',
  capital: '',
  maxBuy: '',
  maxSell: '',
  dailyBudget: '',
  dailyTrades: '',
  slippage: '',
  durationMinutes: '',
  intervalMinutes: null,
}
// The parser understands both TR and EN patterns, so the example follows the UI language.
const example = () =>
  t(
    'Buy tMON gradually when it pulls back. Do not chase fast rallies. Use at most 20 tUSDC per trade.',
    'tMON fiyatı düştüğünde kademeli al. Tek işlemde en çok 20 tUSDC kullan.',
  )

const label = (k: Key): string =>
  ({
    capital: t('Capital to deposit', 'Başlangıç tutarı'),
    maxBuy: t('Max buy per trade', 'Tek alım sınırı'),
    maxSell: t('Max sell per trade', 'Tek satış sınırı'),
    dailyBudget: t('Daily buy budget', 'Günlük alım bütçesi'),
    dailyTrades: t('Trades per day', 'Günlük işlem sayısı'),
    slippage: t('Max slippage', 'Azami fiyat kayması'),
    durationMinutes: t('Authorization period', 'Yetki süresi'),
    intervalMinutes: t('Decision interval', 'Karar aralığı'),
  })[k]

function fromDraft(d: Partial<Strategy>): { form: Partial<Form>; known: Set<Key> } {
  const f: Partial<Form> = {}
  const known = new Set<Key>()
  const set = (k: Key, v: string | number | null) => {
    ;(f as Record<string, unknown>)[k] = v
    known.add(k)
  }
  if (d.capital) set('capital', toInput(d.capital, USDC))
  if (d.maxBuy) set('maxBuy', toInput(d.maxBuy, USDC))
  if (d.maxSell) set('maxSell', toInput(d.maxSell, MON))
  if (d.dailyBudget) set('dailyBudget', toInput(d.dailyBudget, USDC))
  if (d.dailyTrades) set('dailyTrades', String(d.dailyTrades))
  if (d.slippageBps !== undefined) set('slippage', String(d.slippageBps / 100))
  if (d.durationMinutes) set('durationMinutes', String(d.durationMinutes))
  if (d.intervalMinutes) set('intervalMinutes', d.intervalMinutes)
  if (d.name) f.name = d.name
  return { form: f, known }
}

type Built = { strategy: Strategy | null; errors: Partial<Record<keyof Form, string>>; conflicts: string[] }
function build(f: Form, balance: bigint | null): Built {
  const errors: Built['errors'] = {}
  const conflicts: string[] = []
  const name = f.name.trim()
  const goal = f.goal.trim()
  if (name.length < 1 || name.length > 32)
    errors.name = t('Name must be 1–32 characters.', 'Ad 1–32 karakter olmalı.')
  if (goal.length < 5 || goal.length > 500)
    errors.goal = t('Describe the goal in 5–500 characters.', 'Hedefi 5–500 karakterle yazın.')
  const amt = (k: 'capital' | 'maxBuy' | 'dailyBudget' | 'maxSell', dec: number) => {
    const r = readAmount(f[k], dec)
    if (r.error) errors[k] = r.error
    else if (r.value === null) errors[k] = t('Required.', 'Zorunlu.')
    else if (r.value <= 0n) errors[k] = t('Must be greater than zero.', 'Sıfırdan büyük olmalı.')
    return r.value ?? 0n
  }
  const capital = amt('capital', USDC)
  const maxBuy = amt('maxBuy', USDC)
  const dailyBudget = amt('dailyBudget', USDC)
  const maxSell = amt('maxSell', MON)
  const trades = Number(f.dailyTrades)
  if (!/^\d+$/.test(f.dailyTrades) || trades < 1 || trades > 1000)
    errors.dailyTrades = t('Whole number from 1 to 1000.', '1–1000 arası tam sayı.')
  const slip = parsePercent(f.slippage)
  if (f.slippage.trim() === '' || slip === null || slip > 500)
    errors.slippage = t('0–5% with up to two decimals.', '%0–5, en çok iki ondalık.')
  const dur = Number(f.durationMinutes)
  if (!/^\d+$/.test(f.durationMinutes) || dur < 1 || dur > 43200)
    errors.durationMinutes = t('1 minute to 30 days (43,200 min).', '1 dakika ile 30 gün (43.200 dk) arası.')
  if (![15, 60, 240].includes(f.intervalMinutes ?? 0))
    errors.intervalMinutes = t('Choose 15 min, 1 h or 4 h.', '15 dk, 1 sa veya 4 sa seç.')
  if (!errors.maxBuy && !errors.dailyBudget && maxBuy > dailyBudget)
    conflicts.push(
      t(
        `Max buy per trade (${units(maxBuy)}) is larger than the daily buy budget (${units(dailyBudget)}). Lower the trade size or raise the budget.`,
        `İşlem başına alım (${units(maxBuy)}) günlük bütçeden (${units(dailyBudget)}) büyük. İşlem tutarını düşürün veya bütçeyi artırın.`,
      ),
    )
  if (!errors.maxBuy && !errors.capital && maxBuy > capital)
    conflicts.push(
      t(
        `Max buy per trade (${units(maxBuy)}) is larger than the capital (${units(capital)}).`,
        `İşlem başına alım (${units(maxBuy)}) sermayeden (${units(capital)}) büyük.`,
      ),
    )
  if (balance !== null && !errors.capital && capital > balance)
    conflicts.push(
      t(
        `Capital (${units(capital)}) is more than your wallet balance (${units(balance)} tUSDC). Get test tUSDC from the wallet menu or lower it.`,
        `Sermaye (${units(capital)}) cüzdan bakiyenden (${units(balance)} tUSDC) fazla. Cüzdan menüsünden test tUSDC al veya tutarı düşür.`,
      ),
    )
  if (Object.keys(errors).length || conflicts.length) return { strategy: null, errors, conflicts }
  return {
    errors,
    conflicts,
    strategy: {
      name,
      goal,
      capital: capital.toString(),
      maxBuy: maxBuy.toString(),
      maxSell: maxSell.toString(),
      dailyBudget: dailyBudget.toString(),
      dailyTrades: trades,
      slippageBps: slip!,
      durationMinutes: dur,
      intervalMinutes: f.intervalMinutes!,
    },
  }
}

function Progress({step}:{step:number}){
  return <ol className="progress-line" aria-label={t('Agent setup','Agent kurulumu')}>{[t('Strategy','Strateji'),t('Limits','Sınırlar'),t('Review','Onay')].map((title,i)=>
    <li key={i} aria-current={step===i?'step':undefined} data-past={i<step}><b>{i<step?'✓':i+1}</b>{title}</li>)}</ol>
}
export function Studio() {
  const { state, account, connect, writeBlock, runTx } = useApp()
  const [useGemini, setUseGemini] = useState(false)
  const [form, setForm] = useState<Form>(EMPTY)
  const [step, setStep] = useState<'describe' | 'refine' | 'review' | 'done'>('describe')
  const [known, setKnown] = useState<Set<Key>>(new Set())
  const [questions, setQuestions] = useState<string[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [reviewed, setReviewed] = useState<Strategy | null>(null)
  const [existing, setExisting] = useState<string[]>([])
  const [agree, setAgree] = useState(false)
  const [path, setPath] = useState<Path>('build')
  const [kind, setKind] = useState<External>('algorithmic')
  // The connect path exists only on P0.5 deployments with the shared AMM.
  const connecting = !!state?.amm && path === 'connect'

  const balance = state && account ? big(state.balance) : null
  const lang = language()
  // Validation messages are localized, so they are rebuilt when the language changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const built = useMemo(() => build(form, balance), [form, balance, lang])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  const analyze = async () => {
    setError(null)
    if (form.goal.trim().length < 5) {
      setShowErrors(true)
      return
    }
    setBusy(true)
    try {
      const r = await parseStrategy(form.goal.trim())
      const d = fromDraft(r.draft)
      setForm((f) => ({ ...f, ...d.form, name: f.name || d.form.name || '' }))
      setKnown(d.known)
      setQuestions(r.questions)
      setWarnings(r.warnings)
      setStep('refine')
    } catch (e) {
      setError(
        t(
          `Could not analyze the description: ${friendlyError(e)} You can still set every limit manually.`,
          `Açıklama analiz edilemedi: ${friendlyError(e)} Sınırları yine elle girebilirsin.`,
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  const review = async () => {
    setShowErrors(true)
    if (!built.strategy) return
    setBusy(true)
    setError(null)
    try {
      const normalized = await validateStrategy(connecting
        ? { ...built.strategy, external: kind }
        : useGemini
          ? { ...built.strategy, cloudConsent: 'gemini-3.5-flash-lite' }
          : built.strategy)
      if (connecting && (normalized.external !== kind || normalized.cloudConsent))
        throw Error(t('External agent type was not accepted.', 'Harici agent türü kabul edilmedi.'))
      setReviewed(normalized)
      setAgree(false)
      setStep('review')
      window.scrollTo({ top: 0 })
    } catch (e) {
      setError(
        t(
          `Validation rejected these limits: ${friendlyError(e)}`,
          `Doğrulama bu sınırları reddetti: ${friendlyError(e)}`,
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  const create = async () => {
    if (!reviewed || !account || !agree) return
    setExisting((state?.vaults ?? []).map((v) => v.address))
    const ok = await runTx(t('Create personal agent', 'Kişisel agent oluştur'), [
      {
        label: t(`Create “${reviewed.name}”`, `“${reviewed.name}” oluştur`),
        detail: t(
          'Deploys your vault and registers the version. No funds move yet.',
          'Kasanı kurar ve sürümü kaydeder. Henüz fon hareket etmez.',
        ),
        kind: 'action',
        command: { kind: 'create', strategy: reviewed },
      },
    ])
    // runTx re-reads chain state after the receipt, so the new vault is picked up below.
    if (ok) setStep('done')
  }

  const mine = state?.vaults.filter((v) => v.personal && same(v.owner, account)) ?? []
  const newest =
    mine.find(
      (v) =>
        !existing.includes(v.address) &&
        v.name === reviewed?.name &&
        (reviewed?.external ? v.external === reviewed.external : v.modelBound),
    ) ?? null

  if (step === 'done' && reviewed) return <Created strategy={reviewed} vault={newest} />

  if (step === 'review' && reviewed) {
    return (
      <>
        <button
          className="crumb"
          style={{ background: 'none', border: 0, cursor: 'pointer', padding: 0 }}
          onClick={() => setStep('refine')}
        >
          <ArrowLeft size={14} aria-hidden /> {t('Edit limits', 'Sınırları düzenle')}
        </button>
        <div className="page-head">
          <div>
            <Progress step={2} />
            <h1>{reviewed.name}</h1>
            <p>
              {t(
                'The contract checks these limits on every order.',
                'Sözleşme bu sınırları her emirde denetler.',
              )}
            </p>
          </div>
        </div>
        <div className="split">
          <div className="stack-lg">
            <section className="panel" aria-labelledby="perm-h">
              <div className="panel-head">
                <h2 id="perm-h">{t('Permissions you grant', 'Verdiğin yetkiler')}</h2>
              </div>
              <div className="panel-body">
                <PermissionReview
                  rules={reviewed}
                  mode="personal"
                  chainId={state?.chainId}
                  executor={state?.executor}
                  capital={BigInt(reviewed.capital)}
                  durationLabel={duration(reviewed.durationMinutes)}
                  dangers={[
                    <>
                      <strong>
                        {t('Trades are real test-token swaps.', 'İşlemler gerçek test token takaslarıdır.')}
                      </strong>{' '}
                      {t(
                        'Losses inside these limits cannot be reversed.',
                        'Bu sınırlar içindeki zarar geri alınamaz.',
                      )}
                    </>,
                    <>
                      <strong>
                        {t('Closing this tab does not stop the agent.', 'Sekmeyi kapatmak agentı durdurmaz.')}
                      </strong>{' '}
                      {t(
                        'Pause or revoke it on My Agents; revoking removes executor authority on-chain.',
                        'Agentlarım’dan duraklatabilir veya yetkiyi zincirde kaldırabilirsin.',
                      )}
                    </>,
                  ]}
                />
              </div>
            </section>
            <section className="panel" aria-labelledby="goal-h">
              <div className="panel-head">
                <h2 id="goal-h">{t('Strategy', 'Strateji')}</h2>
                <span className="subtle num" style={{ fontSize: 'var(--fs-xs)' }}>
                  {t('Decision interval', 'Karar aralığı')} · {duration(reviewed.intervalMinutes)}
                </span>
              </div>
              <div className="panel-body stack" style={{ gap: 8 }}>
                <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>
                  <strong>
                    {reviewed.external
                      ? kindLabel(reviewed.external)
                      : reviewed.cloudConsent ? 'Gemini 3.5 Flash-Lite' : 'Apple Foundation Models'}
                  </strong><br />
                  {reviewed.goal}
                </p>
                <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                  {reviewed.external
                    ? t(
                        'Your program sends BUY, SELL or WAIT through the RISKIN API. The same contract limits apply. If it goes offline, nothing trades.',
                        'Programın AL, SAT veya BEKLE kararını RISKIN API üzerinden gönderir. Aynı sözleşme sınırları geçerlidir. Çevrimdışıysa işlem olmaz.',
                      )
                    : t(
                        'Each interval the agent buys, sells, reduces, holds or waits within the caps, with a reason in the timeline. On errors or stale data it waits.',
                        'Kararları ve gerekçeleri işlem akışında görebilirsin. Veri eskiyse veya hata varsa agent bekler.',
                      )}
                </p>
              </div>
            </section>
            {state?.amm && (
              <section className="panel" aria-labelledby="mkt-h">
                <div className="panel-head">
                  <h2 id="mkt-h">{t('Market', 'Piyasa')}</h2>
                </div>
                <div className="panel-body stack" style={{ gap: 8 }}>
                  <AmmTerms />
                  <AmmNote />
                </div>
              </section>
            )}
          </div>
          <aside className="sticky-col">
            <div className="panel panel-pad stack">
              <h2 style={{ fontSize: 'var(--fs-md)' }}>{t('Sign and create', 'İmzala ve oluştur')}</h2>
        <ol className="mini-steps">
                <li data-on="true">
                  {t('Create vault', 'Kasayı oluştur')}{' '}
                  <span className="subtle">· {t('this signature', 'bu imza')}</span>
                </li>
                <li>
                  {t('Approve exact tUSDC', 'Yatıracağın tutara izin ver')}{' '}
                  <span className="subtle">· {t('allowance only', 'yalnız izin')}</span>
                </li>
                <li>
                  {t('Deposit capital', 'Sermayeyi yatır')}{' '}
                  <span className="subtle">· {t('funds move', 'fon hareket eder')}</span>
                </li>
              </ol>
              <Check2 checked={agree} onChange={setAgree}>
                {t(
                  'I authorize trading within these limits for the stated period. I can pause the agent or revoke access.',
                  'Agentın yetki süresince bu sınırlar içinde işlem yapmasını onaylıyorum. Agentı duraklatabilir veya yetkiyi kaldırabilirim.',
                )}
              </Check2>
              {!account ? (
                <button className="btn btn-primary btn-lg btn-block" onClick={() => void connect()}>
                  {t('Connect wallet to sign', 'İmzalamak için cüzdanı bağla')}
                </button>
              ) : (
                <button
                  className="btn btn-primary btn-lg btn-block"
                  disabled={!agree || !!writeBlock}
                  onClick={() => void create()}
                >
                  {t('Sign & create agent', 'İmzala ve agentı oluştur')}
                </button>
              )}
              {writeBlock && account && (
                <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                  {writeBlock}
                </p>
              )}
            </div>
          </aside>
        </div>
      </>
    )
  }

  const err = (k: keyof Form) =>
    showErrors || (k !== 'name' && k !== 'goal' && known.has(k as Key)) ? (built.errors[k] ?? null) : null
  const need = (k: Key) => !known.has(k)

  const fieldFor = (k: Key) => {
    if (k === 'intervalMinutes')
      return (
        <div className="field" key={k}>
          <div className="label" style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
            {label(k)}
          </div>
          <Segmented
            label={label(k)}
            value={form.intervalMinutes ?? 0}
            onChange={(v) => set('intervalMinutes', v)}
            options={[
              { value: 15, label: t('15 min', '15 dk') },
              { value: 60, label: t('1 hour', '1 saat') },
              { value: 240, label: t('4 hours', '4 saat') },
            ]}
          />
          {err(k) && <div className="err">{err(k)}</div>}
        </div>
      )
    const perDay = t('Per UTC day.', 'UTC günü başına.')
    const meta: Record<
      Exclude<Key, 'intervalMinutes'>,
      { unit: string; help?: string; chips?: [string, string][] }
    > = {
      capital: {
        unit: 'tUSDC',
        help:
          balance !== null
            ? t(
                `Wallet: ${units(balance)} tUSDC · deposited later`,
                `Cüzdan: ${units(balance)} tUSDC · sonra yatırılır`,
              )
            : t('Deposited in a separate step.', 'Ayrı bir adımda yatırılır.'),
      },
      maxBuy: { unit: 'tUSDC' },
      maxSell: { unit: 'tMON' },
      dailyBudget: {
        unit: 'tUSDC',
        help: t('Per UTC day. Sells do not restore it.', 'UTC günü başına. Satış bütçeyi geri açmaz.'),
      },
      dailyTrades: {
        unit: t('trades', 'işlem'),
        help: perDay,
        chips: [
          ['2', '2'],
          ['4', '4'],
          ['8', '8'],
        ],
      },
      slippage: {
        unit: '%',
        help: t('Up to 5%.', 'En çok %5.'),
        chips: [
          ['0.5', t('0.5%', '%0,5')],
          ['1', t('1%', '%1')],
          ['3', t('3%', '%3')],
        ],
      },
      durationMinutes: {
        unit: t('min', 'dk'),
        help:
          form.durationMinutes && Number(form.durationMinutes) > 0
            ? t(
                `= ${duration(Number(form.durationMinutes))}, then authority ends.`,
                `= ${duration(Number(form.durationMinutes))}, ardından yetki biter.`,
              )
            : t('Executor authority ends after this.', 'Bu süre sonunda yetki biter.'),
        chips: [
          ['60', t('1 h', '1 sa')],
          ['1440', t('1 day', '1 gün')],
          ['10080', t('7 days', '7 gün')],
        ],
      },
    }
    const m = meta[k]
    return (
      <Field key={k} label={label(k)} error={err(k)} help={m.help}>
        {(id, d) => (
          <div className="stack" style={{ gap: 6 }}>
            <TextInput
              id={id}
              value={form[k] as string}
              onChange={(v) => set(k, v)}
              unit={m.unit}
              invalid={!!err(k)}
              describedBy={d}
              inputMode={k === 'dailyTrades' || k === 'durationMinutes' ? 'numeric' : 'decimal'}
            />
            {m.chips && (
              <div
                className="chips"
                role="group"
                aria-label={t(`Suggested ${label(k)}`, `Önerilen: ${label(k)}`)}
              >
                {m.chips.map(([val, lab]) => (
                  <button
                    type="button"
                    key={val}
                    className="chip"
                    aria-pressed={form[k] === val}
                    onClick={() => set(k, val)}
                  >
                    {lab}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Field>
    )
  }

  const order: Key[] = [
    'capital',
    'maxBuy',
    'dailyBudget',
    'maxSell',
    'dailyTrades',
    'slippage',
    'intervalMinutes',
    'durationMinutes',
  ]
  const missing = order.filter(need)
  const understood = order.filter((k) => !need(k))
  const open = order.filter((k) =>
    k === 'intervalMinutes' ? !form.intervalMinutes : !(form[k] as string).trim(),
  )
  const refining = step === 'refine'

  const describe = (
    <section className="panel" aria-labelledby={refining ? 'desc-h' : undefined}>
      {refining && (
        <div className="panel-head">
          <h2 id="desc-h">{t('Strategy', 'Strateji')}</h2>
        </div>
      )}
      <div className="panel-body stack">
        <Field
          label={t('Agent name', 'Agent adı')}
          error={showErrors ? built.errors.name : null}
          aside={`${form.name.length}/32`}
        >
          {(id, d) => (
            <TextInput
              id={id}
              value={form.name}
              onChange={(v) => set('name', v)}
              inputMode="text"
              maxLength={32}
              placeholder={t('e.g. Pullback Ladder', 'ör. Düşüşte Kademe')}
              invalid={showErrors && !!built.errors.name}
              describedBy={d}
            />
          )}
        </Field>
        <Field
          label={connecting ? t('Strategy description', 'Strateji açıklaması') : t('Goal and style', 'Stratejin')}
          error={showErrors ? built.errors.goal : null}
          aside={`${form.goal.length}/500`}
        >
          {(id, d) => (
            <div className="input-wrap" data-invalid={(showErrors && !!built.errors.goal) || undefined}>
              <textarea
                id={id}
                value={form.goal}
                maxLength={500}
                onChange={(e) => set('goal', e.target.value)}
                aria-describedby={d}
                placeholder={example()}
                rows={refining ? 3 : undefined}
              />
            </div>
          )}
        </Field>
        {!refining && !form.goal && <div className="examples">
          <button type="button" aria-label={t('Use an example · Buy the dip','Örnek kullan · Düşüşte al')} onClick={()=>set('goal',example())}>{t('Buy the dip','Düşüşte al')}</button>
          <button type="button" onClick={()=>set('goal', t('Accumulate tMON gradually. Use at most 10 tUSDC per trade.', 'tMON biriktirmek için kademeli al. Tek işlemde en çok 10 tUSDC kullan.'))}>{t('Accumulate','Kademeli biriktir')}</button>
          <button type="button" onClick={()=>set('goal', t('Wait for a clear pullback in tMON. Use at most 5 tUSDC per trade.', 'tMON fiyatında belirgin bir düşüş bekle. Tek işlemde en çok 5 tUSDC kullan.'))}>{t('Cautious entry','Temkinli al')}</button>
        </div>}
        <div className="btn-row">
          <button
            className={refining ? 'btn' : 'btn btn-primary'}
            disabled={busy || form.goal.trim().length < 5}
            onClick={() => void analyze()}
          >
            {busy && !refining ? <LoaderCircle className="spin" /> : <Sparkle />}{' '}
            {refining ? t('Re-analyze', 'Yeniden analiz et') : t('Analyze description', 'Sınırları çıkar')}
          </button>
          {!refining && (
            <button className="btn btn-ghost" onClick={() => setStep('refine')}>
              {t('Set limits manually', 'Sınırları elle gir')}
            </button>
          )}
        </div>
        {connecting ? <div className="model-choice">
          <span className="eyebrow">{t('Agent type','Agent türü')}</span>
          <Segmented
            label={t('Agent type','Agent türü')}
            value={kind}
            onChange={setKind}
            options={[
              { value: 'algorithmic', label: kindLabel('algorithmic') },
              { value: 'external-ai', label: kindLabel('external-ai') },
            ]}
          />
          <small>{kind === 'algorithmic'
            ? t('Rule-based program you run, such as thresholds or indicators.', 'Eşik veya gösterge gibi kurallarla çalışan, senin çalıştırdığın program.')
            : t('A program you run that asks an AI model of your choice.', 'Senin çalıştırdığın ve seçtiğin bir AI modeline danışan program.')}</small>
          <small>{t('After creation, issue a credential on the agent page. RISKIN runs no code for you and never sees your keys.', 'Oluşturduktan sonra agent sayfasından kimlik bilgisi al. RISKIN senin yerine kod çalıştırmaz, anahtarlarını görmez.')}</small>
        </div> : <div className="model-choice">
          <span className="eyebrow">{t('Decision model','Karar modeli')}</span>
          <strong>{useGemini?'Gemini 3.5 Flash-Lite':'Apple Foundation Models'}</strong>
          <small>{useGemini?t('Google · Cloud','Google · Bulut'):t('Runs on the worker Mac when available.','İşlem servisinin çalıştığı Mac üzerinde, model erişilebilirse çalışır.')}</small>
          {state?.geminiEnabled && <>
            <Check2 checked={useGemini} onChange={setUseGemini}>
              {t('Use Gemini 3.5 Flash-Lite and share my strategy, test balances and limits with Google for this version and its pools.',
                 'Bu sürüm ve havuzları için Gemini 3.5 Flash-Lite kullanmayı ve stratejimi, test bakiyelerimi, sınırlarımı Google ile paylaşmayı onaylıyorum.')}
            </Check2>
            <small>{t('Free Tier data may improve Google products. Keep sensitive information out.', 'Ücretsiz katmanda veriler Google ürünlerini geliştirmek için kullanılabilir. Gizli bilgi girme.')}</small>
          </>}
        </div>}
        {error && <Notice tone="loss">{error}</Notice>}
      </div>
    </section>
  )

  if (!refining)
    return (
      <div className="studio-start">
        <div className="page-head">
          <div>
            <Progress step={0} />
            <h1>{connecting ? t('Connect your agent', 'Agentını bağla') : t('Create an agent', 'Agent oluştur')}</h1>
            <p>
              {connecting
                ? t(
                    'Your program decides; the contract enforces the same limits. You confirm every limit before signing.',
                    'Kararı programın verir, sözleşme aynı sınırları uygular. İşlem sınırlarını imzadan önce sen onaylarsın.',
                  )
                : t(
                    'Describe it in plain words. You confirm every limit before signing.',
                    'Stratejini yaz. İşlem sınırlarını imzadan önce sen onaylarsın.',
                  )}
            </p>
          </div>
        </div>
        {state?.amm && (
          <div className="path-choice" role="group" aria-label={t('How the agent decides', 'Agent nasıl karar verir')}>
            {([
              ['build', t('Build an agent', 'Agent oluştur'), t('Describe a strategy; a RISKIN AI model decides within your limits.', 'Stratejini yaz; RISKIN AI modeli sınırların içinde karar verir.')],
              ['connect', t('Connect your agent', 'Agentını bağla'), t('Run your own program and send decisions through a scoped API credential.', 'Kendi programını çalıştır, kararları kapsamı sınırlı bir API kimlik bilgisiyle gönder.')],
            ] as const).map(([value, title, body]) => (
              <button
                key={value}
                type="button"
                aria-pressed={path === value}
                onClick={() => {
                  setPath(value)
                  setUseGemini(false)
                }}
              >
                <strong>{title}</strong>
                <span>{body}</span>
              </button>
            ))}
          </div>
        )}
        {describe}
      </div>
    )

  return (
    <>
      <div className="page-head">
        <div>
          <Progress step={1} />
          <h1>{t('Set the limits', 'Sınırları belirle')}</h1>
        </div>
      </div>
      <div className="split">
        <div className="stack-lg">
          <section className="panel" aria-labelledby="lim-h">
            <div className="panel-head">
              <h2 id="lim-h">{t('Limits', 'Sınırlar')}</h2>
            </div>
            <div className="panel-body stack-lg">
              {(questions.length > 0 || warnings.length > 0) && (
                <div className="stack" style={{ gap: 8 }}>
                  {questions.length > 0 && (
                    <details className="outcome-details">
                      <summary>
                        {t('Guiding questions', 'Yardımcı sorular')} ({questions.length})
                      </summary>
                      {questions.map((q) => (
                        <div key={q} className="question">
                          <span className="q-mark" aria-hidden>
                            ?
                          </span>
                          <span>{message(q)}</span>
                        </div>
                      ))}
                    </details>
                  )}
                  {warnings.map((w) => (
                    <Notice key={w} tone="warn">
                      {message(w)}
                    </Notice>
                  ))}
                </div>
              )}
              {missing.length > 0 && (
                <div className="stack">
                  {understood.length > 0 && (
                    <div className="eyebrow">{t('Your decision', 'Senin belirleyeceğin sınırlar')}</div>
                  )}
                  <div className="form-grid">{missing.map(fieldFor)}</div>
                </div>
              )}
              {understood.length > 0 && (
                <div className="stack">
                  <div className="eyebrow">
                    {t('From your text · editable', 'Stratejinden · düzenleyebilirsin')}
                  </div>
                  <div className="form-grid">{understood.map(fieldFor)}</div>
                </div>
              )}
              {built.conflicts.length > 0 && (showErrors || understood.length > 0) && (
                <div className="stack" style={{ gap: 8 }} role="alert">
                  {built.conflicts.map((c) => (
                    <Notice key={c} tone="loss" title={t('Conflict.', 'Çelişki.')}>
                      {c}
                    </Notice>
                  ))}
                </div>
              )}
              <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
                {t(
                  'Not supported: leverage, other tokens or open-ended limits.',
                  'Desteklenmez: kaldıraç, başka token veya ucu açık sınır.',
                )}
              </p>
            </div>
          </section>
          {describe}
        </div>
        <aside className="sticky-col">
          <div className="panel panel-pad stack">
            <p className="num" style={{ fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
              {open.length
                ? t(
                    `${open.length} of ${order.length} limits open`,
                    `${order.length} sınırdan ${open.length} tanesi boş`,
                  )
                : t('All limits set', 'Tüm sınırlar dolu')}
            </p>
            <button
              className="btn btn-primary btn-lg btn-block"
              disabled={busy}
              onClick={() => void review()}
            >
              {busy ? <LoaderCircle className="spin" /> : null} {t('Review permissions', 'Yetkileri incele')}
            </button>
            {showErrors && !built.strategy && (
              <p
                className="err"
                style={{ color: 'var(--loss)', fontSize: 'var(--fs-xs)', display: 'flex', gap: 6 }}
              >
                <CircleExclamationPoint size={13} aria-hidden style={{ flex: 'none', marginTop: 2 }} />
                {t('Fix the highlighted fields first.', 'Önce işaretli alanları düzeltin.')}
              </p>
            )}
            <p className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>
              {t(
                'Nothing is signed yet. No leader fee on personal agents.',
                'Henüz imza yok. Kişisel agentta lider ücreti yoktur.',
              )}
            </p>
          </div>
        </aside>
      </div>
    </>
  )
}

function Created({ strategy, vault }: { strategy: Strategy; vault: Vault | null }) {
  const { writeBlock, runTx,state } = useApp()
  const amount = BigInt(strategy.capital)
  const shown = units(amount, 6, 6)
  const fund = () => {
    if (!vault) return
    const steps = []
    if (big(vault.allowance) < amount)
      steps.push({
        label: t(`Approve ${shown} tUSDC for your vault`, `Kasan için ${shown} tUSDC onayla`),
        detail: t('Exact amount; spender is your personal vault', 'Tam tutar; harcayan kişisel kasan'),
        kind: 'approve' as const,
        command: { kind: 'approve' as const, spender: vault.address, amount: amount.toString() },
      })
    steps.push({
      label: t(`Deposit ${shown} tUSDC`, `${shown} tUSDC yatır`),
      detail: t('Moves tUSDC from your wallet into your vault', 'tUSDC cüzdanından kasana geçer'),
      kind: 'action' as const,
      command: { kind: 'deposit' as const, vault: vault.address, amount: amount.toString() },
    })
    void runTx(t('Fund agent', 'Agentı fonla'), steps)
  }
  const funded = vault && big(vault.cash) + big(vault.base) > 0n
  return (
    <div className="created-agent">
      <div className="page-head">
        <div>
          <div className="eyebrow">{t('Agent created', 'Agent oluşturuldu')}</div>
          <h1>{t(`${strategy.name} is registered`, `${strategy.name} kaydedildi`)}</h1>
          <p>
            {t(
              'Your vault and strategy version are on-chain.',
              'Kasan ve strateji sürümün zincire kaydedildi.',
            )}
          </p>
        </div>
      </div>
      <div className="panel panel-pad stack">
        <div className="receipt-summary"><strong>tMON / tUSDC</strong><span>{shown} tUSDC · {duration(strategy.durationMinutes)}</span></div>
        <ol className="mini-steps">
          <li data-done="true">{t('Vault created', 'Kasa oluşturuldu')}</li>
          <li data-on={!funded || undefined} data-done={funded || undefined}>
            {funded ? t('Vault funded', 'Kasaya yatırıldı') : t(`Deposit ${shown} tUSDC`, `${shown} tUSDC yatır`)}
            {!funded && <p className="subtle">{t('Approval only grants permission. The second signature deposits the funds.', 'İlk imza harcama izni verir. İkinci imza tutarı kasaya yatırır.')}</p>}
          </li>
          <li data-on={!!funded && vault?.state !== 'ACTIVE'} data-done={vault?.state==='ACTIVE'}>
            {t(
              `Open the agent and start it · decides every ${duration(strategy.intervalMinutes)}`,
              `Agentı açıp başlat · karar aralığı ${duration(strategy.intervalMinutes)}`,
            )}
          </li>
          {strategy.external && (
            <li>
              {t(
                'Issue an API credential on the agent page and add it to your program',
                'Agent sayfasından API kimlik bilgisi al ve programına ekle',
              )}
            </li>
          )}
        </ol>
        {!vault && (
          <Notice tone="info">
            {t('Waiting for the new vault on-chain…', 'Yeni kasa zincirde bekleniyor…')}
          </Notice>
        )}
        <div className="btn-row">
          {!funded && (
            <button className="btn btn-primary btn-lg" disabled={!vault || !!writeBlock || (vault.endsAt <= (state?.now ?? 0))} onClick={fund}>
              {vault && big(vault.allowance) < amount
                ? t('Approve & deposit', 'Onayla ve yatır')
                : t('Deposit', 'Yatır')}
            </button>
          )}
          {vault && (
            <Link to={`/agents/${vault.address}`} className="btn btn-lg">
              {t('Open agent', 'Agentı aç')}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
