import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Modal } from '@root/components/ui'
import { UI_LANGS, type UiLang } from '@root/i18n'
import { useApp, Big, Card, Chip, Choice, DaysPick, Field, H2, Hint, Icon, ICON, NoteImg, Seg, Small, TimePick, TypePick, chf, dayLabel, type Sheet } from './parts'
import { Draw, type DrawApi } from './draw'
import { amountFor, autoDetail, blocksText, dayOf, itemsFor, lastPayment, pay, pendingMins, undoPay, withDay } from './lib/plan'
import { fmtMins, nextSlot, TIMES, toIso } from './lib/time'
import { deleteImage, putImage } from './lib/files'
import { loadFile, pickImage, readableSheet, rotate, toBlob } from './lib/image'
import { packQr, qrMatrix, qrVariants, unpackQr, type QrMatrix } from './lib/transfer'
import { sampleKids } from './lib/sample'
import { bell } from './lib/bell'
import { newId } from './store'
import { REASONS, type Alarm, type Kid, type Move, type MoveType, type Reason } from './types'

function Frame({ title, children, foot }: { title: string; children: ReactNode; foot?: ReactNode }) {
  const { open, t } = useApp()
  return (
    <Modal open onClose={() => open(null)} title={title} closeLabel={t.close}>
      {children}
      {foot && <div className="mt-4 border-t border-grid pt-4">{foot}</div>}
    </Modal>
  )
}

export function SheetView({ sheet }: { sheet: Sheet }) {
  switch (sheet.k) {
    case 'item':
      return <ItemSheet key={sheet.key} date={sheet.date} itemKey={sheet.key} />
    case 'extra':
      return <ExtraSheet date={sheet.date} />
    case 'kid':
      return <KidSheet id={sheet.id} />
    case 'reminder':
      return <ReminderSheet date={sheet.date} />
    case 'note':
      return sheet.mode === 'mano' ? <HandSheet date={sheet.date} reminder={sheet.reminder} /> : <PhotoSheet date={sheet.date} />
    case 'viewNote':
      return <ViewNoteSheet id={sheet.id} />
    case 'pay':
      return <PaySheet kidId={sheet.kidId} />
    case 'hours':
      return <HoursSheet kidId={sheet.kidId} />
    case 'qrShow':
      return <QrShowSheet />
    case 'qrRead':
      return <QrReadSheet />
    case 'tour':
      return <TourSheet step={sheet.step} />
    case 'settings':
      return <SettingsSheet />
  }
}

const kidOptions = (kids: Kid[], general: string): [string, string][] => [...kids.filter((k) => !k.paused).map((k): [string, string] => [k.id, k.name]), ['', general]]

/* ---- one movement of the day ---- */

type AlarmMode = 'none' | 'at' | 'before'

