import { t } from './i18n.ts'
// Pure derivations over the shared Vault type. No money math beyond the shared economy library.
import type { Activity, Address, Vault } from '../../../../packages/shared/types.ts'
import { markToMarket, returnBps, outcome, previewOutcome } from '../../../../packages/shared/economy.ts'

export type Phase = 'joining' | 'starting' | 'trading' | 'closable' | 'settling' | 'settled' | 'cancelled'
export type Tone = 'profit' | 'loss' | 'warn' | 'info' | 'brand' | ''

export const big = (x: string | number | undefined | null) => BigInt(x ?? 0)
export const same = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase()

export function phase(v: Vault, now: number): Phase {
  switch (v.state) {
    case 'FUNDING':
      return now < v.startsAt ? 'joining' : 'starting'
    case 'ACTIVE':
      return now < v.endsAt ? 'trading' : 'closable'
    case 'SETTLEMENT_PENDING':
      return 'settling'
    case 'SETTLED':
      return 'settled'
    case 'CANCELLED':
      return 'cancelled'
    default:
      return now < v.endsAt ? 'trading' : 'closable'
  }
}

export const PHASE: Record<Phase, { label: string; tone: Tone; hint: string }> = {
  joining: {
    get label() {
      return t('Joining open', 'Katılıma açık')
    },
    tone: 'brand',
    get hint() {
      return t(
        'Deposits accepted until the start time. You can cancel before it.',
        'Başlangıca kadar katılabilir veya katılımını iptal edebilirsin.',
      )
    },
  },
  starting: {
    get label() {
      return t('Awaiting activation', 'Başlatılmayı bekliyor')
    },
    tone: 'warn',
    get hint() {
      return t(
        'Joining closed. Anyone can activate, or the round cancels if the minimum was not met.',
        'Katılım kapandı. Herkes dönemi başlatabilir. Alt sınır sağlanmadıysa dönem iptal edilir.',
      )
    },
  },
  trading: {
    get label() {
      return t('Trading', 'İşlemde')
    },
    tone: 'info',
    get hint() {
      return t(
        'Funds are locked. The agent trades within fixed limits until the end time.',
        'Varlıklar kilitli. Agent vade sonuna kadar belirlenen sınırlar içinde işlem yapabilir.',
      )
    },
  },
  closable: {
    get label() {
      return t('Ready to close', 'Kapatılabilir')
    },
    tone: 'warn',
    get hint() {
      return t(
        'Trading time ended. Anyone can start the close; no leader signature needed.',
        'Süre doldu. Herkes kapanışı başlatabilir.',
      )
    },
  },
  settling: {
    get label() {
      return t('Settlement pending', 'Kapanış bekliyor')
    },
    tone: 'warn',
    get hint() {
      return t(
        'Close is retryable. New buys are disabled.',
        'Kapanış tekrar denenebilir. Yeni alım yapılamaz.',
      )
    },
  },
  settled: {
    get label() {
      return t('Settled', 'Kapandı')
    },
    tone: '',
    get hint() {
      return t(
        'Final value is fixed. Each address claims its own amount once.',
        'Sonuç kesinleşti. Her adres hakkını bir kez çekebilir.',
      )
    },
  },
  cancelled: {
    get label() {
      return t('Cancelled · refund eligible', 'İptal · iade hakkı')
    },
    tone: '',
    get hint() {
      return t(
        'Minimum missed or activation expired. Participants can claim full principal. The leader can reclaim collateral.',
        'Alt sınır veya süre koşulu karşılanmadı. Katılımcılar anaparayı, lider teminatı geri alabilir.',
      )
    },
  },
}

