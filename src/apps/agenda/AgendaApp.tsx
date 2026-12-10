import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Modal } from '@root/components/ui'
import { useUiLang } from '@root/useUiLang'
import { todayIso } from '@root/date'
import { useAgenda } from './store'
import { UI_TEXT } from './uiText'
import { AppCtx, useApp, Big, Icon, ICON, NoteImg, type Ctx, type Sheet, type Tab } from './parts'
import { Backup, Billing, Kids, Today } from './screens'
import { SheetView } from './sheets'
import { alarmTime, dayOf, itemsFor } from './lib/plan'
import { toMin, toTime } from './lib/time'
import { bell, unlockSound } from './lib/bell'
import { emptyDay, type Alarm } from './types'

const TABS: Tab[] = ['oggi', 'bimbi', 'ore', 'copia']
const tabFromHash = (): Tab => {
  const h = window.location.hash.slice(1) as Tab
  return TABS.includes(h) ? h : 'oggi'
}
const nowMinutes = () => {
  const n = new Date()
  return n.getHours() * 60 + n.getMinutes()
}

export function AgendaApp() {
  const [lang, setLang] = useUiLang()
  const t = UI_TEXT[lang]
  const { data, update, replace, saveFailed } = useAgenda()

  const [today, setToday] = useState(todayIso)
  const [nowMin, setNowMin] = useState(nowMinutes)
  const [date, setDate] = useState(todayIso)
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [toastMsg, setToastMsg] = useState('')
  const [imgRev, setImgRev] = useState(0)
  const toastTimer = useRef<number | undefined>(undefined)

  // The clock: drives "now", the automatic hours and the alarms.
  useEffect(() => {
    const tick = () => {
      setNowMin(nowMinutes())
      setToday((prev) => {
        const n = todayIso()
        if (n !== prev) setDate((d) => (d === prev ? n : d))
        return n
      })
    }
    const i = window.setInterval(tick, 15_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(i)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // First use: the short tour (can be skipped).
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    if (!data.settings.onboarded) setSheet({ k: 'tour', step: 0 })
  }, [data.settings.onboarded])

  useEffect(() => {
    document.title = `${t.tabs[tab]} · root / agenda`
  }, [t, tab])

  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 4200)
  }, [])

  const go = useCallback((next: Tab) => {
    setSheet(null)
    setTab(next)
    history.replaceState(null, '', `#${next}`)
    window.scrollTo(0, 0)
  }, [])

  const bumpImg = useCallback(() => setImgRev((n) => n + 1), [])

  const ctx: Ctx = useMemo(
    () => ({ d: data, update, replace, t, lang, setLang, today, date, setDate, nowMin, toast, open: setSheet, go, imgRev, bumpImg }),
    [data, update, replace, t, lang, setLang, today, date, nowMin, toast, go, imgRev, bumpImg],
  )

  // Alarms due now (today only; alarms more than two hours late are left silent).
  const ringing = useMemo(() => {
    const items = itemsFor(data, today)
    return dayOf(data, today).alarms.filter((a) => {
      if (a.fired) return false
      const at = alarmTime(a, items)
      return !!at && toMin(at.time) <= nowMin && nowMin - toMin(at.time) <= 120
    })
  }, [data, today, nowMin])
  const first = ringing[0]

  return (
    <AppCtx.Provider value={ctx}>
      <RootShell
        app="agenda"
        lang={lang}
        onLangChange={setLang}
        actions={
          <button type="button" className="root-btn root-btn-secondary" onClick={() => setSheet({ k: 'settings' })}>
            {t.settings}
          </button>
        }
      >
        <div onPointerDown={unlockSound}>
          {saveFailed && (
            <p role="alert" className="mx-auto max-w-3xl border border-accent bg-surface px-4 py-2 text-sm text-accent">
              {t.saveFailed}
            </p>
          )}

          <nav aria-label="agenda" className="fixed inset-x-0 bottom-0 z-20 border-t border-ink bg-paper/95 backdrop-blur-sm md:sticky md:top-[53px] md:bottom-auto md:border-t-0 md:border-b">
            <div className="mx-auto grid max-w-3xl grid-cols-4">
              {TABS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-current={tab === k ? 'page' : undefined}
                  onClick={() => go(k)}
                  className={`flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 px-1 text-[11px] leading-tight font-bold md:flex-row md:gap-2 md:text-sm ${
                    tab === k ? 'bg-ink text-paper' : 'hover:bg-surface'
                  }`}
                >
                  <Icon d={ICON[k]} />
                  {t.tabs[k]}
                </button>
              ))}
            </div>
          </nav>

          <div className="mx-auto max-w-3xl px-4 pt-5 pb-28 md:pb-10">
            {tab === 'oggi' && <Today />}
            {tab === 'bimbi' && <Kids />}
            {tab === 'ore' && <Billing />}
            {tab === 'copia' && <Backup />}
          </div>
        </div>

        {sheet && <SheetView sheet={sheet} />}
        {first && <Ringing key={first.id} alarm={first} />}
        <Toast msg={toastMsg} />
      </RootShell>
    </AppCtx.Provider>
  )
}