function ItemSheet({ date, itemKey }: { date: string; itemKey: string }) {
  const { d, update, t, lang, open, toast } = useApp()
  const day = dayOf(d, date)
  const it = itemsFor(d, date).find((i) => i.key === itemKey)
  const alarm = day.alarms.find((a) => a.ref === itemKey)
  const [time, setTime] = useState(it?.time ?? '08:00')
  const [mode, setMode] = useState<AlarmMode>(!alarm ? 'none' : alarm.off ? 'before' : 'at')
  const [note, setNote] = useState(it?.note ?? '')
  const [type, setType] = useState<MoveType>(it?.type ?? 'altro')
  if (!it) return null
  const id = itemKey.slice(2)

  const save = (cancel?: boolean) => {
    update((x) =>
      withDay(x, date, (dd) => {
        let next = { ...dd }
        if (it.extra) next.extras = dd.extras.map((e) => (e.id === id ? { ...e, time, note: note.trim(), type } : e))
        else {
          const ov = { ...dd.ov }
          const o = { ...(ov[id] ?? {}) }
          if (time !== it.base) o.time = time
          else delete o.time
          if (cancel !== undefined) {
            if (cancel) o.cancel = true
            else delete o.cancel
          }
          if (o.time || o.cancel) ov[id] = o
          else delete ov[id]
          next.ov = ov
        }
        const others = next.alarms.filter((a) => a.ref !== itemKey)
        const keep: Alarm[] = mode === 'none' ? [] : [{ id: alarm?.id ?? newId(), ref: itemKey, off: mode === 'before' ? 30 : 0, fired: false }]
        next = { ...next, alarms: [...others, ...keep] }
        return next
      }),
    )
    open(null)
    toast(cancel ? t.cancelledToday : t.saved)
  }

  const removeExtra = () => {
    update((x) => withDay(x, date, (dd) => ({ ...dd, extras: dd.extras.filter((e) => e.id !== id), alarms: dd.alarms.filter((a) => a.ref !== itemKey) })))
    open(null)
    toast(t.removed)
  }

  return (
    <Frame title={`${it.kid ? `${it.kid.name} · ` : ''}${t.moves[it.type]}`}>
      <p className="mb-3 text-sm text-muted">
        {dayLabel(date, lang)}
        {!it.extra && ` · ${t.usually(it.base)}`}
      </p>
      {it.cancelled ? (
        <Card accent>
          <b>{t.cancelledToday}</b>
          <Big className="mt-3" onClick={() => save(false)}>
            {t.restore}
          </Big>
        </Card>
      ) : (
        <>
          <TimePick label={t.timeToday} value={time} onChange={setTime} />
          {it.extra && (
            <>
              <TypePick value={type} onChange={setType} />
              <Field label={t.noteLabel} value={note} onChange={setNote} placeholder={t.notePh} />
            </>
          )}
          {!it.extra && it.note && <p className="mb-3 text-sm">{it.note}</p>}
          <div className="mb-1 root-label">{t.alarm}</div>
          <Seg
            label={t.alarm}
            value={mode}
            onChange={setMode}
            options={[
              ['none', t.alarmNone],
              ['at', t.alarmAt],
              ['before', t.alarmBefore],
            ]}
          />
          <Hint className="mb-4">{t.alarmHint}</Hint>
        </>
      )}
      {!it.cancelled && (
        <div className="grid gap-2">
          <Big variant="primary" onClick={() => save()}>
            {t.save}
          </Big>
          {it.extra ? (
            <Big variant="danger" onClick={removeExtra}>
              {t.removeChange}
            </Big>
          ) : (
            <Big variant="danger" onClick={() => save(true)}>
              {t.cancelToday}
            </Big>
          )}
          {!it.extra && it.kid && (
            <Big variant="ghost" onClick={() => open({ k: 'kid', id: it.kid!.id })}>
              {t.changeAlways}
            </Big>
          )}
        </div>
      )}
    </Frame>
  )
}

/* ---- a change for one day only ---- */

function ExtraSheet({ date }: { date: string }) {
  const { d, update, t, lang, open, toast, today, nowMin } = useApp()
  const kids = kidOptions(d.kids, t.general)
  const [kidId, setKidId] = useState(kids[0]?.[0] ?? '')
  const [time, setTime] = useState(date === today ? nextSlot(nowMin) : '08:00')
  const [type, setType] = useState<MoveType>('altro')
  const [note, setNote] = useState('')
  const [ring, setRing] = useState(false)
  const save = () => {
    const xid = newId()
    update((x) =>
      withDay(x, date, (dd) => ({
        ...dd,
        extras: [...dd.extras, { id: xid, kidId, time, type, note: note.trim() }],
        alarms: ring ? [...dd.alarms, { id: newId(), ref: `x:${xid}`, off: 0, fired: false }] : dd.alarms,
      })),
    )
    open(null)
    toast(t.saved)
  }
  return (
    <Frame title={t.addChange}>
      <p className="mb-3 text-sm text-muted">{t.onlyFor(dayLabel(date, lang))}</p>
      <Choice label={t.who} value={kidId} onChange={setKidId} options={kids} />
      <div className="grid grid-cols-2 gap-3">
        <TimePick label={t.time} value={time} onChange={setTime} />
        <TypePick value={type} onChange={setType} />
      </div>
      <Field label={t.noteLabel} value={note} onChange={setNote} placeholder={t.notePh} />
      <label className="mb-4 flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-[#d52b1e]" checked={ring} onChange={(e) => setRing(e.target.checked)} />
        {t.ringThis}
      </label>
      <Big variant="primary" onClick={save}>
        {t.save}
      </Big>
    </Frame>
  )
}

