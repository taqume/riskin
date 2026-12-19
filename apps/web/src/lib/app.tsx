import { message, walletError } from './messages.ts'
import { t, useLanguage } from './i18n.ts'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type { Address, Command, State } from '../../../../packages/shared/types.ts'
import * as chain from '../../../../packages/chain/browser.ts'

export type StepStatus = 'idle' | 'signing' | 'submitted' | 'confirmed' | 'failed'
export type StepDef = { label: string; detail?: string; kind: 'approve' | 'action'; command: Command }
export type StepRun = StepDef & { status: StepStatus; hash?: Address; note?: string }
export type TxRun = { title: string; steps: StepRun[]; error: string | null; done: boolean; synced: boolean }

const SUPPORTED = new Set([10143, 31337])
const PENDING_KEY = 'riskin.pendingTx'

/* ---------- Chain clock: estimated chain time, ticking once per second ---------- */
let clockBase = { chain: 0, at: 0 }
const clockSubs = new Set<() => void>()
let tick = 0
if (typeof window !== 'undefined')
  setInterval(() => {
    tick++
    clockSubs.forEach((f) => f())
  }, 1000)
export function useNow(): number {
  useSyncExternalStore(
    (cb) => {
      clockSubs.add(cb)
      return () => clockSubs.delete(cb)
    },
    () => tick,
  )
  if (!clockBase.at) return Math.floor(Date.now() / 1000)
  return clockBase.chain + Math.floor((Date.now() - clockBase.at) / 1000)
}

/* ---------- Error language ---------- */
export function friendlyError(e: unknown): string {
  if (e instanceof Error && e.message === 'Wallet submission rate limited')
    return t(
      'Wallet RPC limit reached during submission. Check wallet activity before retrying. If it persists, change the Monad Testnet RPC in your wallet.',
      'Gönderim sırasında cüzdanın RPC sınırına ulaşıldı. Tekrar denemeden önce cüzdan geçmişini kontrol et. Sorun sürerse cüzdanındaki Monad Testnet RPC adresini değiştir.',
    )
  if (e instanceof Error && e.name === 'TimeoutError')
    return t('Network timed out. Refresh the vault.', 'Ağ yanıtı gecikti. Kasa durumunu yenile.')
  const raw = e && typeof e === 'object' && (!(e instanceof Error) || 'code' in e)
    ? walletError(e)
    : e instanceof Error ? e.message : String(e ?? t('Unknown error', 'Bilinmeyen hata'))
  const m = raw.toLowerCase()
  if (/user rejected|user denied|rejected the request|denied transaction|cancel/.test(m))
    return t(
      'Signature rejected in your wallet. Nothing was sent and no balance changed.',
      'İmza reddedildi. Bu adımda işlem gönderilmedi.',
    )
  if (/insufficient funds|gas required exceeds|intrinsic gas/.test(m))
    return t(
      'Not enough test MON for gas. Get test MON from the Monad faucet, then retry.',
      'İşlem ücreti için test MON bakiyesi yetersiz.',
    )
  if (/allowance|erc20insufficientallowance/.test(m))
    return t(
      'Token approval is lower than the amount. Approve again, then retry.',
      'Harcama izni yetersiz. Tutarı yeniden onayla.',
    )
  if (/erc20insufficientbalance|transfer amount exceeds balance|insufficient balance/.test(m))
    return t('Not enough tUSDC in your wallet for this amount.', 'Cüzdanında yeterli tUSDC yok.')
  if (/capacityexceeded|capacity/.test(m))
    return t(
      'Pool capacity would be exceeded. The full transaction was rejected; no funds moved.',
      'Havuz kapasitesi aşılıyor. Katılım reddedildi, token aktarılmadı.',
    )
  if (/fundingclosed|funding closed/.test(m))
    return t('Joining has closed for this round.', 'Bu döneme katılım kapandı.')
  if (/notsettled/.test(m)) return t('This round is not settled yet.', 'Bu dönem henüz kapanmadı.')
  if (/alreadyclaimed/.test(m))
    return t(
      'This claim was already paid. A second payment is not possible.',
      'Bu hak ediş ödendi. Tekrar çekilemez.',
    )
  if (/unauthorized/.test(m))
    return t('This wallet is not allowed to perform this action.', 'Cüzdanın bu işlem için yetkili değil.')
  if (/invalidterms/.test(m))
    return t(
      'The contract rejected these terms. Check the highlighted limits.',
      'Sözleşme koşulları reddetti. Sınırları kontrol et.',
    )
  if (/chain|network/.test(m) && /mismatch|wrong|unsupported/.test(m))
    return t(
      'Your wallet is on the wrong network. Switch networks and retry.',
      'Cüzdanın yanlış ağda. Ağı değiştirip tekrar dene.',
    )
  if (/no wallet|ethereum|provider|injected wallet/.test(m))
    return t(
      'No browser wallet found. Install or unlock an EVM wallet to sign.',
      'Cüzdan bulunamadı. Bir EVM cüzdanı yükle veya kilidini aç.',
    )
  return message(raw.length > 180 ? raw.slice(0, 177) + '…' : raw)
}

