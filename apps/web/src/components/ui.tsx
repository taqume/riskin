import { t } from '../lib/i18n.ts'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  Check,
  CircleExclamationPoint,
  Copy,
  ExternalLink,
  Info,
  TriangleExclamationPoint,
  X,
} from 'lucide-react'
import { exact, explorerAddress, short, signed, units, USDC, tone as toneOf } from '../lib/format.ts'
import type { Tone } from '../lib/pool.ts'

/* ---------- Money ---------- */
export function Amount({
  value,
  decimals = USDC,
  frac = 2,
  unit = 'tUSDC',
  className = '',
}: {
  value: bigint | string
  decimals?: number
  frac?: number
  unit?: string | null
  className?: string
}) {
  return (
    <span className={`num ${className}`} title={`${exact(value, decimals)}${unit ? ' ' + unit : ''}`}>
      {units(value, decimals, frac)}
      {unit && (
        <span className="subtle" style={{ fontWeight: 500, marginLeft: 4, fontSize: '0.86em' }}>
          {unit}
        </span>
      )}
    </span>
  )
}

export function Delta({
  value,
  decimals = USDC,
  unit = 'tUSDC',
  className = '',
}: {
  value: bigint
  decimals?: number
  unit?: string | null
  className?: string
}) {
  const t = toneOf(value)
  return (
    <span className={`num ${t} ${className}`} title={`${exact(value, decimals)}${unit ? ' ' + unit : ''}`}>
      {signed(value, decimals)}
      {unit && (
        <span style={{ fontWeight: 500, marginLeft: 4, fontSize: '0.86em', opacity: 0.8 }}>{unit}</span>
      )}
      <span className="sr-only">{value > 0n ? ' gain' : value < 0n ? ' loss' : ' no change'}</span>
    </span>
  )
}

/* ---------- Address ---------- */
export function Addr({ value, chainId, full = false }: { value: string; chainId?: number; full?: boolean }) {
  const [copied, setCopied] = useState(false)
  const href = chainId ? explorerAddress(chainId, value) : null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard blocked: full address is still in the title */
    }
  }
  const text = full ? value : short(value)
  return (
    <span className="addr" title={value} style={full ? { overflowWrap: 'anywhere' } : undefined}>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer">
          {text}
        </a>
      ) : (
        <span>{text}</span>
      )}
      <button
        type="button"
        className="icon-btn"
        onClick={copy}
        aria-label={
          copied ? t('Address copied', 'Adres kopyalandı') : `${t('Copy address', 'Adresi kopyala')} ${value}`
        }
      >
        {copied ? <Check /> : <Copy />}
      </button>
    </span>
  )
}

export function TxLink({ hash, chainId, label }: { hash: string; chainId?: number; label?: string }) {
  const url = chainId === 10143 ? `https://testnet.monadscan.com/tx/${hash}` : null
  if (!url)
    return (
      <span
        className="addr"
        title={`${hash} · ${t('local network, no public explorer', 'yerel ağ, explorer yok')}`}
      >
        {label ?? short(hash, 8, 6)}
      </span>
    )
  return (
    <a
      className="addr"
      href={url}
      target="_blank"
      rel="noreferrer"
      title={hash}
      style={{ textDecoration: 'none' }}
    >
      {label ?? short(hash, 8, 6)} <ExternalLink size={12} aria-hidden />
      <span className="sr-only">{t('(opens Monadscan)', '(Monadscan açılır)')}</span>
    </a>
  )
}

/* ---------- Status ---------- */
export function Status({
  tone = '',
  live = false,
  children,
  icon,
}: {
  tone?: Tone
  live?: boolean
  children: ReactNode
  icon?: ReactNode
}) {
  return (
    <span className="status" data-tone={tone || undefined} data-live={live || undefined}>
      {icon ?? <span className="dot" aria-hidden />}
      {children}
    </span>
  )
}

export function Notice({
  tone = 'info',
  children,
  title,
}: {
  tone?: 'info' | 'warn' | 'loss' | 'brand'
  children: ReactNode
  title?: string
}) {
  const Icon = tone === 'warn' ? TriangleExclamationPoint : tone === 'loss' ? CircleExclamationPoint : Info
  return (
    <div className="notice" data-tone={tone} role={tone === 'loss' ? 'alert' : undefined}>
      <Icon aria-hidden />
      <div>
        {title && <strong>{title} </strong>}
        {children}
      </div>
    </div>
  )
}