/* ---- kid editor ---- */

function KidSheet({ id }: { id?: string }) {
  const { d, update, t, lang, open, toast, today } = useApp()
  const orig = d.kids.find((k) => k.id === id)
  const [name, setName] = useState(orig?.name ?? '')
  const [rate, setRate] = useState(orig?.rate ? String(orig.rate) : '')
  const [days, setDays] = useState<number[]>(orig?.days ?? [1, 2, 3, 4, 5])
  const [auto, setAuto] = useState(orig?.auto ?? true)
  const [moves, setMoves] = useState<Move[]>(orig?.moves ?? [])

  const setMove = (mid: string, patch: Partial<Move>) => setMoves((ms) => ms.map((m) => (m.id === mid ? { ...m, ...patch } : m)))
  const addMove = () => setMoves((ms) => [...ms, { id: newId(), days: [...days], time: ms.length ? (ms[ms.length - 1]!.time < '21:30' ? TIMES[TIMES.indexOf(ms[ms.length - 1]!.time) + 1]! : '22:00') : '08:00', type: 'arrivo', note: '' }])

  const save = () => {
    const n = name.trim()
    if (!n) return toast(t.needName)
    const r = rate.trim() ? Number(rate.replace(',', '.')) : null
    if (r !== null && (!Number.isFinite(r) || r < 0 || r > 10_000)) return toast(t.badRate)
    const clean = [...moves].map((m) => ({ ...m, note: m.note.trim(), days: m.days.filter((x) => days.includes(x)) })).sort((a, b) => a.time.localeCompare(b.time))
    const kid: Kid = orig
      ? { ...orig, name: n, rate: r, days, auto, moves: clean, autoFrom: auto && !orig.auto ? today : orig.autoFrom }
      : { id: newId(), name: n, rate: r, days, paused: false, pauses: [], auto, autoFrom: today, paidTo: null, moves: clean }
    update((x) => ({ ...x, kids: orig ? x.kids.map((k) => (k.id === kid.id ? kid : k)) : [...x.kids, kid] }))
    open(null)
    toast(t.saved)
  }

  const remove = () => {
    if (!orig || !window.confirm(t.confirmDeleteKid(orig.name))) return
    update((x) => ({
      ...x,
      kids: x.kids.filter((k) => k.id !== orig.id),
      hours: x.hours.filter((h) => h.kidId !== orig.id),
      days: Object.fromEntries(Object.entries(x.days).map(([k, dd]) => [k, { ...dd, extras: dd.extras.filter((e) => e.kidId !== orig.id) }])),
    }))
    open(null)
    toast(t.removed)
  }

  return (
    <Frame title={orig ? orig.name : t.addKid}>
      <Field label={t.name} value={name} onChange={setName} maxLength={40} />
      <Field label={t.rate} value={rate} onChange={setRate} inputMode="decimal" mono placeholder="25.00" />
      <DaysPick label={t.days} value={days} onChange={setDays} />
      <label className="mb-1 flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-[#d52b1e]" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
        {t.autoHours}
      </label>
      <Hint className="mb-3">{t.autoHoursHint}</Hint>

      <H2>{t.routine}</H2>
      {!moves.length && <Hint className="mb-2">{t.noMoves}</Hint>}
      {moves.map((m) => (
        <div key={m.id} className="mb-2 border border-grid-strong p-3">
          <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
            <TimePick label={t.time} value={m.time} onChange={(v) => setMove(m.id, { time: v })} />
            <TypePick value={m.type} onChange={(v) => setMove(m.id, { type: v })} />
          </div>
          <DaysPick label={t.whichDays} value={m.days} onChange={(v) => setMove(m.id, { days: v })} allowed={days} />
          <Field label={t.noteLabel} value={m.note} onChange={(v) => setMove(m.id, { note: v })} placeholder={t.notePh} />
          <Small danger onClick={() => setMoves((ms) => ms.filter((x) => x.id !== m.id))}>
            {t.removeMove}
          </Small>
        </div>
      ))}
      <Big variant="ghost" onClick={addMove}>
        <Icon d={ICON.plus} />
        {t.addMove}
      </Big>

      <div className="mt-4 grid gap-2 border-t border-grid pt-4">
        <Big variant="primary" onClick={save}>
          {t.save}
        </Big>
        {orig && (
          <Big variant="danger" onClick={remove}>
            {t.deleteKid}
          </Big>
        )}
      </div>
      {orig && orig.rate !== null && <Hint>{t.rateNow(chf(orig.rate, lang))}</Hint>}
    </Frame>
  )
}

