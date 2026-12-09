import { useStrings } from '@root/i18n'
import { Button, Checkbox } from '@root/components/ui'
import { formatMoney } from '../lib/format'
import { lineTotal, type Totals } from '../lib/totals'
import { emptyItem } from '../store'
import { VAT_RATES, type Currency, type LineItem } from '../types'
import { UI_TEXT } from '../uiText'

function NumberCell({
  value,
  onChange,
  label,
  step = 'any',
  className = '',
}: {
  value: number
  onChange: (n: number) => void
  label: string
  step?: string
  className?: string
}) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      aria-label={label}
      className={`root-input root-mono text-right ${className}`}
      value={Number.isFinite(value) ? value : ''}
      onChange={(e) => {
        const n = e.target.value === '' ? 0 : Number(e.target.value)
        if (Number.isFinite(n)) onChange(n)
      }}
    />
  )
}

export function ItemsEditor({
  items,
  onChange,
  vatEnabled,
  onVatEnabled,
  round5,
  onRound5,
  currency,
  totals,
}: {
  items: LineItem[]
  onChange: (items: LineItem[]) => void
  vatEnabled: boolean
  onVatEnabled: (v: boolean) => void
  round5: boolean
  onRound5: (v: boolean) => void
  currency: Currency
  totals: Totals
}) {
  const t = useStrings(UI_TEXT)
  const update = (id: string, patch: Partial<LineItem>) =>
    onChange(items.map((it) => (it.id === id ? { ...it, ...patch } : it)))

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-2">
        <Checkbox label={t.vatEnabled} checked={vatEnabled} onChange={onVatEnabled} />
        {currency === 'CHF' && <Checkbox label={t.round5} checked={round5} onChange={onRound5} />}
      </div>

      <div
        className={`hidden gap-2 border-b border-ink pb-1 sm:grid ${vatEnabled ? 'sm:grid-cols-[1fr_4.5rem_6.5rem_5.5rem_6.5rem_2rem]' : 'sm:grid-cols-[1fr_4.5rem_6.5rem_6.5rem_2rem]'}`}
      >
        <span className="root-label">{t.description}</span>
        <span className="root-label text-right">{t.qty}</span>
        <span className="root-label text-right">{t.unitPrice}</span>
        {vatEnabled && <span className="root-label text-right">{t.vat}</span>}
        <span className="root-label text-right">{t.lineTotal}</span>
        <span />
      </div>

      <ol>
        {items.map((item, i) => (
          <li
            key={item.id}
            className={`grid grid-cols-[1fr_1fr] gap-2 border-b border-grid py-2 sm:items-start ${vatEnabled ? 'sm:grid-cols-[1fr_4.5rem_6.5rem_5.5rem_6.5rem_2rem]' : 'sm:grid-cols-[1fr_4.5rem_6.5rem_6.5rem_2rem]'}`}
          >
            <textarea
              aria-label={`${t.description} ${i + 1}`}
              className="root-input col-span-2 min-h-[2.1rem] resize-y sm:col-span-1"
              rows={1}
              maxLength={500}
              value={item.description}
              onChange={(e) => update(item.id, { description: e.target.value })}
            />
            <NumberCell label={`${t.qty} ${i + 1}`} value={item.quantity} onChange={(n) => update(item.id, { quantity: n })} />
            <NumberCell
              label={`${t.unitPrice} ${i + 1}`}
              step="0.05"
              value={item.unitPrice}
              onChange={(n) => update(item.id, { unitPrice: n })}
            />
            {vatEnabled && (
              <select
                aria-label={`${t.vat} ${i + 1}`}
                className="root-input root-mono text-right"
                value={item.vatRate}
                onChange={(e) => update(item.id, { vatRate: VAT_RATES.find((r) => String(r) === e.target.value) ?? 0 })}
              >
                {VAT_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r.toFixed(1)}%
                  </option>
                ))}
              </select>
            )}
            <output className="root-mono self-center text-right text-sm">{formatMoney(lineTotal(item.quantity, item.unitPrice))}</output>
            <button
              type="button"
              aria-label={`${t.removeItem} ${i + 1}`}
              title={t.removeItem}
              disabled={items.length === 1}
              onClick={() => onChange(items.filter((x) => x.id !== item.id))}
              className="cursor-pointer self-center justify-self-end px-1 text-lg leading-none text-muted hover:text-accent disabled:cursor-not-allowed disabled:opacity-30"
            >
              ×
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <Button onClick={() => onChange([...items, { ...emptyItem(), vatRate: items.at(-1)?.vatRate ?? 8.1 }])}>
          + {t.addItem}
        </Button>
        <dl className="root-mono min-w-56 text-sm">
          <div className="flex justify-between gap-6">
            <dt className="text-muted">{t.subtotal}</dt>
            <dd>{formatMoney(totals.net)}</dd>
          </div>
          {totals.vatLines.map((v) => (
            <div key={v.rate} className="flex justify-between gap-6">
              <dt className="text-muted">
                {t.vat} {v.rate.toFixed(1)}%
              </dt>
              <dd>{formatMoney(v.vat)}</dd>
            </div>
          ))}
          {totals.rounding !== 0 && (
            <div className="flex justify-between gap-6">
              <dt className="text-muted">±0.05</dt>
              <dd>{formatMoney(totals.rounding)}</dd>
            </div>
          )}
          <div className="mt-1 flex justify-between gap-6 border-t border-ink pt-1 text-base font-bold">
            <dt>
              {t.total} {currency}
            </dt>
            <dd>{formatMoney(totals.total)}</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
