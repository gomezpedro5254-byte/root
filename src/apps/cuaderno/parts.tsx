import { createContext, useContext, useId, type ReactNode } from 'react'
import type { UiLang } from '@root/i18n'
import type { Data, Payment } from './types'
import type { Strings } from './uiText'

/* ---- app context ---- */

export type Tab = 'oggi' | 'cassa' | 'spesa' | 'costi' | 'rapporto'
export type CashSeg = 'incassi' | 'spese' | 'pagare'
export type ShopSeg = 'comprare' | 'scorte' | 'fornitori'
export type ReportSeg = 'settimana' | 'mese'

export interface ExpenseDraft {
  id?: string
  date: string
  fornitoreId: string
  fornitoreNuovo: string
  importo: string
  pagamento: Payment
  scadenza: string
  pagata: boolean
  nota: string
  ocr?: string
  demo?: boolean
  righe: { prodottoId: string; nome: string; unita: string; prezzo: number; riga: string; incl: boolean }[]
}

export type Sheet =
  | { k: 'cash'; date: string }
  | { k: 'expenseStart' }
  | { k: 'expense'; draft: ExpenseDraft }
  | { k: 'supply'; id?: string }
  | { k: 'supplier'; id?: string }
  | { k: 'product'; id?: string }
  | { k: 'order'; supplierId: string }
  | { k: 'quick' }
  | { k: 'settings' }
  | { k: 'start' }

export interface Ctx {
  d: Data
  update: (fn: (d: Data) => Data) => void
  replace: (d: Data) => void
  t: Strings
  lang: UiLang
  today: string
  shop: string
  toast: (msg: string) => void
  open: (s: Sheet | null) => void
  go: (tab: Tab, opts?: { cash?: CashSeg; shop?: ShopSeg; report?: ReportSeg; month?: string; week?: string }) => void
  /** Reads photos / PDFs with a progress overlay; null if cancelled or failed (a toast says why). */
  read: (files: File[]) => Promise<string | null>
}

export const AppCtx = createContext<Ctx | null>(null)
export const useApp = () => useContext(AppCtx)!

/* ---- building blocks ---- */

export type Tone = 'ok' | 'warn' | 'bad' | 'info' | ''

const TONE: Record<Tone, string> = {
  ok: 'border-ink',
  warn: 'border-ink border-l-4',
  bad: 'border-accent border-l-4',
  info: 'border-grid-strong',
  '': 'border-ink',
}

export function Card({ tone = '', className = '', children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <div className={`mb-3 border bg-surface p-4 ${TONE[tone]} ${className}`}>{children}</div>
}

export function Chip({ tone = '', children }: { tone?: Tone; children: ReactNode }) {
  const c =
    tone === 'bad' ? 'bg-accent text-accent-ink' : tone === 'ok' ? 'bg-ink text-paper' : tone === 'warn' ? 'border border-ink' : 'border border-grid-strong text-muted'
  return <span className={`inline-block px-2 py-0.5 text-xs font-bold whitespace-nowrap ${c}`}>{children}</span>
}

/** Large, easy-to-hit button for the shop counter. */
export function Big({
  children,
  onClick,
  variant = 'secondary',
  className = '',
  disabled,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
}) {
  const v =
    variant === 'accent'
      ? 'border-accent bg-accent text-accent-ink hover:bg-[#b32418]'
      : variant === 'primary'
        ? 'border-ink bg-ink text-paper hover:bg-[#333]'
        : variant === 'ghost'
          ? 'border-grid-strong bg-transparent hover:border-ink'
          : 'border-ink bg-surface hover:bg-paper'
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`mb-2 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 border px-4 py-3 text-base font-bold disabled:cursor-default disabled:opacity-40 ${v} ${className}`}
    >
      {children}
    </button>
  )
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="mb-4 grid auto-cols-fr grid-flow-col border border-ink">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={v === value}
          onClick={() => onChange(v)}
          className={`min-h-11 cursor-pointer border-r border-ink px-2 text-sm font-bold last:border-r-0 ${v === value ? 'bg-ink text-paper' : 'bg-surface hover:bg-paper'}`}
        >
          {l}
        </button>
      ))}
    </div>
  )
}