export type AgentStatus = { label: string; tone: Tone; live: boolean; hint: string }
export function agentStatus(v: Vault, now: number, workerOnline: boolean): AgentStatus {
  if (v.state === 'REVOKED')
    return {
      label: t('Revoked', 'Yetki kaldırıldı'),
      tone: '',
      live: false,
      hint: now >= v.endsAt ? t('Authorization ended. You can withdraw remaining assets.', 'Yetki süresi doldu. Kalan varlıklarını çekebilirsin.') : t(
        'Executor authority removed on-chain. You can withdraw or re-authorize.',
        'İşlem yetkisi kaldırıldı. Bakiyeni çekebilir veya yeniden yetki verebilirsin.',
      ),
    }
  if (now >= v.endsAt && v.endsAt > 0)
    return {
      label: t('Expired', 'Süresi doldu'),
      tone: '',
      live: false,
      hint: t('Authorization period ended. No new orders.', 'Yetki süresi doldu. Yeni emir verilemez.'),
    }
  if (big(v.cash) === 0n && big(v.base) === 0n)
    return {
      label: t('Waiting for funds', 'Yatırım bekliyor'),
      tone: 'warn',
      live: false,
      hint: t(
        'Deposit test tUSDC so the agent has capital to trade.',
        'İşlemleri başlatmak için test tUSDC yatır.',
      ),
    }
  if (v.state === 'PAUSED')
    return {
      label: t('Paused', 'Duraklatıldı'),
      tone: 'warn',
      live: false,
      hint: t(
        'No new orders. Executor is still authorized until you revoke.',
        'Yeni emir verilemez. İşlem yetkisini ayrıca kaldırabilirsin.',
      ),
    }
  if (!v.modelBound && !v.external)
    return {
      label: t('Controlled test', 'Kontrollü test'),
      tone: 'warn',
      live: false,
      hint: t('No strategy is registered with this worker.', 'Bu serviste kayıtlı strateji yok.'),
    }
  if (!workerOnline)
    return {
      label: t('Worker offline', 'Servis çevrimdışı'),
      tone: 'loss',
      live: false,
      hint: t(
        'The automation service is not responding. Your funds stay in the vault; you can pause or revoke on-chain.',
        'Servis yanıt vermiyor. Varlıklar kasada. Yetkiyi durdurabilir veya kaldırabilirsin.',
      ),
    }
  return {
    label: t('Running', 'Çalışıyor'),
    tone: 'profit',
    live: true,
    hint: t(
      'The agent observes the market and decides within your limits.',
      'Agent belirlediğin sınırlar içinde karar veriyor.',
    ),
  }
}

/** Mark-to-market estimate: cash + base × price. price = tUSDC atomic per 1 tMON. */
export function estimate(v: Vault): bigint {
  return markToMarket(big(v.cash), big(v.base), big(v.price))
}

/** Value used for a vault: final V once settled, otherwise a labeled estimate. */
export function vaultValue(v: Vault): { value: bigint; final: boolean } {
  if (v.state === 'SETTLED') return { value: big(v.value), final: true }
  return { value: estimate(v), final: false }
}

/** Gross round return in bps, (V − P) / P. Null when there is no principal. */
export function grossBps(total: bigint, value: bigint): number | null {
  if (total <= 0n) return null
  return Number(returnBps(total, value))
}

export function terms(v: Vault) {
  return {
    total: big(v.total),
    collateral: big(v.collateral),
    lossBps: BigInt(v.lossBps),
    feeBps: BigInt(v.feeBps),
  }
}

/** Claim breakdown for a participant once settled (shared formula). */
export function claimFor(v: Vault, amount: bigint) {
  const t = terms(v)
  if (t.total <= 0n || amount <= 0n || amount > t.total) return null
  return outcome({ ...t, amount, value: big(v.value) })
}

export type Sim = ReturnType<typeof previewOutcome>
export type SimResult = {
  current: Sim | null
  atCapacity: Sim | null
  error: string | null
  poolTotal: bigint
}

/** Personal preview: planned amount is counted once in the pool total. */
export function simulate(
  v: Pick<Vault, 'total' | 'maxTotal' | 'collateral' | 'lossBps' | 'feeBps'> &
    Partial<Pick<Vault, 'deposited'>>,
  additional: bigint,
  returnBps: number,
): SimResult {
  const base = {
    collateral: big(v.collateral),
    lossBps: BigInt(v.lossBps),
    feeBps: BigInt(v.feeBps),
    returnBps: BigInt(Math.round(returnBps)),
  }
  const maxTotal = big(v.maxTotal)
  const poolTotal = big(v.total) + additional
  const amount = big(v.deposited) + additional
  if (additional <= 0n) return { current: null, atCapacity: null, error: null, poolTotal }
  let current: Sim | null = null
  let atCapacity: Sim | null = null
  let error: string | null = null
  try {
    if (maxTotal > 0n && poolTotal > maxTotal)
      error = t('This amount would exceed the pool capacity.', 'Tutar havuz kapasitesini aşıyor.')
    else current = previewOutcome({ ...base, total: poolTotal, amount })
    if (maxTotal >= amount && maxTotal > 0n) atCapacity = previewOutcome({ ...base, total: maxTotal, amount })
  } catch (e) {
    error = e instanceof Error ? e.message : t('Simulation unavailable', 'Simülasyon kullanılamıyor')
  }
  return { current, atCapacity, error, poolTotal }
}

