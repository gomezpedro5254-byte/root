import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { useUiLang } from '@root/useUiLang'
import { useStrings } from '@root/i18n'
import { todayIso } from '@root/date'
import { addDays, monthOf, weekStart } from './lib/dates'
import { cancelReading, readFiles } from './lib/ocr'
import { useCuaderno } from './store'
import { UI_TEXT } from './uiText'
import { AppCtx, type CashSeg, type Ctx, type ReportSeg, type Sheet, type ShopSeg, type Tab } from './parts'
import { Cash, Costs, Report, Shopping, Today } from './screens'
import { SheetView } from './sheets'

const TABS: Tab[] = ['oggi', 'cassa', 'spesa', 'costi', 'rapporto']
const tabFromHash = (): Tab => {
  const h = window.location.hash.slice(1) as Tab
  return TABS.includes(h) ? h : 'oggi'
}

const ICONS: Record<Tab, string> = {
  oggi: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6',
  cassa: 'M3 10h18v10H3zM6 10l1.5-6h9L18 10M8 15h8',
  spesa: 'M3 4h3l2.2 11h10l2-8H7M9 19.5h.01M17 19.5h.01',
  costi: 'M4 20h16M7 20V10M12 20V5M17 20v-7',
  rapporto: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
}

export function CuadernoApp() {
  const [lang, setLang] = useUiLang()
  const t = UI_TEXT[lang]
  const { data, update, replace, saveFailed } = useCuaderno()
  const today = todayIso()

  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [cashSeg, setCashSeg] = useState<CashSeg>('incassi')
  const [shopSeg, setShopSeg] = useState<ShopSeg>('comprare')
  const [reportSeg, setReportSeg] = useState<ReportSeg>('settimana')
  const [cashMonth, setCashMonth] = useState(monthOf(today))
  const [reportMonth, setReportMonth] = useState(monthOf(today))
  const [week, setWeek] = useState(addDays(weekStart(today), -7))
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [toastMsg, setToastMsg] = useState('')
  const [reading, setReading] = useState<{ phase: 'prepare' | 'read'; ratio: number } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 4200)
  }, [])

  const shop = data.config.app?.nome || t.defaultName
  useEffect(() => {
    document.title = `${shop} · root / cuaderno`
  }, [shop])

  const go: Ctx['go'] = useCallback((next, opts) => {
    if (opts?.cash) setCashSeg(opts.cash)
    if (opts?.shop) setShopSeg(opts.shop)
    if (opts?.report) setReportSeg(opts.report)
    if (opts?.month) setReportMonth(opts.month)
    if (opts?.week) setWeek(opts.week)
    setSheet(null)
    setTab(next)
    history.replaceState(null, '', `#${next}`)
    window.scrollTo(0, 0)
  }, [])

  const read = useCallback(
    async (files: File[]) => {
      setReading({ phase: 'prepare', ratio: 0 })
      try {
        return await readFiles(files, (phase, ratio) => setReading({ phase, ratio }))
      } catch (e) {
        toast(e instanceof Error && e.message === 'cancelled' ? t.readCancelled : t.readFailed)
        return null
      } finally {
        setReading(null)
      }
    },
    [t, toast],
  )

  const ctx: Ctx = useMemo(
    () => ({ d: data, update, replace, t, lang, today, shop, toast, open: setSheet, go, read }),
    [data, update, replace, t, lang, today, shop, toast, go, read],
  )

  return (
    <AppCtx.Provider value={ctx}>
      <RootShell
        app="cuaderno"
        lang={lang}
        onLangChange={setLang}
        actions={
          <button type="button" className="root-btn root-btn-secondary" onClick={() => setSheet({ k: 'settings' })}>
            ⚙ {t.settings}
          </button>
        }
      >
        <div className="border-b border-grid bg-surface">
          <div className="mx-auto flex max-w-3xl flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5">
            <b className="text-lg">{shop}</b>
            <p className="text-xs text-muted">{t.autosave}</p>
          </div>
        </div>
        {saveFailed && (
          <p role="alert" className="mx-auto max-w-3xl border border-accent bg-surface px-4 py-2 text-sm text-accent">
            {t.saveFailed}
          </p>
        )}

        <nav aria-label="cuaderno" className="fixed inset-x-0 bottom-0 z-20 border-t border-ink bg-paper/95 backdrop-blur-sm md:sticky md:top-[53px] md:bottom-auto md:border-t-0 md:border-b">
          <div className="mx-auto grid max-w-3xl grid-cols-5">
            {TABS.map((k) => (
              <button
                key={k}
                type="button"
                aria-current={tab === k ? 'page' : undefined}
                onClick={() => go(k)}
                className={`flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-bold md:flex-row md:gap-2 md:text-sm ${
                  tab === k ? 'bg-ink text-paper' : 'hover:bg-surface'
                }`}
              >
                <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-2" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ICONS[k]} />
                </svg>
                {t.tabs[k]}
              </button>
            ))}
          </div>
        </nav>

        <div className="mx-auto max-w-3xl px-4 pt-5 pb-28 md:pb-10">
          {tab === 'oggi' && <Today />}
          {tab === 'cassa' && <Cash seg={cashSeg} setSeg={setCashSeg} month={cashMonth} setMonth={setCashMonth} />}
          {tab === 'spesa' && <Shopping seg={shopSeg} setSeg={setShopSeg} />}
          {tab === 'costi' && <Costs />}
          {tab === 'rapporto' && <Report seg={reportSeg} setSeg={setReportSeg} month={reportMonth} setMonth={setReportMonth} week={week} setWeek={setWeek} />}
        </div>

        {sheet && <SheetView sheet={sheet} />}

        {reading && <ReadingDialog reading={reading} />}
        <Toast msg={toastMsg} />
      </RootShell>
    </AppCtx.Provider>
  )
}