/** The alarm on screen, with a soft bell every few seconds until it is answered. */
function Ringing({ alarm }: { alarm: Alarm }) {
  const { d, update, t, today, nowMin } = useApp()
  const [quiet, setQuiet] = useState(false)
  const items = itemsFor(d, today)
  const at = alarmTime(alarm, items)
  const it = at?.item

  useEffect(() => {
    if (quiet || !d.settings.sound) return
    bell()
    const i = window.setInterval(bell, 6000)
    return () => window.clearInterval(i)
  }, [quiet, d.settings.sound])

  const set = (fn: (a: Alarm) => Alarm) =>
    update((x) => {
      const day = x.days[today] ?? emptyDay()
      return { ...x, days: { ...x.days, [today]: { ...day, alarms: day.alarms.map((a) => (a.id === alarm.id ? fn(a) : a)) } } }
    })

  const title = it ? `${it.kid ? `${it.kid.name} · ` : ''}${t.moves[it.type]}` : t.reasons[alarm.reason ?? 'promemoria']
  return (
    <Modal open onClose={() => set((a) => ({ ...a, fired: true }))} title={t.alarmTitle} closeLabel={t.close}>
      <div role="alert" className="text-center">
        <div className="mb-2 flex justify-center text-accent">
          <Icon d={ICON.bell} className="size-10" />
        </div>
        <p className="root-mono text-4xl font-bold">{it ? it.time : (at?.base ?? '')}</p>
        <p className="mt-1 text-xl font-bold">{title}</p>
        {it?.note && <p className="mt-1 text-muted">{it.note}</p>}
        {alarm.ref && alarm.off ? <p className="mt-1 text-sm text-muted">{t.inHalfHour}</p> : null}
        {alarm.noteId && <NoteImg id={alarm.noteId} alt={t.noteAlt} className="mx-auto mt-3 max-h-64 w-auto border border-grid" />}
      </div>
      <div className="mt-5 grid gap-2">
        <Big variant="primary" onClick={() => set((a) => ({ ...a, fired: true }))}>
          {t.alarmOk}
        </Big>
        <div className="grid grid-cols-2 gap-2">
          <Big onClick={() => set((a) => ({ ...a, snooze: toTime(nowMin + 10) }))}>{t.snooze}</Big>
          <Big variant="ghost" disabled={quiet || !d.settings.sound} onClick={() => setQuiet(true)}>
            {t.silence}
          </Big>
        </div>
      </div>
    </Modal>
  )
}

function Toast({ msg }: { msg: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null
    if (!el?.showPopover) return
    try {
      if (el.matches(':popover-open')) el.hidePopover!()
      if (msg) el.showPopover()
    } catch {
      /* popover not supported: stays in the page */
    }
  }, [msg])
  return (
    <div ref={ref} popover="manual" role="status" className="pointer-events-none fixed inset-x-0 top-auto bottom-20 m-0 mx-auto w-fit max-w-[calc(100vw-2rem)] border-0 bg-transparent p-0 md:bottom-6">
      {msg && <p className="bg-ink px-4 py-3 text-sm font-bold text-paper shadow-lg">{msg}</p>}
    </div>
  )
}
