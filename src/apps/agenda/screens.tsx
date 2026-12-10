import { useRef } from 'react'
import { downloadBlob } from '@root/storage'
import { useApp, Big, Card, Chip, Empty, H1, H2, Hint, Icon, ICON, NoteImg, Small, chf, dayLabel, weekdayShort } from './parts'
import { alarmTime, amountFor, autoDetail, blocksMins, blocksText, careBlocks, dayOf, itemsFor, manualMins, pendingMins, withDay } from './lib/plan'
import { addDays, daysBetween, fmtMins, toIso, WEEK } from './lib/time'
import { backupText, MAX_FILE_BYTES, parseBackup } from './lib/transfer'
import { clearImages, listImages, putImage } from './lib/files'
import { sampleKids } from './lib/sample'
import { newId } from './store'
import { emptyData, type Data } from './types'

/* ---------------- Hoy / Oggi ---------------- */

function DateBar() {
  const { date, setDate, today, t, lang } = useApp()
  const rel = date === today ? t.today : date === addDays(today, -1) ? t.yesterday : date === addDays(today, 1) ? t.tomorrow : ''
  const btn = 'flex size-12 shrink-0 cursor-pointer items-center justify-center border border-ink bg-surface text-lg hover:bg-paper'
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={() => setDate(addDays(date, -1))} aria-label={t.prevDay}>
          ←
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="root-label">{rel || ' '}</div>
          <b className="block text-lg leading-tight md:text-xl">{dayLabel(date, lang)}</b>
        </div>
        <button type="button" className={btn} onClick={() => setDate(addDays(date, 1))} aria-label={t.nextDay}>
          →
        </button>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {date !== today && <Small onClick={() => setDate(today)}>{t.backToToday}</Small>}
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">{t.pickDay}</span>
          <input type="date" className="root-input root-mono !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
      </div>
    </div>
  )
}