/** Pick one of a few options (big toggle buttons). */
export function Pick<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <fieldset className="mb-3">
      <legend className="root-label mb-1">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === value}
            onClick={() => onChange(v)}
            className={`min-h-11 cursor-pointer border px-3 py-2 text-sm font-bold ${v === value ? 'border-ink bg-ink text-paper' : 'border-grid-strong bg-surface hover:border-ink'}`}
          >
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Nav({ label, onPrev, onNext, nextDisabled, prevLabel, nextLabel }: { label: string; onPrev: () => void; onNext: () => void; nextDisabled?: boolean; prevLabel: string; nextLabel: string }) {
  const btn = 'flex size-11 cursor-pointer items-center justify-center border border-ink bg-surface text-lg hover:bg-paper disabled:cursor-default disabled:opacity-30'
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <button type="button" className={btn} onClick={onPrev} aria-label={prevLabel}>
        ←
      </button>
      <b className="text-center text-lg">{label}</b>
      <button type="button" className={btn} onClick={onNext} disabled={nextDisabled} aria-label={nextLabel}>
        →
      </button>
    </div>
  )
}

export function Kv({ k, v, big }: { k: ReactNode; v: ReactNode; big?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-grid py-2 last:border-b-0">
      <span className="text-sm">{k}</span>
      <b className={`root-mono text-right ${big ? 'text-2xl' : ''}`}>{v}</b>
    </div>
  )
}

export function Lbl({ children }: { children: ReactNode }) {
  return <div className="root-label mb-1">{children}</div>
}

export function BigNum({ children }: { children: ReactNode }) {
  return <div className="root-mono text-3xl font-bold tracking-tight">{children}</div>
}

export function H1({ children }: { children: ReactNode }) {
  return <h2 className="mb-4 text-2xl font-bold tracking-tight">{children}</h2>
}

export function H2({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 mb-2 text-sm font-bold tracking-wide uppercase">{children}</h3>
}

export function Hint({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`mt-1 text-xs text-muted ${className}`}>{children}</p>
}

/** Labelled input (money, text or date). */
export function Field({
  label,
  value,
  onChange,
  type = 'text',
  money,
  placeholder,
  hint,
  max,
  maxLength = 120,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: 'text' | 'date'
  money?: boolean
  placeholder?: string
  hint?: string
  max?: string
  maxLength?: number
}) {
  const id = useId()
  return (
    <div className="mb-3">
      <label htmlFor={id} className="root-label mb-1">
        {label}
      </label>
      <input
        id={id}
        type={type}
        className={`root-input !py-2.5 !text-base ${money || type === 'date' ? 'root-mono' : ''}`}
        value={value}
        max={max}
        maxLength={type === 'text' ? maxLength : undefined}
        inputMode={money ? 'decimal' : undefined}
        placeholder={placeholder ?? (money ? '0.00' : undefined)}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && <Hint>{hint}</Hint>}
    </div>
  )
}

export function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const id = useId()
  return (
    <div className="mb-3">
      <label htmlFor={id} className="root-label mb-1">
        {label}
      </label>
      <select id={id} className="root-input !py-2.5 !text-base" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Opens the system picker (camera on phones) for photos and PDFs. */
export function pickFiles(onFiles: (files: File[]) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*,application/pdf,.pdf'
  input.multiple = true
  input.onchange = () => input.files?.length && onFiles(Array.from(input.files))
  input.click()
}

export async function copyText(text: string, t: Strings, toast: (m: string) => void) {
  try {
    await navigator.clipboard.writeText(text)
    toast(t.copied)
  } catch {
    toast(t.copyFailed)
  }
}