/** Above any open sheet: <dialog> and popovers live in the browser's top layer. */
function ReadingDialog({ reading }: { reading: { phase: 'prepare' | 'read'; ratio: number } }) {
  const ref = useRef<HTMLDialogElement>(null)
  const t = useStrings(UI_TEXT)
  useEffect(() => {
    const dlg = ref.current
    if (dlg && !dlg.open) dlg.showModal()
    return () => dlg?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={t.reading}
      onCancel={(e) => {
        e.preventDefault()
        void cancelReading()
      }}
      className="m-auto w-[min(24rem,calc(100vw-2rem))] border border-ink bg-surface p-5 text-center text-ink backdrop:bg-[#111111]/50"
    >
      <div className="mx-auto mb-3 size-8 animate-spin rounded-full border-4 border-grid border-t-ink" aria-hidden="true" />
      <b className="block text-lg">{t.reading}</b>
      <p className="mt-1 text-sm" aria-live="polite">
        {reading.phase === 'prepare' ? t.readPrepare : `${t.readText} ${Math.round(reading.ratio * 100)}%`}
      </p>
      <p className="mt-2 text-xs text-muted">{t.readStays}</p>
      <button type="button" className="root-btn root-btn-secondary mt-4" onClick={() => void cancelReading()}>
        {t.cancel}
      </button>
    </dialog>
  )
}

function Toast({ msg }: { msg: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null
    if (!el?.showPopover) return
    try {
      if (el.matches(':popover-open')) el.hidePopover!()
      if (msg) el.showPopover() // re-shown so it sits above a sheet opened in the meantime
    } catch {
      /* popover not supported: stays in the page */
    }
  }, [msg])
  return (
    <div
      ref={ref}
      popover="manual"
      role="status"
      className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-0 mx-auto w-fit max-w-[calc(100vw-2rem)] border-0 bg-transparent p-0 md:bottom-6"
    >
      {msg && <p className="bg-ink px-4 py-3 text-sm font-bold text-paper shadow-lg">{msg}</p>}
    </div>
  )
}