export function Today() {
  const { d, update, t, date, today, nowMin, open, lang } = useApp()
  const items = itemsFor(d, date)
  const day = dayOf(d, date)
  const notes = d.notes.filter((n) => n.date === date)
  const alarmed = new Set(day.alarms.filter((a) => a.ref).map((a) => a.ref))
  const reminders = day.alarms.filter((a) => !a.ref)
  const isToday = date === today
  const nextKey = isToday ? items.find((i) => !i.cancelled && !day.done[i.key] && i.time >= `${String(Math.floor(nowMin / 60)).padStart(2, '0')}:${String(nowMin % 60).padStart(2, '0')}`)?.key : undefined

  const toggleDone = (key: string) =>
    update((x) =>
      withDay(x, date, (dd) => {
        const done = { ...dd.done }
        if (done[key]) delete done[key]
        else done[key] = true
        return { ...dd, done }
      }),
    )

  return (
    <>
      <DateBar />

      {!d.kids.length ? (
        <Card>
          <b className="block text-lg">{t.startTitle}</b>
          <p className="mt-1 mb-4">{t.startText}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Big variant="primary" onClick={() => open({ k: 'kid' })}>
              {t.addFirstKid}
            </Big>
            <Big onClick={() => update((x) => ({ ...x, kids: sampleKids(t.sampleNames, today) }))}>{t.showSamples}</Big>
          </div>
        </Card>
      ) : !items.length ? (
        <Empty>{t.nothingToday}</Empty>
      ) : (
        <ol className="border border-ink bg-surface">
          {items.map((it) => {
            const done = !!day.done[it.key]
            const moved = it.time !== it.base
            return (
              <li key={it.key} className={`flex items-stretch border-b border-grid last:border-b-0 ${it.key === nextKey ? 'border-l-4 border-l-accent' : ''}`}>
                <button
                  type="button"
                  aria-pressed={done}
                  aria-label={done ? t.markNotDone : t.markDone}
                  disabled={it.cancelled}
                  onClick={() => toggleDone(it.key)}
                  className="flex w-14 shrink-0 cursor-pointer items-center justify-center border-r border-grid hover:bg-paper disabled:cursor-default"
                >
                  <span className={`flex size-7 items-center justify-center border-2 ${done ? 'border-ink bg-ink text-paper' : it.cancelled ? 'border-grid' : 'border-ink'}`}>
                    {done && <Icon d={ICON.check} className="size-5" />}
                  </span>
                </button>
                <button type="button" onClick={() => open({ k: 'item', date, key: it.key })} className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 px-3 py-3 text-left hover:bg-paper">
                  <span className={`root-mono pt-0.5 text-lg font-bold ${it.cancelled ? 'text-muted line-through' : ''}`}>{it.time}</span>
                  <span className={`min-w-0 flex-1 ${done || it.cancelled ? 'text-muted' : ''}`}>
                    <b className={`block ${it.cancelled ? 'line-through' : ''}`}>
                      {it.kid ? `${it.kid.name} · ` : ''}
                      {t.moves[it.type]}
                    </b>
                    {it.note && <span className="block text-sm">{it.note}</span>}
                    <span className="mt-1 flex flex-wrap gap-1">
                      {it.cancelled && <Chip strong>{t.cancelled}</Chip>}
                      {moved && !it.cancelled && <Chip>{t.movedFrom(it.base)}</Chip>}
                      {it.extra && <Chip>{t.onlyToday}</Chip>}
                      {alarmed.has(it.key) && (
                        <Chip>
                          <span className="inline-flex items-center gap-1">
                            <Icon d={ICON.bell} className="size-3.5" />
                            {t.alarm}
                          </span>
                        </Chip>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      )}
      {d.kids.length > 0 && <Hint>{t.tapToChange}</Hint>}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Big onClick={() => open({ k: 'extra', date })} disabled={!d.kids.length}>
          <Icon d={ICON.plus} />
          {t.addChange}
        </Big>
        <Big onClick={() => open({ k: 'reminder', date })}>
          <Icon d={ICON.bell} />
          {t.addReminder}
        </Big>
        <Big onClick={() => open({ k: 'note', date, mode: 'mano' })}>
          <Icon d={ICON.pen} />
          {t.handNote}
        </Big>
        <Big onClick={() => open({ k: 'note', date, mode: 'foto' })}>
          <Icon d={ICON.camera} />
          {t.photoNote}
        </Big>
      </div>

      {reminders.length > 0 && (
        <>
          <H2>{t.reminders}</H2>
          <ul className="border border-ink bg-surface">
            {reminders.map((a) => {
              const at = alarmTime(a, items)
              return (
                <li key={a.id} className="flex items-center gap-3 border-b border-grid px-3 py-2 last:border-b-0">
                  <span className="root-mono text-lg font-bold">{at?.base}</span>
                  <span className={`min-w-0 flex-1 ${a.fired ? 'text-muted line-through' : ''}`}>{t.reasons[a.reason ?? 'promemoria']}</span>
                  {a.noteId && <NoteImg id={a.noteId} alt={t.noteAlt} className="h-10 w-14 border border-grid object-cover" />}
                  <Small danger label={t.remove} onClick={() => update((x) => withDay(x, date, (dd) => ({ ...dd, alarms: dd.alarms.filter((y) => y.id !== a.id) })))}>
                    ×
                  </Small>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {notes.length > 0 && (
        <>
          <H2>{t.dayNotes}</H2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {notes.map((n) => (
              <button key={n.id} type="button" onClick={() => open({ k: 'viewNote', id: n.id })} className="cursor-pointer border border-ink bg-surface p-1 text-left hover:border-accent">
                <NoteImg id={n.id} alt={t.noteAlt} className="aspect-[4/3] w-full object-cover" />
                <span className="block truncate px-1 pt-1 text-xs text-muted">{n.text || (n.src === 'mano' ? t.handNote : t.photoNote)}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {d.kids.some((k) => k.auto) && (
        <>
          <H2>{t.dayHours}</H2>
          <Card>
            {d.kids
              .filter((k) => k.auto)
              .map((k) => {
                const bl = careBlocks(d, k, date)
                return (
                  <div key={k.id} className="flex items-baseline justify-between gap-3 border-b border-grid py-1.5 last:border-b-0">
                    <span>
                      <b>{k.name}</b> <span className="root-mono text-sm text-muted">{blocksText(bl) || '—'}</span>
                    </span>
                    <b className="root-mono">{bl.length ? fmtMins(blocksMins(bl)) : '—'}</b>
                  </div>
                )
              })}
            <Hint>{t.dayHoursHint(dayLabel(date, lang, { weekday: 'long' }))}</Hint>
          </Card>
        </>
      )}
    </>
  )
}

/* ---------------- Niños / Bambini ---------------- */

export function Kids() {
  const { d, update, t, lang, open, today } = useApp()
  const pause = (id: string, on: boolean) =>
    update((x) => ({
      ...x,
      kids: x.kids.map((k) => {
        if (k.id !== id) return k
        const pauses = [...k.pauses]
        if (on) pauses.push([today, null])
        else {
          const last = pauses[pauses.length - 1]
          if (last && !last[1]) pauses[pauses.length - 1] = [last[0], addDays(today, -1) < last[0] ? last[0] : addDays(today, -1)]
          if (last && last[0] === today) pauses.pop()
        }
        return { ...k, paused: on, pauses }
      }),
    }))

  return (
    <>
      <H1>{t.tabs.bimbi}</H1>
      {!d.kids.length && <Empty>{t.noKids}</Empty>}
      {d.kids.map((k) => (
        <Card key={k.id}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <b className="text-xl">{k.name}</b>
            <span className="flex gap-1">
              {k.paused && <Chip strong>{t.paused}</Chip>}
              <Chip>{k.rate ? `${chf(k.rate, lang)} / h` : t.noRate}</Chip>
            </span>
          </div>
          <p className="mt-1 text-sm capitalize">{WEEK.filter((w) => k.days.includes(w)).map((w) => weekdayShort(w, lang)).join(' · ') || t.noDays}</p>
          <p className="text-sm text-muted">{t.movesCount(k.moves.length)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Small onClick={() => open({ k: 'kid', id: k.id })}>{t.edit}</Small>
            <Small onClick={() => pause(k.id, !k.paused)}>{k.paused ? t.resume : t.pause}</Small>
          </div>
        </Card>
      ))}
      <Big variant="primary" className="mt-2" onClick={() => open({ k: 'kid' })}>
        <Icon d={ICON.plus} />
        {t.addKid}
      </Big>
      <Hint>{t.kidsHint}</Hint>
    </>
  )
}

/* ---------------- Cobros / Ore e incassi ---------------- */

const QUICK = [30, 60, 120, 180, 240]

export function Billing() {
  const { d, update, t, lang, open, today, nowMin, toast } = useApp()
  const addMins = (kidId: string, mins: number) => {
    update((x) => ({ ...x, hours: [...x.hours, { id: newId(), kidId, mins, date: today, ts: Date.now(), paid: false }] }))
    toast(t.hoursAdded(fmtMins(mins)))
  }
  const total = d.kids.reduce((s, k) => s + amountFor(k, pendingMins(d, k, today, nowMin)), 0)
  const history = [...d.payments].sort((a, b) => b.ts - a.ts).slice(0, 30)

  return (
    <>
      <H1 aside={d.kids.length > 0 && <b className="root-mono text-lg">{chf(total, lang)}</b>}>{t.tabs.ore}</H1>
      <Hint className="-mt-2 mb-4">{t.billingHint}</Hint>
      {!d.kids.length && <Empty>{t.noKids}</Empty>}
      {d.kids.map((k) => {
        const mins = pendingMins(d, k, today, nowMin)
        const auto = autoDetail(d, k, today, nowMin).reduce((s, x) => s + x.mins, 0)
        const manual = manualMins(d, k.id)
        return (
          <Card key={k.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <b className="text-xl">{k.name}</b>
              {k.rate ? <span className="text-sm text-muted">{chf(k.rate, lang)} / h</span> : <Chip strong>{t.noRate}</Chip>}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
              <span className="root-mono text-2xl font-bold">{fmtMins(mins)}</span>
              <span className="root-mono text-2xl font-bold">{chf(amountFor(k, mins), lang)}</span>
            </div>
            <p className="text-sm text-muted">
              {k.auto ? t.fromAgenda(fmtMins(auto)) : t.autoOff}
              {manual ? ` · ${t.manual(fmtMins(manual))}` : ''}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK.map((m) => (
                <Small key={m} onClick={() => addMins(k.id, m)}>
                  +{fmtMins(m)}
                </Small>
              ))}
              <Small onClick={() => addMins(k.id, -30)}>−30 min</Small>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Big variant="primary" disabled={!mins} onClick={() => open({ k: 'pay', kidId: k.id })}>
                {t.markPaid}
              </Big>
              <Big onClick={() => open({ k: 'hours', kidId: k.id })}>{t.detail}</Big>
            </div>
          </Card>
        )
      })}

      {history.length > 0 && (
        <>
          <H2>{t.paidHistory}</H2>
          <ul className="border border-ink bg-surface">
            {history.map((p) => (
              <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-grid px-3 py-2 last:border-b-0">
                <span>
                  <b>{d.kids.find((k) => k.id === p.kidId)?.name ?? '—'}</b>{' '}
                  <span className="text-sm text-muted">{dayLabel(toIso(new Date(p.ts)), lang, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </span>
                <span className="root-mono">
                  {fmtMins(p.mins)} · <b>{chf(p.amount, lang)}</b>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

/* ---------------- Respaldo / Copia ---------------- */

export function Backup() {
  const { d, update, replace, t, lang, today, toast, open, bumpImg } = useApp()
  const fileRef = useRef<HTMLInputElement>(null)
  const last = d.settings.lastBackup
  const age = last ? daysBetween(toIso(new Date(last)), today) : null
  const old = age === null || age > 7

  const download = async () => {
    try {
      const imgs = await listImages()
      const withBytes: [string, Blob, Uint8Array][] = []
      for (const [id, b] of imgs) withBytes.push([id, b, new Uint8Array(await b.arrayBuffer())])
      const next: Data = { ...d, settings: { ...d.settings, lastBackup: Date.now() } }
      downloadBlob(backupText(next, withBytes), `agenda-${today}.json`, 'application/json')
      update((x) => ({ ...x, settings: { ...x.settings, lastBackup: Date.now() } }))
      toast(t.backupDone)
    } catch {
      toast(t.backupFailed)
    }
  }

  const load = async (f: File) => {
    if (f.size > MAX_FILE_BYTES) return toast(t.badFile)
    try {
      const r = parseBackup(JSON.parse(await f.text()) as unknown)
      if (!window.confirm(t.confirmReplace)) return
      await clearImages().catch(() => {})
      for (const i of r.images) await putImage(i.id, i.blob)
      replace({ ...r.data, settings: { ...r.data.settings, onboarded: true } })
      bumpImg()
      toast(t.loaded)
    } catch {
      toast(t.badFile)
    }
  }

  return (
    <>
      <H1>{t.tabs.copia}</H1>
      <Card accent={old}>
        <b className="block">{last ? t.lastBackup(dayLabel(toIso(new Date(last)), lang, { day: 'numeric', month: 'long', year: 'numeric' })) : t.neverBackup}</b>
        <p className="mt-1 text-sm">{old ? t.backupWarn : t.backupOk}</p>
      </Card>

      <H2>{t.fileCopy}</H2>
      <div className="grid gap-2 sm:grid-cols-2">
        <Big variant="primary" onClick={() => void download()}>
          {t.download}
        </Big>
        <Big onClick={() => fileRef.current?.click()}>{t.upload}</Big>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void load(f)
        }}
      />
      <Hint>{t.fileHint}</Hint>

      <H2>{t.qrTitle}</H2>
      <div className="grid gap-2 sm:grid-cols-2">
        <Big onClick={() => open({ k: 'qrShow' })} disabled={!d.kids.length}>
          {t.qrShow}
        </Big>
        <Big onClick={() => open({ k: 'qrRead' })}>{t.qrRead}</Big>
      </div>
      <Hint>{t.qrHint}</Hint>

      <H2>{t.allApps}</H2>
      <Hint className="mt-0">{t.allAppsHint}</Hint>

      <H2>{t.examplesTitle}</H2>
      <div className="grid gap-2 sm:grid-cols-2">
        <Big
          onClick={() => {
            if (d.kids.length && !window.confirm(t.confirmSamples)) return
            update((x) => ({ ...emptyData(), kids: sampleKids(t.sampleNames, today), settings: x.settings }))
            void clearImages().then(bumpImg)
            toast(t.samplesLoaded)
          }}
        >
          {t.restoreSamples}
        </Big>
        <Big
          variant="danger"
          onClick={() => {
            if (!window.confirm(t.confirmWipe)) return
            update((x) => ({ ...emptyData(), settings: x.settings }))
            void clearImages().then(bumpImg)
            toast(t.wiped)
          }}
        >
          {t.wipe}
        </Big>
      </div>
    </>
  )
}
