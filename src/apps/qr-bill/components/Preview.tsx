import { useStrings } from '@root/i18n'
import type { Page } from '../lib/draw'
import type { QrError } from '../lib/validate'
import { UI_TEXT } from '../uiText'
import { PageSvg } from './PageSvg'

export function Preview({
  pages,
  isInvoice,
  errors,
  isSample,
}: {
  pages: Page[]
  isInvoice: boolean
  errors: QrError[]
  isSample: boolean
}) {
  const t = useStrings(UI_TEXT)
  return (
    <div className="flex flex-col gap-3">
      <div className="root-no-print flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-sm font-bold tracking-wide uppercase">{t.preview}</h2>
        <span className="root-mono text-xs text-muted">210 × 297 mm · {t.pages(pages.length)}</span>
        {isInvoice && errors.length === 0 && (
          <span className="ml-auto flex items-center gap-1.5 text-xs font-bold">
            <span className="inline-block size-2 bg-ink" aria-hidden="true" />
            {t.qrValid}
          </span>
        )}
      </div>

      {isSample && (
        <p className="root-no-print border-l-2 border-accent bg-surface px-3 py-1.5 text-xs">{t.sampleWarning}</p>
      )}

      {isInvoice && errors.length > 0 && (
        <div role="status" className="root-no-print border border-accent bg-surface px-3 py-2 text-xs">
          <p className="font-bold text-accent">{t.qrInvalid}</p>
          <ul className="mt-1 list-inside list-disc">
            {[...new Set(errors.map((e) => e.code))].map((code) => (
              <li key={code}>{t.errors[code]}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Screen preview */}
      <div className="root-no-print flex flex-col gap-4">
        {pages.map((p, i) => (
          <div key={i} className="border border-grid-strong bg-white">
            <PageSvg page={p} label={`${t.preview} ${i + 1}`} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Print output: exact A4 vector pages, rendered outside the app layout. */
export function PrintPages({ pages }: { pages: Page[] }) {
  return (
    <div className="root-print-only">
      {pages.map((p, i) => (
        <div key={i} className="root-print-page">
          <PageSvg page={p} label={`${i + 1}`} />
        </div>
      ))}
    </div>
  )
}
