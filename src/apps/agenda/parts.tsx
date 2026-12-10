import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react'
import type { UiLang } from '@root/i18n'
import type { Data, MoveType, Reason } from './types'
import type { Strings } from './uiText'
import { getImage } from './lib/files'
import { TIMES, WEEK } from './lib/time'

/* ---- app context ---- */

export type Tab = 'oggi' | 'bimbi' | 'ore' | 'copia'

export type Sheet =
  | { k: 'item'; date: string; key: string }
  | { k: 'extra'; date: string }
  | { k: 'kid'; id?: string }
  | { k: 'reminder'; date: string }
  | { k: 'note'; date: string; mode: 'mano' | 'foto'; reminder?: { time: string; reason: Reason } }
  | { k: 'viewNote'; id: string }
  | { k: 'pay'; kidId: string }
  | { k: 'hours'; kidId: string }
  | { k: 'qrShow' }
  | { k: 'qrRead' }
  | { k: 'tour'; step: number }
  | { k: 'settings' }

export interface Ctx {
  d: Data
  update: (fn: (d: Data) => Data) => void
  replace: (d: Data) => void
  t: Strings
  lang: UiLang
  setLang: (l: UiLang) => void
  today: string
  date: string
  setDate: (d: string) => void
  nowMin: number
  toast: (msg: string) => void
  open: (s: Sheet | null) => void
  go: (tab: Tab) => void
  /** Bumped when note images change, so thumbnails reload. */
  imgRev: number
  bumpImg: () => void
}

export const AppCtx = createContext<Ctx | null>(null)
export const useApp = () => useContext(AppCtx)!

export const LOCALE: Record<UiLang, string> = { it: 'it-CH', de: 'de-CH', fr: 'fr-CH', en: 'en-GB', es: 'es' }

export const chf = (n: number, lang: UiLang) =>
  `CHF ${new Intl.NumberFormat(lang === 'fr' ? 'fr-CH' : 'de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)}`

export function dayLabel(date: string, lang: UiLang, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) {
  const [y, m, dd] = date.split('-').map(Number)
  const s = new Intl.DateTimeFormat(LOCALE[lang], opts).format(new Date(y!, m! - 1, dd!))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const weekdayShort = (wd: number, lang: UiLang) => new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'short' }).format(new Date(2026, 10, 1 + wd)) // 1 Nov 2026 is a Sunday

/* ---- building blocks (same look as the other root/ apps) ---- */

export function Card({ className = '', accent, children }: { className?: string; accent?: boolean; children: ReactNode }) {
  return <div className={`mb-3 border bg-surface p-4 ${accent ? 'border-accent border-l-4' : 'border-ink'} ${className}`}>{children}</div>
}

export function Chip({ strong, children }: { strong?: boolean; children: ReactNode }) {
  return <span className={`inline-block px-2 py-0.5 text-xs font-bold whitespace-nowrap ${strong ? 'bg-accent text-accent-ink' : 'border border-grid-strong text-muted'}`}>{children}</span>
}

export function Big({
  children,
  onClick,
  variant = 'secondary',
  className = '',
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  className?: string
  disabled?: boolean
}) {
  const v =
    variant === 'primary'
      ? 'border-ink bg-ink text-paper hover:border-accent hover:bg-accent'
      : variant === 'ghost'
        ? 'border-grid-strong bg-transparent hover:border-ink'
        : variant === 'danger'
          ? 'border-grid-strong bg-surface text-accent hover:border-accent'
          : 'border-ink bg-surface hover:bg-paper'
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 border px-4 py-2.5 text-base font-bold disabled:cursor-default disabled:opacity-40 ${v} ${className}`}
    >
      {children}
    </button>
  )
}

export function Small({ children, onClick, danger, pressed, label }: { children: ReactNode; onClick: () => void; danger?: boolean; pressed?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
      className={`min-h-11 cursor-pointer border px-3 py-1.5 text-sm font-bold ${
        pressed ? 'border-ink bg-ink text-paper' : danger ? 'border-grid-strong bg-surface text-accent hover:border-accent' : 'border-grid-strong bg-surface hover:border-ink'
      }`}
    >
      {children}
    </button>
  )
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col border border-ink">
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

export function H1({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-2xl font-bold tracking-tight">{children}</h2>
      {aside}
    </div>
  )
}

export function H2({ children }: { children: ReactNode }) {
  return <h3 className="mt-6 mb-2 text-sm font-bold tracking-wide uppercase">{children}</h3>
}

export function Hint({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`mt-1 text-sm text-muted ${className}`}>{children}</p>
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="border border-dashed border-grid-strong bg-surface p-4 text-sm text-muted">{children}</p>
}

export function Field({ label, value, onChange, placeholder, maxLength = 120, mono, inputMode }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; mono?: boolean; inputMode?: 'decimal' }) {
  const id = useId()
  return (
    <div className="mb-3">
      <label htmlFor={id} className="root-label mb-1">
        {label}
      </label>
      <input
        id={id}
        className={`root-input !py-2.5 !text-base ${mono ? 'root-mono' : ''}`}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

export function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const id = useId()
  return (
    <div className="mb-3 min-w-0">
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

/** Time picker: only half hours between 06:00 and 22:00. */
export function TimePick({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const opts: [string, string][] = TIMES.map((x) => [x, x])
  if (!TIMES.includes(value)) opts.unshift([value, value])
  return <Choice label={label} value={value} onChange={onChange} options={opts} />
}

export function TypePick({ value, onChange }: { value: MoveType; onChange: (v: MoveType) => void }) {
  const { t } = useApp()
  return <Choice label={t.what} value={value} onChange={(v) => onChange(v as MoveType)} options={Object.entries(t.moves) as [string, string][]} />
}

/** Week days as toggle buttons, Monday first. */
export function DaysPick({ label, value, onChange, allowed }: { label: string; value: number[]; onChange: (v: number[]) => void; allowed?: number[] }) {
  const { lang } = useApp()
  return (
    <fieldset className="mb-3">
      <legend className="root-label mb-1">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {WEEK.filter((w) => !allowed || allowed.includes(w)).map((w) => {
          const on = value.includes(w)
          return (
            <button
              key={w}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((x) => x !== w) : [...value, w])}
              className={`min-h-11 min-w-12 cursor-pointer border px-2 text-sm font-bold capitalize ${on ? 'border-ink bg-ink text-paper' : 'border-grid-strong bg-surface hover:border-ink'}`}
            >
              {weekdayShort(w, lang)}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** A stored note image (from IndexedDB) as an <img>. */
export function NoteImg({ id, alt, className = '' }: { id: string; alt: string; className?: string }) {
  const { imgRev } = useApp()
  const [url, setUrl] = useState('')
  useEffect(() => {
    let u = ''
    let live = true
    getImage(id)
      .then((b) => {
        if (b && live) {
          u = URL.createObjectURL(b)
          setUrl(u)
        }
      })
      .catch(() => {})
    return () => {
      live = false
      if (u) URL.revokeObjectURL(u)
    }
  }, [id, imgRev])
  return url ? <img src={url} alt={alt} className={className} /> : <div className={`bg-paper ${className}`} aria-label={alt} />
}

export const Icon = ({ d, className = 'size-5' }: { d: string; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0 fill-none stroke-current stroke-2`} aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

export const ICON = {
  oggi: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  bimbi: 'M9 8a3 3 0 1 0 0-.01M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M17 11a2.5 2.5 0 1 0 0-.01M16 14.5c2.8 0 5 2 5 5',
  ore: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  copia: 'M12 4v10M8 10l4 4 4-4M4 16v4h16v-4',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  pen: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12l5 5 9-10',
}