function stepStatusFrom(status: string, hash?: Address): StepStatus {
  const s = status.toLowerCase()
  if (/fail|revert|error/.test(s)) return 'failed'
  if (/confirm|success|mined|receipt ok/.test(s)) return 'confirmed'
  if (hash || /submit|sent|pending|broadcast/.test(s)) return 'submitted'
  return 'signing'
}

type Ctx = {
  state: State | null
  loading: boolean
  loadError: string | null
  loadedAt: number
  walletEpoch: number
  account: Address | null
  walletChain: number | null
  connecting: boolean
  connect: () => Promise<void>
  disconnect: () => void
  refresh: () => Promise<State | null>
  writeBlock: string | null
  tx: TxRun | null
  runTx: (title: string, steps: StepDef[]) => Promise<boolean>
  closeTx: () => void
  pending: { hash: Address; owner?:Address; label: string; chainId?: number } | null
  notice: string | null
  flash: (msg: string) => void
}

const AppCtx = createContext<Ctx | null>(null)
export const useApp = () => {
  const c = useContext(AppCtx)
  if (!c) throw Error('AppProvider missing')
  return c
}

function readPending() {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY)
    return raw ? (JSON.parse(raw) as Ctx['pending']) : null
  } catch {
    return null
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadedAt, setLoadedAt] = useState(0)
  const [account, setAccount] = useState<Address | null>(null)
  const [walletChain, setWalletChain] = useState<number | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [tx, setTx] = useState<TxRun | null>(null)
  const [pending, setPending] = useState<Ctx['pending']>(readPending)
  const [notice, setNotice] = useState<string | null>(null)
  const [walletEpoch,advanceEpoch]=useState(0)
  const accountRef = useRef<Address | null>(null)
  accountRef.current = account
  const busy = useRef(false)

  const refreshId = useRef(0)
  const refreshing = useRef(false)
  const refresh = useCallback(async (who?: Address | null) => {
    const requestId = ++refreshId.current
    refreshing.current = true
    try {
      const selected = who === undefined ? accountRef.current : who
      const next = await chain.loadState(selected ?? undefined)
      if (requestId !== refreshId.current || selected !== accountRef.current) return null
      setState(next)
      setLoadError(null)
      const at = Date.now()
      setLoadedAt(at)
      clockBase = { chain: next.now, at }
      return next
    } catch (e) {
      if (requestId === refreshId.current) setLoadError(friendlyError(e))
      return null
    } finally {
      if (requestId === refreshId.current) {
        refreshing.current = false
        setLoading(false)
      }
    }
  }, [])

  const clearWallet = useCallback(() => {
    if(accountRef.current) advanceEpoch(n=>n+1)
    setState(null)
    setLoading(true)
    setNotice(null)
    setTx(null)
    setAccount(null)
    accountRef.current = null
    setWalletChain(null)
    void refresh(null)
  }, [refresh])

  useEffect(() => {
    void refresh(null)
    const off = chain.listen(() => {
      // Account or chain changed in the wallet: drop the session, re-read network and public state.
      clearWallet()
    })
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible' && !busy.current && !refreshing.current) void refresh()
    }, 15000)
    return () => {
      off()
      clearInterval(poll)
    }
  }, [refresh])

  const connect = useCallback(async () => {
    setConnecting(true)
    try {
      const a = await chain.connect()
      const id = await chain.network()
      setAccount(a)
      accountRef.current = a
      setWalletChain(id)
      setState(null)
      setLoading(true)
      const current = await refresh(a)
      if (current?.chainId === id) {
        const recovered = await chain.resume(a, id, (status, hash) => {
          if (hash && status !== 'Confirmed') savePending({ hash, owner:a, label:t('View transaction','İşlemi gör'), chainId:id })
        })
        if (accountRef.current !== a) return
        if (recovered) {
          savePending(null)
          setNotice(
            t(
              'Previous transaction confirmed. Check balances before continuing.',
              'Önceki işlem onaylandı. Bakiyeleri kontrol et.',
            ),
          )
          await refresh(a)
        }
      }
    } catch (e) {
      if(e instanceof Error && e.message === 'Transaction reverted' && readPending()?.owner === accountRef.current)savePending(null)
      setNotice(friendlyError(e))
    } finally {
      setConnecting(false)
    }
  }, [refresh])

  const disconnect = clearWallet

  const lang = useLanguage()
  const writeBlock = useMemo(() => {
    if (!account) return t('Connect a wallet to sign transactions.', 'İmza için cüzdanını bağla.')
    if (loadError)
      return t('Signing paused until chain data refreshes.', 'Zincir verileri yenilenene kadar imza kapalı.')
    if (pending?.owner === account && pending.chainId===walletChain) return t('Check the previous transaction first.', 'Önce son işlem sonucunu kontrol et.')
    if (!state || walletChain === null)
      return t(
        'Reconnect to verify wallet and chain state.',
        'Cüzdanı ve ağı doğrulamak için yeniden bağlan.',
      )
    if (walletChain === 143)
      return t(
        'Monad mainnet is not supported. Switch your wallet to Monad Testnet (10143).',
        'Monad ana ağı desteklenmiyor. Monad Testnet’e (10143) geç.',
      )
    if (walletChain !== null && !SUPPORTED.has(walletChain))
      return t(
        `Wallet chain ${walletChain}. Switch to ${state.chainId}.`,
        `Cüzdan ağı ${walletChain}. ${state.chainId} ağına geç.`,
      )
    if (state.chainId === 31337 && walletChain === 10143)
      return t('Local Anvil preview. Keep your wallet on Monad Testnet and open the testnet preview.', 'Yerel Anvil önizlemesi. Cüzdanın Monad Testnet’te kalsın.')
    if (state && walletChain !== null && walletChain !== state.chainId)
      return t(
        `Wallet is on chain ${walletChain}. Switch to ${state.chainId} to sign.`,
        `Cüzdan ağı ${walletChain}. İmza için ${state.chainId} ağına geç.`,
      )
    if (tx && !tx.done) return t('A transaction is in progress.', 'İşlem sürüyor.')
    return null
  }, [account, walletChain, state, tx, loadError, lang, pending])

  const savePending = (p: Ctx['pending']) => {
    setPending(p)
    try {
      if (p) sessionStorage.setItem(PENDING_KEY, JSON.stringify(p))
      else sessionStorage.removeItem(PENDING_KEY)
    } catch {
      /* storage unavailable: progress still shown in the dialog */
    }
  }

  // A receipt can arrive after the wallet dialog closes or after a reload.
  // Reconcile only this hash, without requesting an account or resuming other steps.
  useEffect(() => {
    if (pending?.chainId !== 10143 || state?.chainId !== 10143 || busy.current) return
    let cancelled = false
    const { hash } = pending
    void chain.testnetReceipt(hash).then(receipt => {
      if (!receipt || cancelled || busy.current || BigInt(receipt.blockNumber) > BigInt(state.block)) return
      chain.clearReceipt(receipt.from, 10143, hash)
      savePending(null)
      const ok = receipt.status === '0x1'
      const result = ok ? t('Receipt confirmed', 'Makbuz doğrulandı') : t('Transaction reverted', 'İşlem geri alındı')
      if (accountRef.current && receipt.from.toLowerCase() === accountRef.current.toLowerCase()) setNotice(result)
      setTx(current => {
        if (!current?.done || !current.steps.some(step => step.hash === hash && step.status === 'submitted')) return current
        const complete = ok && current.steps.every(step => step.hash === hash || step.status === 'confirmed')
        return {
          ...current, synced: complete,
          error: complete ? null : ok ? t('Review remaining steps.', 'Kalan adımları kontrol et.') : result,
          steps: current.steps.map(step => step.hash === hash ?
            { ...step, status: ok ? 'confirmed' : 'failed', note: result } : step),
        }
      })
    }).catch(() => { /* Keep the hash for the next state refresh. */ })
    return () => { cancelled = true }
  }, [pending, state?.block, state?.chainId, tx?.done])

  const runTx = useCallback(
    async (title: string, steps: StepDef[]) => {
      if (busy.current || !accountRef.current) return false
      busy.current = true
      const who = accountRef.current
      const run: TxRun = {
        title,
        steps: steps.map((s) => ({ ...s, status: 'idle' })),
        error: null,
        done: false,
        synced: false,
      }
      setTx(run)
      let awaitingReceipt = false
      const patch = (i: number, p: Partial<StepRun>) =>
        setTx((t) => t && { ...t, steps: t.steps.map((s, j) => (j === i ? { ...s, ...p } : s)) })
      try {
        // Re-check the wallet network right before any write.
        const net = await chain.network()
        setWalletChain(net)
        if (!SUPPORTED.has(net) || (state && net !== state.chainId))
          throw Error(t('Wrong network: chain mismatch', 'Cüzdan farklı bir ağda.'))
        for (let i = 0; i < steps.length; i++) {
          if (accountRef.current !== who) return false
          patch(i, { status: 'signing', note: t('Confirm in your wallet', 'Cüzdanda onayla') })
          const hash = await chain.transact(who, steps[i].command, (status, h) => {
            const st = stepStatusFrom(status, h)
            patch(i, { status: st === 'confirmed' ? 'submitted' : st, hash: h, note: status })
            if (h) {
              awaitingReceipt = st !== 'confirmed'
              savePending(awaitingReceipt ? { hash: h, owner:who, label: steps[i].label, chainId: net } : null)
            }
          })
          patch(i, { status: 'confirmed', hash, note: t('Receipt confirmed', 'Makbuz doğrulandı') })
          savePending(null)
          if (accountRef.current !== who) return false
          if (!(await refresh(who))) {
            setTx(
              (progress) =>
                progress && {
                  ...progress,
                  done: true,
                  synced: false,
                  error: t(
                    'Receipt confirmed. Balance refresh failed. Check the chain before continuing.',
                    'Makbuz doğrulandı, bakiye yenilenemedi. Zinciri kontrol et.',
                  ),
                },
            )
            return false
          }
        }
        setTx((t) => t && { ...t, done: true, synced: true })
        return true
      } catch (e) {
        // A wallet or network error after broadcast is not proof of failure.
        // Never use a localized display message to decide whether a hash is still pending.
        const reverted = e instanceof Error && e.message === 'Transaction reverted'
        if (reverted) savePending(null)
        const uncertain = awaitingReceipt && !reverted
        const msg = uncertain
          ? t(
              'Sent. Receipt unavailable. Check the original network before retrying.',
              'Gönderildi. Makbuz alınamadı. Tekrar denemeden önce işlemi gönderdiğin ağda kontrol et.',
            )
          : friendlyError(e)
        setTx(
          (t) =>
            t && {
              ...t,
              done: true,
              error: msg,
              steps: t.steps.map((s) =>
                s.status === 'signing' || s.status === 'submitted'
                  ? { ...s, status: uncertain ? 'submitted' : 'failed', note: undefined }
                  : s,
              ),
            },
        )
        if(accountRef.current===who) void refresh(who)
        return false
      } finally {
        busy.current = false
      }
    },
    [refresh, state],
  )

  const value: Ctx = {
    walletEpoch,
    state,
    loading,
    loadError,
    loadedAt,
    account,
    walletChain,
    connecting,
    connect,
    disconnect,
    refresh: () => refresh(),
    writeBlock,
    tx,
    runTx,
    closeTx: () => setTx((t) => (t && !t.done ? t : null)),
    pending,
    notice,
    flash: setNotice,
  }
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>
}