/* ---------- Forms ---------- */
export function Field({
  label,
  help,
  error,
  children,
  aside,
  id,
}: {
  label: ReactNode
  help?: ReactNode
  error?: string | null
  children: (id: string, describedBy?: string) => ReactNode
  aside?: ReactNode
  id?: string
}) {
  const auto = useId()
  const fid = id ?? auto
  const helpId = help ? fid + '-help' : undefined
  const errId = error ? fid + '-err' : undefined
  const describedBy = [helpId, errId].filter(Boolean).join(' ') || undefined
  return (
    <div className="field">
      <label htmlFor={fid}>
        <span>{label}</span>
        {aside && (
          <span className="subtle" style={{ fontWeight: 500 }}>
            {aside}
          </span>
        )}
      </label>
      {children(fid, describedBy)}
      {error ? (
        <div className="err" id={errId}>
          <CircleExclamationPoint size={13} aria-hidden style={{ marginTop: 2, flex: 'none' }} />
          {error}
        </div>
      ) : help ? (
        <div className="help" id={helpId}>
          {help}
        </div>
      ) : null}
    </div>
  )
}

export function TextInput({
  id,
  value,
  onChange,
  unit,
  invalid,
  describedBy,
  inputMode = 'decimal',
  placeholder,
  maxLength,
  type = 'text',
  ariaLabel,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  unit?: string
  invalid?: boolean
  describedBy?: string
  inputMode?: 'decimal' | 'numeric' | 'text'
  placeholder?: string
  maxLength?: number
  type?: string
  ariaLabel?: string
}) {
  return (
    <div className="input-wrap" data-invalid={invalid || undefined}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={inputMode}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label={ariaLabel}
        autoComplete="off"
        spellCheck={false}
      />
      {unit && <span className="unit">{unit}</span>}
    </div>
  )
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={String(o.value)}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Check2({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

/* ---------- Meter ---------- */
export function Meter({
  value,
  max,
  tone,
  label,
  mark,
}: {
  value: bigint
  max: bigint
  tone?: 'brand'
  label: string
  mark?: bigint
}) {
  const pct = max > 0n ? Number((value * 10000n) / max) / 100 : 0
  const markPct = mark !== undefined && max > 0n ? Number((mark * 10000n) / max) / 100 : null
  return (
    <div
      className="meter"
      data-tone={tone}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.min(100, pct))}
    >
      <span style={{ width: `${Math.min(100, pct)}%` }} />
      {markPct !== null && (
        <i className="mark" style={{ left: `calc(${Math.min(100, markPct)}% - 1px)` }} aria-hidden />
      )}
    </div>
  )
}

/* ---------- Empty / loading ---------- */
export function Empty({
  title,
  children,
  actions,
}: {
  title: string
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {actions && <div className="btn-row">{actions}</div>}
    </div>
  )
}

export function Skeleton({ h = 14, w = '100%' }: { h?: number; w?: number | string }) {
  return <div className="skel" style={{ height: h, width: w }} aria-hidden />
}

export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div className="panel panel-pad stack" aria-busy="true" aria-label={t('Loading', 'Yükleniyor')}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} h={i === 0 ? 22 : 14} w={i === 0 ? '40%' : `${90 - i * 12}%`} />
      ))}
    </div>
  )
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  dismissable = true,
  labelledBy,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  dismissable?: boolean
  labelledBy?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const auto = useId()
  const hid = labelledBy ?? auto
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={hid}
      onCancel={(e) => {
        e.preventDefault()
        if (dismissable) onClose()
      }}
      onClick={(e) => {
        if (dismissable && e.target === ref.current) onClose()
      }}
    >
      {open && (
        <>
          <div className="modal-head">
            <h2 id={hid}>{title}</h2>
            {dismissable && (
              <button
                type="button"
                className="icon-btn"
                onClick={onClose}
                aria-label={t('Close dialog', 'Pencereyi kapat')}
              >
                <X />
              </button>
            )}
          </div>
          <div className="modal-body">{children}</div>
        </>
      )}
    </dialog>
  )
}

export function Stat({
  label,
  children,
  hint,
  icon,
}: {
  label: ReactNode
  children: ReactNode
  hint?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="stat">
      <div className="label">
        {icon}
        {label}
      </div>
      <div className="value">{children}</div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  )
}