/* ---- reminders ---- */

function ReminderSheet({ date }: { date: string }) {
  const { update, t, open, toast, today, nowMin } = useApp()
  const [time, setTime] = useState(date === today ? nextSlot(nowMin) : '08:00')
  const [reason, setReason] = useState<Reason>('promemoria')
  const save = () => {
    update((x) => withDay(x, date, (dd) => ({ ...dd, alarms: [...dd.alarms, { id: newId(), time, reason, fired: false }] })))
    open(null)
    toast(t.reminderSet(time))
  }
  return (
    <Frame title={t.addReminder}>
      <TimePick label={t.time} value={time} onChange={setTime} />
      <fieldset className="mb-4">
        <legend className="root-label mb-1">{t.reason}</legend>
        <div className="flex flex-wrap gap-1.5">
          {REASONS.map((r) => (
            <Small key={r} pressed={r === reason} onClick={() => setReason(r)}>
              {t.reasons[r]}
            </Small>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-2">
        <Big variant="primary" onClick={save}>
          {t.save}
        </Big>
        <Big onClick={() => open({ k: 'note', date, mode: 'mano', reminder: { time, reason } })}>
          <Icon d={ICON.pen} />
          {t.withHandNote}
        </Big>
      </div>
      <Hint>{t.reminderHint}</Hint>
    </Frame>
  )
}

/* ---- handwritten note ---- */

/** Full-screen sheet that does not close on a stray tap outside (drawing in progress). */
function Full({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { t } = useApp()
  useEffect(() => {
    const dlg = ref.current
    if (dlg && !dlg.open) dlg.showModal()
    return () => dlg?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-surface p-0 text-ink backdrop:bg-[#111111]/40 md:m-auto md:h-[min(92vh,900px)] md:w-[min(900px,calc(100vw-2rem))] md:border md:border-ink"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-ink px-4 py-2">
          <h2 className="text-sm font-bold tracking-wide uppercase">{title}</h2>
          <button type="button" className="root-btn root-btn-ghost" onClick={onClose}>
            {t.close}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function HandSheet({ date, reminder }: { date: string; reminder?: { time: string; reason: Reason } }) {
  const { d, update, t, open, toast, bumpImg } = useApp()
  const api = useRef<DrawApi | null>(null)
  const [erase, setErase] = useState(false)
  const [count, setCount] = useState(0)
  const [kidId, setKidId] = useState('')
  const [busy, setBusy] = useState(false)

  const close = () => {
    if (count && !window.confirm(t.discardDrawing)) return
    open(null)
  }
  const save = async () => {
    const c = api.current?.canvas()
    if (!c || !count) return toast(t.drawFirst)
    setBusy(true)
    try {
      const nid = newId()
      await putImage(nid, await toBlob(c, 0.8, 1600))
      update((x) => {
        const withNote = { ...x, notes: [...x.notes, { id: nid, date, kidId, text: '', src: 'mano' as const, ts: Date.now() }] }
        return reminder ? withDay(withNote, date, (dd) => ({ ...dd, alarms: [...dd.alarms, { id: newId(), time: reminder.time, reason: reminder.reason, noteId: nid, fired: false }] })) : withNote
      })
      bumpImg()
      open(null)
      toast(reminder ? t.reminderSet(reminder.time) : t.noteSaved)
    } catch {
      toast(t.saveImgFailed)
      setBusy(false)
    }
  }

  return (
    <Full title={reminder ? `${t.reasons[reminder.reason]} · ${reminder.time}` : t.handNote} onClose={close}>
      <div className="flex flex-wrap items-center gap-1.5 border-b border-grid px-3 py-2">
        <Small pressed={!erase} onClick={() => setErase(false)}>
          {t.pen}
        </Small>
        <Small pressed={erase} onClick={() => setErase(true)}>
          {t.eraser}
        </Small>
        <Small onClick={() => api.current?.undo()}>{t.undo}</Small>
        <Small danger onClick={() => count && window.confirm(t.confirmClear) && api.current?.clear()}>
          {t.clear}
        </Small>
        {!reminder && d.kids.length > 0 && (
          <select aria-label={t.who} className="root-input !w-auto !py-2" value={kidId} onChange={(e) => setKidId(e.target.value)}>
            <option value="">{t.general}</option>
            {d.kids.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="relative min-h-0 flex-1 bg-paper p-2">
        <Draw apiRef={api} erase={erase} onChange={setCount} label={t.drawHere} />
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-ink px-3 py-2">
        <p className="text-xs text-muted">{t.drawHint}</p>
        <button type="button" disabled={busy} className="root-btn root-btn-primary min-h-11 px-6 text-base" onClick={() => void save()}>
          {t.save}
        </button>
      </div>
    </Full>
  )
}

/* ---- photo of a sheet ---- */

function PhotoSheet({ date }: { date: string }) {
  const { d, update, t, open, toast, bumpImg } = useApp()
  const [orig, setOrig] = useState<HTMLCanvasElement | null>(null)
  const [readable, setReadable] = useState(true)
  const [turns, setTurns] = useState(0)
  const [text, setText] = useState('')
  const [kidId, setKidId] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState('')
  const shown = useRef<HTMLCanvasElement | null>(null)

  const choose = (camera: boolean) =>
    pickImage(camera, async (f) => {
      try {
        setBusy(true)
        setOrig(await loadFile(f))
        setTurns(0)
      } catch {
        toast(t.badImage)
      } finally {
        setBusy(false)
      }
    })

  useEffect(() => {
    if (!orig) return
    let c = readable ? readableSheet(orig) : orig
    for (let i = 0; i < turns % 4; i++) c = rotate(c)
    shown.current = c
    setPreview(c.toDataURL('image/jpeg', 0.7))
  }, [orig, readable, turns])

  const save = async () => {
    if (!shown.current) return
    setBusy(true)
    try {
      const nid = newId()
      await putImage(nid, await toBlob(shown.current))
      update((x) => ({ ...x, notes: [...x.notes, { id: nid, date, kidId, text: text.trim(), src: 'foto', ts: Date.now() }] }))
      bumpImg()
      open(null)
      toast(t.noteSaved)
    } catch {
      toast(t.saveImgFailed)
      setBusy(false)
    }
  }

  return (
    <Frame title={t.photoNote}>
      {!orig ? (
        <div className="grid gap-2">
          <Big variant="primary" disabled={busy} onClick={() => choose(true)}>
            <Icon d={ICON.camera} />
            {t.takePhoto}
          </Big>
          <Big disabled={busy} onClick={() => choose(false)}>
            {t.choosePhoto}
          </Big>
          <Hint>{t.photoHint}</Hint>
        </div>
      ) : (
        <>
          {preview && <img src={preview} alt={t.noteAlt} className="mb-3 max-h-[45vh] w-full border border-grid object-contain" />}
          <div className="mb-3 flex flex-wrap gap-1.5">
            <Small pressed={readable} onClick={() => setReadable((v) => !v)}>
              {t.readable}
            </Small>
            <Small onClick={() => setTurns((n) => n + 1)}>{t.rotate}</Small>
            <Small onClick={() => choose(true)}>{t.retake}</Small>
          </div>
          {d.kids.length > 0 && <Choice label={t.who} value={kidId} onChange={setKidId} options={[['', t.general], ...d.kids.map((k): [string, string] => [k.id, k.name])]} />}
          <Field label={t.caption} value={text} onChange={setText} placeholder={t.captionPh} maxLength={200} />
          <Big variant="primary" disabled={busy} onClick={() => void save()}>
            {t.save}
          </Big>
        </>
      )}
    </Frame>
  )
}

function ViewNoteSheet({ id }: { id: string }) {
  const { d, update, t, lang, open, toast, bumpImg } = useApp()
  const n = d.notes.find((x) => x.id === id)
  if (!n) return null
  const kid = d.kids.find((k) => k.id === n.kidId)
  const remove = () => {
    if (!window.confirm(t.confirmDeleteNote)) return
    update((x) => ({
      ...x,
      notes: x.notes.filter((y) => y.id !== id),
      days: Object.fromEntries(Object.entries(x.days).map(([k, dd]) => [k, { ...dd, alarms: dd.alarms.map((a) => (a.noteId === id ? { ...a, noteId: undefined } : a)) }])),
    }))
    void deleteImage(id).then(bumpImg)
    open(null)
    toast(t.removed)
  }
  return (
    <Frame title={n.src === 'mano' ? t.handNote : t.photoNote}>
      <p className="mb-2 text-sm text-muted">
        {dayLabel(n.date, lang)}
        {kid ? ` · ${kid.name}` : ''}
      </p>
      <NoteImg id={id} alt={t.noteAlt} className="w-full border border-grid" />
      {n.text && <p className="mt-2">{n.text}</p>}
      <Big variant="danger" className="mt-4" onClick={remove}>
        {t.deleteNote}
      </Big>
    </Frame>
  )
}

/* ---- payments ---- */

function PaySheet({ kidId }: { kidId: string }) {
  const { d, update, t, lang, open, toast, today, nowMin } = useApp()
  const k = d.kids.find((x) => x.id === kidId)
  if (!k) return null
  const mins = pendingMins(d, k, today, nowMin)
  const amount = amountFor(k, mins)
  const confirm = () => {
    update((x) => pay(x, kidId, today, nowMin, newId(), Date.now()))
    open(null)
    toast(t.paidDone(k.name, chf(amount, lang)))
  }
  return (
    <Frame title={t.markPaid}>
      <p className="text-lg">{t.payQuestion(k.name)}</p>
      <div className="my-4 border border-ink p-4 text-center">
        <div className="root-mono text-3xl font-bold">{chf(amount, lang)}</div>
        <div className="root-mono text-muted">{fmtMins(mins)}</div>
      </div>
      {!k.rate && <Hint className="mb-3">{t.noRateHint}</Hint>}
      <Big variant="primary" onClick={confirm}>
        {t.yesPaid}
      </Big>
      <Hint>{t.payHint}</Hint>
    </Frame>
  )
}

function HoursSheet({ kidId }: { kidId: string }) {
  const { d, update, t, lang, toast, today, nowMin } = useApp()
  const k = d.kids.find((x) => x.id === kidId)
  if (!k) return null
  const auto = autoDetail(d, k, today, nowMin)
  const manual = d.hours.filter((h) => h.kidId === kidId && !h.paid)
  const last = lastPayment(d, kidId)
  const short = (date: string) => dayLabel(date, lang, { weekday: 'short', day: 'numeric', month: 'short' })
  return (
    <Frame title={`${k.name} · ${t.detail}`}>
      <H2>{t.fromAgendaTitle}</H2>
      {!k.auto ? (
        <Hint>{t.autoOff}</Hint>
      ) : !auto.length ? (
        <Hint>{t.nothingYet}</Hint>
      ) : (
        <ul className="border border-grid">
          {auto.map((x) => (
            <li key={x.date} className="flex justify-between gap-2 border-b border-grid px-3 py-1.5 text-sm last:border-b-0">
              <span>
                {short(x.date)} <span className="root-mono text-muted">{blocksText(x.blocks)}</span>
              </span>
              <b className="root-mono">{fmtMins(x.mins)}</b>
            </li>
          ))}
        </ul>
      )}
      <H2>{t.manualTitle}</H2>
      {!manual.length ? (
        <Hint>{t.nothingYet}</Hint>
      ) : (
        <ul className="border border-grid">
          {manual.map((h) => (
            <li key={h.id} className="flex items-center justify-between gap-2 border-b border-grid px-3 py-1 text-sm last:border-b-0">
              <span>{short(h.date)}</span>
              <span className="flex items-center gap-2">
                <b className="root-mono">{h.mins > 0 ? '+' : ''}{fmtMins(h.mins)}</b>
                <Small danger label={t.remove} onClick={() => update((x) => ({ ...x, hours: x.hours.filter((y) => y.id !== h.id) }))}>
                  ×
                </Small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {last && (
        <>
          <H2>{t.lastPaid}</H2>
          <Card>
            <div className="flex justify-between gap-2">
              <span>{dayLabel(toIso(new Date(last.ts)), lang, { day: 'numeric', month: 'long' })}</span>
              <b className="root-mono">{chf(last.amount, lang)}</b>
            </div>
            <Big
              variant="ghost"
              className="mt-3"
              onClick={() => {
                update((x) => undoPay(x, last.id))
                toast(t.undone)
              }}
            >
              {t.undoPaid}
            </Big>
          </Card>
        </>
      )}
    </Frame>
  )
}

/* ---- QR transfer ---- */

function QrSvg({ m, label }: { m: QrMatrix; label: string }) {
  const q = 4
  const paths = useMemo(() => {
    let p = ''
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.data[y * m.size + x]) p += `M${x + q} ${y + q}h1v1h-1z`
    return p
  }, [m])
  return (
    <svg viewBox={`0 0 ${m.size + q * 2} ${m.size + q * 2}`} role="img" aria-label={label} className="mx-auto block w-full max-w-[min(80vw,520px)] bg-white" shapeRendering="crispEdges">
      <path d={paths} fill="#000" />
    </svg>
  )
}

function QrShowSheet() {
  const { d, t, today, toast } = useApp()
  const [state, setState] = useState<{ text: string; m: QrMatrix | null; short: boolean } | null>(null)
  useEffect(() => {
    let live = true
    void (async () => {
      for (const v of qrVariants(d, today)) {
        const text = await packQr(v.data)
        const m = qrMatrix(text)
        if (m || v.mode === 'short') {
          if (live) setState({ text, m, short: v.mode === 'short' })
          return
        }
      }
    })()
    return () => {
      live = false
    }
  }, [d, today])
  return (
    <Frame title={t.qrShow}>
      {!state ? (
        <p>…</p>
      ) : state.m ? (
        <>
          <QrSvg m={state.m} label={t.qrShow} />
          <p className="mt-3 text-sm">{t.qrShowHint}</p>
          {state.short && <Hint>{t.qrShort}</Hint>}
        </>
      ) : (
        <Hint>{t.qrTooBig}</Hint>
      )}
      {state && (
        <Big
          variant="ghost"
          className="mt-3"
          onClick={() =>
            void navigator.clipboard.writeText(state.text).then(
              () => toast(t.copied),
              () => toast(t.copyFailed),
            )
          }
        >
          {t.copyText}
        </Big>
      )}
      <Hint>{t.qrNoNotes}</Hint>
    </Frame>
  )
}

interface Detector {
  detect(src: ImageBitmapSource): Promise<{ rawValue: string }[]>
}

function QrReadSheet() {
  const { d, replace, t, open, toast } = useApp()
  const [text, setText] = useState('')
  const canScan = 'BarcodeDetector' in window
  const apply = async (s: string) => {
    try {
      const inc = await unpackQr(s)
      if (!window.confirm(t.confirmQr(inc.kids.length))) return
      replace({ ...inc, notes: d.notes, settings: { ...d.settings, onboarded: true } })
      open(null)
      toast(t.loaded)
    } catch {
      toast(t.badQr)
    }
  }
  const fromPhoto = () =>
    pickImage(true, async (f) => {
      try {
        const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector
        const bmp = await createImageBitmap(f)
        const found = await new Ctor({ formats: ['qr_code'] }).detect(bmp)
        if (!found[0]) return toast(t.noQrFound)
        await apply(found[0].rawValue)
      } catch {
        toast(t.noQrFound)
      }
    })
  return (
    <Frame title={t.qrRead}>
      {canScan && (
        <>
          <Big variant="primary" onClick={fromPhoto}>
            <Icon d={ICON.camera} />
            {t.qrPhoto}
          </Big>
          <Hint className="mb-4">{t.qrPhotoHint}</Hint>
        </>
      )}
      <label className="root-label mb-1" htmlFor="qr-paste">
        {t.qrPaste}
      </label>
      <textarea id="qr-paste" className="root-input root-mono mb-3 h-28 !text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder="RA1:…" />
      <Big disabled={!text.trim()} onClick={() => void apply(text)}>
        {t.qrApply}
      </Big>
      {!canScan && <Hint>{t.qrNoScan}</Hint>}
    </Frame>
  )
}

/* ---- first-use tour ---- */

const TOUR_ICONS = [ICON.oggi, ICON.bimbi, ICON.pen, ICON.bell, ICON.ore, ICON.copia]
const LANG_NAMES: Record<UiLang, string> = { it: 'Italiano', de: 'Deutsch', fr: 'Français', en: 'English', es: 'Español' }

function TourSheet({ step }: { step: number }) {
  const { d, update, t, lang, setLang, open, today } = useApp()
  const last = t.tour.length + 1
  const finish = (next: Sheet | null, samples = false) => {
    update((x) => ({ ...x, kids: samples && !x.kids.length ? sampleKids(t.sampleNames, today) : x.kids, settings: { ...x.settings, onboarded: true } }))
    open(next)
  }
  const go = (n: number) => open({ k: 'tour', step: n })
  return (
    <Modal open onClose={() => finish(null)} title={`${t.tourTitle} · ${step + 1}/${last + 1}`} closeLabel={t.skip}>
      {step === 0 ? (
        <>
          <b className="block text-xl">{t.tourHello}</b>
          <p className="mt-1 mb-4">{t.tourLang}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {UI_LANGS.map((l) => (
              <Small key={l} pressed={l === lang} onClick={() => setLang(l)}>
                {LANG_NAMES[l]}
              </Small>
            ))}
          </div>
        </>
      ) : step < last ? (
        <>
          <div className="mb-3 flex size-14 items-center justify-center border border-ink">
            <Icon d={TOUR_ICONS[step - 1]!} className="size-8" />
          </div>
          <b className="block text-xl">{t.tour[step - 1]![0]}</b>
          <p className="mt-2">{t.tour[step - 1]![1]}</p>
        </>
      ) : (
        <>
          <b className="block text-xl">{t.tourEnd}</b>
          <p className="mt-2 mb-4">{t.tourEndText}</p>
          <div className="grid gap-2">
            <Big variant="primary" onClick={() => finish({ k: 'kid' })}>
              {t.addFirstKid}
            </Big>
            {!d.kids.length && <Big onClick={() => finish(null, true)}>{t.showSamples}</Big>}
            <Big variant="ghost" onClick={() => finish(null)}>
              {t.startEmpty}
            </Big>
          </div>
        </>
      )}
      <div className="mt-5 flex items-center justify-between gap-2 border-t border-grid pt-4">
        {step > 0 ? <Small onClick={() => go(step - 1)}>← {t.back}</Small> : <span />}
        <span className="flex gap-1" aria-hidden="true">
          {Array.from({ length: last + 1 }, (_, i) => (
            <span key={i} className={`size-2 ${i === step ? 'bg-ink' : 'bg-grid-strong'}`} />
          ))}
        </span>
        {step < last ? (
          <button type="button" className="root-btn root-btn-primary min-h-11 px-5" onClick={() => go(step + 1)}>
            {t.next} →
          </button>
        ) : (
          <span />
        )}
      </div>
    </Modal>
  )
}

/* ---- settings ---- */

function SettingsSheet() {
  const { d, update, t, open } = useApp()
  return (
    <Frame title={t.settings}>
      <label className="mb-2 flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-[#d52b1e]" checked={d.settings.sound} onChange={(e) => update((x) => ({ ...x, settings: { ...x.settings, sound: e.target.checked } }))} />
        {t.sound}
      </label>
      <div className="grid gap-2">
        <Big onClick={bell}>
          <Icon d={ICON.bell} />
          {t.testSound}
        </Big>
        <Big onClick={() => open({ k: 'tour', step: 0 })}>{t.tourAgain}</Big>
      </div>
      <Hint>{t.alarmsOpen}</Hint>
      <div className="mt-3 flex flex-wrap gap-1">
        <Chip>{t.langInHeader}</Chip>
      </div>
    </Frame>
  )
}

