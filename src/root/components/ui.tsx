import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

/* root/ Design System — base components. Keep them dumb and reusable. */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type="button" className={`root-btn root-btn-${variant} ${className}`} {...props} />
}

export function Field({
  label,
  hint,
  error,
  className = '',
  children,
}: {
  label: string
  hint?: string
  error?: string
  className?: string
  children: (id: string, describedBy: string | undefined) => ReactNode
}) {
  const id = useId()
  const msgId = `${id}-msg`
  const message = error ?? hint
  return (
    <div className={className}>
      <label htmlFor={id} className="root-label mb-1">
        {label}
      </label>
      {children(id, message ? msgId : undefined)}
      {message && (
        <p id={msgId} className={`mt-1 text-xs ${error ? 'text-accent' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  )
}

export function TextInput({
  label,
  value,
  onChange,
  hint,
  error,
  mono,
  placeholder,
  maxLength = 200,
  className,
  inputMode,
  autoComplete = 'off',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  hint?: string
  error?: string
  mono?: boolean
  placeholder?: string
  maxLength?: number
  className?: string
  inputMode?: 'text' | 'numeric' | 'email' | 'tel'
  autoComplete?: string
}) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(id, describedBy) => (
        <input
          id={id}
          className={`root-input ${mono ? 'root-mono' : ''}`}
          value={value}
          placeholder={placeholder}
          maxLength={maxLength}
          inputMode={inputMode}
          autoComplete={autoComplete}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

export function TextArea({
  label,
  value,
  onChange,
  rows = 3,
  maxLength = 2000,
  hint,
  className,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  rows?: number
  maxLength?: number
  hint?: string
  className?: string
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id, describedBy) => (
        <textarea
          id={id}
          className="root-input resize-y"
          rows={rows}
          value={value}
          maxLength={maxLength}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  )
}

export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  disabled,
  hint,
  className,
}: {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (v: T) => void
  disabled?: boolean
  hint?: string
  className?: string
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      {(id, describedBy) => (
        <select
          id={id}
          className="root-input"
          value={String(value)}
          disabled={disabled}
          aria-describedby={describedBy}
          onChange={(e) => {
            const found = options.find((o) => String(o.value) === e.target.value)
            if (found) onChange(found.value)
          }}
        >
          {options.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}

/** Segmented control (radio group) — used for document type, currency, language. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'md',
}: {
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (v: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex border border-ink">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`cursor-pointer border-r border-ink last:border-r-0 ${size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1.5 text-sm'} font-medium transition-colors ${
              active ? 'bg-ink text-paper' : 'bg-surface text-ink hover:bg-grid'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm select-none">
      <input
        type="checkbox"
        className="size-4 cursor-pointer accent-[#111111]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  )
}

/** Numbered section with a hairline rule — the basic grid unit of a root/ form. */
export function Section({ index, title, aside, children }: { index: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-ink pt-3 pb-6">
      <header className="mb-4 flex items-baseline gap-3">
        <span className="root-mono text-xs text-accent">{index}</span>
        <h2 className="text-sm font-bold tracking-wide uppercase">{title}</h2>
        {aside && <div className="ml-auto">{aside}</div>}
      </header>
      {children}
    </section>
  )
}

export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  closeLabel: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="m-auto w-[min(560px,calc(100vw-2rem))] border border-ink bg-surface p-0 text-ink backdrop:bg-[#111111]/40"
    >
      <div className="flex items-center justify-between border-b border-ink px-5 py-3">
        <h2 className="text-sm font-bold tracking-wide uppercase">{title}</h2>
        <Button variant="ghost" onClick={onClose} aria-label={closeLabel}>
          {closeLabel}
        </Button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  )
}