export type JoinCheck = { ok: boolean; reason: string | null }
export function joinCheck(
  v: Vault,
  opts: { amount: bigint | null; account: Address | null; balance: bigint; now: number },
): JoinCheck {
  const { amount, account, balance, now } = opts
  if (v.personal)
    return { ok: false, reason: t('Personal vaults cannot be joined.', 'Kişisel kasaya katılım kapalı.') }
  if (v.state !== 'FUNDING' || now >= v.startsAt)
    return { ok: false, reason: t('Joining has closed for this round.', 'Bu döneme katılım kapandı.') }
  if (same(v.owner, account))
    return {
      ok: false,
      reason: t('Leaders cannot join their own round as a participant.', 'Lider kendi dönemine katılamaz.'),
    }
  if (amount === null || amount <= 0n) return { ok: false, reason: t('Enter an amount.', 'Tutar gir.') }
  const deposited = big(v.deposited)
  if (deposited + amount < big(v.minWallet))
    return { ok: false, reason: t('Below the minimum per wallet.', 'Cüzdan alt sınırının altında.') }
  if (big(v.maxWallet) > 0n && deposited + amount > big(v.maxWallet))
    return {
      ok: false,
      reason: t(
        'Above the maximum per wallet (including what you already joined).',
        'Toplam yatırımın cüzdan sınırını aşıyor.',
      ),
    }
  if (big(v.maxTotal) > 0n && big(v.total) + amount > big(v.maxTotal))
    return {
      ok: false,
      reason: t(
        'Exceeds remaining pool capacity. Partial deposits are not accepted.',
        'Kalan kapasite yetersiz. Kısmi katılım yok.',
      ),
    }
  if (account && amount > balance)
    return { ok: false, reason: t('Not enough tUSDC in your wallet.', 'Cüzdanda yeterli tUSDC yok.') }
  return { ok: true, reason: null }
}

export type Stage = 'decision' | 'rejected' | 'submitted' | 'confirmed' | 'failed' | 'info'
const NO_TX = new Set(['HOLD', 'WAIT', 'SKIP'])
export function stageOf(a: Activity): Stage {
  const s = (a.status || '').toLowerCase()
  if (s === 'unverified') return 'info'
  if (/reject|denied|refus|blocked|limit/.test(s)) return 'rejected'
  if (/fail|revert|error/.test(s)) return 'failed'
  if (/confirm|success|mined|executed|settled|done/.test(s)) return 'confirmed'
  if (a.source === 'Worker' && !a.hash) return 'info'
  if (/signing|uncertain/.test(s) && !a.hash) return 'info'
  if (/pending|submit|sent|broadcast|uncertain/.test(s)) return 'submitted'
  if (NO_TX.has(a.action.toUpperCase())) return 'decision'
  if (a.hash) return 'submitted'
  return a.source === 'AI' || a.source === 'External' ? 'decision' : 'info'
}

export const STAGE: Record<Stage, { label: string; tone: Tone }> = {
  decision: {
    get label() {
      return t('Decision only · no transaction', 'Karar · işlem yok')
    },
    tone: '',
  },
  rejected: {
    get label() {
      return t('Rejected before sending', 'Gönderilmeden reddedildi')
    },
    tone: 'loss',
  },
  submitted: {
    get label() {
      return t('Submitted · awaiting receipt', 'Gönderildi · makbuz bekleniyor')
    },
    tone: 'info',
  },
  confirmed: {
    get label() {
      return t('Confirmed on-chain', 'Zincirde doğrulandı')
    },
    tone: 'profit',
  },
  failed: {
    get label() {
      return t('Failed on-chain', 'Zincirde başarısız')
    },
    tone: 'loss',
  },
  info: {
    get label() {
      return t('Recorded', 'Kaydedildi')
    },
    tone: '',
  },
}

export const SOURCE: Record<Activity['source'], string> = {
  get AI() {
    return t('AI decision', 'Yapay zekâ kararı')
  },
  get External() {
    return t('External agent', 'Harici agent')
  },
  get Scenario() {
    return t('Scenario test', 'Senaryo testi')
  },
  get Chain() {
    return t('On-chain event', 'Zincir kaydı')
  },
  get Worker() {
    return t('Automation', 'Otomasyon')
  },
}

export function lastDecision(v: Vault): Activity | undefined {
  return v.activity.find((a) => a.source === 'AI' || a.source === 'External' || a.source === 'Worker')
}

/** True when this agent has no settled community round yet. */
export function isNewAgent(all: Vault[], agentId: string) {
  return !all.some((x) => !x.personal && x.agentId === agentId && x.state === 'SETTLED')
}
