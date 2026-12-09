import { useRef, useState } from 'react'
import { useStrings } from '@root/i18n'
import { Button } from '@root/components/ui'
import { downloadBlob, readJsonFile } from '@root/storage'
import { computeTotals } from '../lib/totals'
import { formatDate, formatMoney, todayIso } from '../lib/format'
import type { BillDocument, Currency } from '../types'
import type { Backup } from '../store'
import { UI_TEXT } from '../uiText'

export function DataPanel({
  doc,
  history,
  currency,
  onSave,
  onOpen,
  onRemove,
  exportBackup,
  importBackup,
  clearAll,
}: {
  doc: BillDocument
  history: BillDocument[]
  currency: Currency
  onSave: () => void
  onOpen: (d: BillDocument) => void
  onRemove: (id: string) => void
  exportBackup: () => Backup
  importBackup: (raw: unknown) => boolean
  clearAll: () => void
}) {
  const t = useStrings(UI_TEXT)
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text })
    setTimeout(() => setMessage(null), 3000)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => (onSave(), flash(true, t.saved))}>
          {t.saveHistory}
        </Button>
        <Button
          onClick={() =>
            downloadBlob(JSON.stringify(exportBackup(), null, 2), `root-qr-bill-backup-${todayIso()}.json`, 'application/json')
          }
        >
          {t.exportJson}
        </Button>
        <Button onClick={() => fileRef.current?.click()}>{t.importJson}</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              const ok = importBackup(await readJsonFile(file))
              flash(ok, ok ? t.importOk : t.importError)
            } catch {
              flash(false, t.importError)
            }
          }}
        />
        <Button
          variant="danger"
          onClick={() => {
            if (window.confirm(t.clearConfirm)) clearAll()
          }}
        >
          {t.clearAll}
        </Button>
      </div>
      {message && (
        <p role="status" className={`text-xs ${message.ok ? 'text-ink' : 'text-accent'}`}>
          {message.text}
        </p>
      )}

      <div>
        <h3 className="root-label mb-2">{t.history}</h3>
        {history.length === 0 ? (
          <p className="text-sm text-muted">{t.historyEmpty}</p>
        ) : (
          <ul className="border-t border-grid">
            {history.map((h) => (
              <li
                key={h.id}
                className={`flex items-center gap-3 border-b border-grid py-1.5 text-sm ${h.id === doc.id ? 'font-bold' : ''}`}
              >
                <span className={`w-1.5 self-stretch ${h.kind === 'invoice' ? 'bg-accent' : 'bg-grid-strong'}`} aria-hidden="true" />
                <span className="root-mono w-24 shrink-0 truncate">{h.number}</span>
                <span className="min-w-0 flex-1 truncate">{h.customer.name || '—'}</span>
                <span className="root-mono hidden text-xs text-muted sm:inline">{formatDate(h.date)}</span>
                <span className="root-mono w-24 text-right">{formatMoney(computeTotals(h, currency).total)}</span>
                <Button variant="ghost" className="px-2 py-0.5 text-xs" onClick={() => onOpen(h)}>
                  {t.open}
                </Button>
                <Button variant="ghost" className="px-2 py-0.5 text-xs text-muted" onClick={() => onRemove(h.id)}>
                  {t.delete}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-muted">{t.storageNote}</p>
    </div>
  )
}
