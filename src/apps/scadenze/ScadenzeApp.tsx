import { useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Section, Segmented, Select, TextArea, TextInput } from '@root/components/ui'
import { downloadBlob, readJson, readJsonFile, writeJson } from '@root/storage'
import { todayIso } from '@root/date'
import { addMonths, isMonthDay, swiss } from './lib/dates'
import { sortKey, statusOf, totalYearly, type Status } from './lib/deadlines'
import { buildIcs } from './lib/ics'
import { handoffFor, HANDOFF_KEY } from './lib/letter'
import { newContract, useScadenzeStore } from './store'
import { CATEGORIES, PERIODS, PRESETS, RULES, type Address, type Contract } from './types'
import { UI_TEXT } from './uiText'

type T = (typeof UI_TEXT)['it']

const RENEW_OPTIONS = [0, 1, 3, 6, 12, 24, 36]
const NOTICE_OPTIONS = [0, 1, 2, 3, 4, 6, 12]
const LEAD_OPTIONS = [14, 30, 60, 90]
const MAIL_OPTIONS = [0, 3, 5, 10]

const chf = (n: number) => n.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const datesToText = (ds: string[]) => ds.map((d) => d.split('-').reverse().join('.')).join(', ')

/** "31.03, 30.6" → ["03-31", "06-30"]; null when something cannot be read. */
function textToDates(text: string): string[] | null {
  const parts = text.split(/[,;\s]+/).filter(Boolean)
  const out: string[] = []
  for (const p of parts) {
    const m = /^(\d{1,2})[./-](\d{1,2})\.?$/.exec(p)
    if (!m) return null
    const md = `${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`
    if (!isMonthDay(md)) return null
    out.push(md)
  }
  return [...new Set(out)].sort()
}

function parseCost(text: string): number | null | 'bad' {
  const v = text.trim().replace(/['’\s]/g, '').replace(',', '.')
  if (!v) return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n * 100) / 100 : 'bad'
}

function sample(t: T, today: string): Contract[] {
  const s = t.sample
  const year = Number(today.slice(0, 4))
  const mk = (over: Partial<Contract>): Contract => ({ ...newContract(), holder: s.holder, ...PRESETS[over.category ?? 'other'], ...over })
  const addr = (name: string, street: string, no: string, zip: string, town: string): Address => ({ name, line2: '', street, buildingNumber: no, postalCode: zip, town, country: 'CH' })
  return [
    mk({ name: s.lamal, category: 'lamal', number: '123.4567.89', cost: 412.6, recipient: addr(s.insurer, 'Via Esempio', '1', '6900', 'Lugano') }),
    mk({ name: s.phone, category: 'telecom', number: 'K-55821', cost: 39.9, recipient: addr(s.telco, 'Via Esempio', '2', '6500', 'Bellinzona') }),
    mk({ name: s.flat, category: 'rent', cost: 1650, recipient: addr(s.landlord, 'Via Esempio', '3', '6600', 'Locarno') }),
    mk({ name: s.car, category: 'insurance', number: 'P-99.123', termEnd: `${year}-12-31`, cost: 780 }),
    mk({ name: s.gym, category: 'subscription', termEnd: addMonths(today, 2), cost: 690 }),
  ]
}

function StatusLine({ t, st }: { t: T; st: Status }) {
  switch (st.kind) {
    case 'open': {
      const n = st.next
      const hot = st.urgency !== 'later'
      return (
        <div className="text-right">
          <div className="text-xs text-muted">{t.deadline}</div>
          <div className={`root-mono font-bold ${hot ? 'text-accent' : ''}`}>{swiss(n.deadline)}</div>
          <div className={`text-xs ${hot ? 'text-accent' : 'text-muted'}`}>{t.daysLeft(n.daysLeft)}</div>
        </div>
      )
    }
    case 'expires':
      return <div className="text-right text-xs text-muted">{t.expires(swiss(st.end))}</div>
    case 'cancelled':
      return <div className="text-right text-xs font-bold">{t.cancelled(swiss(st.ends))}</div>
    case 'ended':
      return <div className="text-right text-xs text-muted">{t.ended(swiss(st.ends))}</div>
    case 'unknown':
      return <div className="text-right text-xs text-accent">{t.unknown}</div>
  }
}

function ContractRow({
  t,
  c,
  st,
  today,
  onEdit,
  onWrite,
  onSent,
  onUndo,
  onDelete,
}: {
  t: T
  c: Contract
  st: Status
  today: string
  onEdit: () => void
  onWrite: (ends: string) => void
  onSent: (ends: string) => void
  onUndo: () => void
  onDelete: () => void
}) {
  const ends = st.kind === 'open' ? st.next.end : null
  const done = st.kind === 'cancelled' || st.kind === 'ended'
  return (
    <li className={`border-b border-grid py-3 text-sm ${st.kind === 'ended' ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-bold">{c.name}</div>
          <div className="text-xs text-muted">
            {t.categories[c.category]}
            {c.number ? <span className="root-mono"> · {c.number}</span> : null}
            {c.cost !== null ? <span className="root-mono"> · CHF {chf(c.cost)} {t.per[c.per]}</span> : null}
          </div>
          {st.kind === 'open' && (
            <div className="mt-1 text-xs">
              {t.sendBy(swiss(st.next.sendBy < today ? today : st.next.sendBy))} · {t.endsOn(swiss(st.next.end))}
            </div>
          )}
          {c.note && <div className="mt-1 text-xs text-muted">{c.note}</div>}
        </div>
        <div className="shrink-0">
          <StatusLine t={t} st={st} />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        {ends && (
          <button type="button" className="cursor-pointer font-bold underline hover:text-accent" onClick={() => onWrite(ends)}>
            {t.write}
          </button>
        )}
        {ends && (
          <button type="button" className="cursor-pointer underline hover:text-accent" onClick={() => onSent(ends)}>
            {t.markSent}
          </button>
        )}
        {done && c.cancelled && (
          <button type="button" className="cursor-pointer underline hover:text-accent" onClick={onUndo}>
            {t.undoSent}
          </button>
        )}
        <div className="ml-auto flex gap-3">
          <button type="button" className="cursor-pointer text-muted hover:text-ink" onClick={onEdit}>
            {t.edit}
          </button>
          <button type="button" className="cursor-pointer text-accent" onClick={onDelete}>
            {t.delete}
          </button>
        </div>
      </div>
    </li>
  )
}

export function ScadenzeApp() {
  const store = useScadenzeStore()
  const { lang, contracts, settings, setSettings } = store
  const t = UI_TEXT[lang]
  const today = todayIso()

  const [draft, setDraft] = useState<Contract>(newContract)
  const [editing, setEditing] = useState(false)
  const [datesText, setDatesText] = useState('')
  const [costText, setCostText] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const backupRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text })
    setTimeout(() => setMessage(null), 4000)
  }
  const patch = (p: Partial<Contract>) => setDraft((d) => ({ ...d, ...p }))
  const patchAddr = (p: Partial<Address>) => setDraft((d) => ({ ...d, recipient: { ...d.recipient, ...p } }))

  const rows = useMemo(
    () =>
      contracts
        .map((c) => ({ c, st: statusOf(c, today, settings) }))
        .sort((a, b) => sortKey(a.st).localeCompare(sortKey(b.st)) || a.c.name.localeCompare(b.c.name)),
    [contracts, today, settings],
  )
  const urgent = rows.filter((r) => r.st.kind === 'open' && r.st.urgency !== 'later')
  const activeCount = rows.filter((r) => r.st.kind !== 'ended').length
  const yearly = totalYearly(contracts, today)

  function resetForm() {
    setDraft(newContract())
    setEditing(false)
    setDatesText('')
    setCostText('')
  }

  function startEdit(c: Contract) {
    setDraft(c)
    setEditing(true)
    setDatesText(datesToText(c.dates))
    setCostText(c.cost === null ? '' : c.cost.toFixed(2))
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function submit() {
    const name = draft.name.trim()
    if (!name) return flash(false, t.nameRequired)
    const dates = draft.rule === 'dates' ? textToDates(datesText) : draft.dates
    if (dates === null || (draft.rule === 'dates' && dates.length === 0)) return flash(false, t.datesInvalid)
    if (draft.rule === 'term' && !draft.termEnd) return flash(false, t.termRequired)
    const cost = parseCost(costText)
    if (cost === 'bad') return flash(false, t.costInvalid)
    store.save({ ...draft, name, dates, cost, number: draft.number.trim(), holder: draft.holder.trim(), note: draft.note.trim() })
    flash(true, t.saved)
    resetForm()
  }

  function writeLetter(c: Contract, ends: string) {
    if (readJson('root/lettere/draft') !== undefined && !window.confirm(t.writeConfirm)) return
    writeJson(HANDOFF_KEY, handoffFor(c, ends, lang))
    window.location.href = '../lettere/?da=scadenze'
  }

  function exportCalendar() {
    const events = rows.flatMap(({ c, st }) =>
      st.kind === 'open'
        ? [
            {
              uid: `${c.id}-${st.next.end}`,
              date: st.next.sendBy < today ? today : st.next.sendBy,
              summary: t.icsSummary(c.name),
              description: t.icsDescription(swiss(st.next.deadline), swiss(st.next.sendBy), swiss(st.next.end)),
            },
          ]
        : [],
    )
    downloadBlob(buildIcs(events, t.icsAlarm), `scadenze-${today}.ics`, 'text/calendar;charset=utf-8')
  }

  const actions = (
    <Button
      onClick={() => {
        if (contracts.length > 0 && !window.confirm(t.sampleConfirm)) return
        store.setContracts(sample(t, today))
        resetForm()
      }}
    >
      {t.loadSample}
    </Button>
  )

  const openRows = rows.filter((r) => r.st.kind === 'open').length

  return (
    <RootShell app="scadenze" lang={lang} onLangChange={store.setLang} actions={actions}>
      <div className="border-b border-grid bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
          <p className="text-xs text-muted">{t.autosave}</p>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1600px] gap-x-8 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-6">
        <div className="py-5">
          <Section index="01" title={editing ? t.editContract : t.newContract}>
            <form
              ref={formRef}
              className="grid scroll-mt-20 grid-cols-6 gap-3"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <Select
                className="col-span-6 sm:col-span-3"
                label={t.category}
                value={draft.category}
                options={CATEGORIES.map((c) => ({ value: c, label: t.categories[c] }))}
                onChange={(category) => {
                  const p = PRESETS[category]
                  patch({ category, ...p })
                  setDatesText(datesToText(p.dates))
                }}
              />
              <TextInput className="col-span-6 sm:col-span-3" label={t.name} value={draft.name} maxLength={80} placeholder={t.namePh} onChange={(name) => patch({ name })} />
              {t.categoryHints[draft.category] && <p className="col-span-6 -mt-1 text-xs text-muted">{t.categoryHints[draft.category]}</p>}
              <TextInput className="col-span-6 sm:col-span-3" label={t.number} value={draft.number} maxLength={60} mono onChange={(number) => patch({ number })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.holder} value={draft.holder} maxLength={70} onChange={(holder) => patch({ holder })} />

              <div className="col-span-6">
                <span className="root-label mb-1 block">{t.rule}</span>
                <Segmented label={t.rule} value={draft.rule} onChange={(rule) => patch({ rule })} options={RULES.map((r) => ({ value: r, label: t.rules[r] }))} />
              </div>
              {draft.rule === 'term' && (
                <>
                  <div className="col-span-6 sm:col-span-3">
                    <label className="root-label mb-1" htmlFor="term-end">
                      {t.termEnd}
                    </label>
                    <input id="term-end" type="date" className="root-input root-mono" value={draft.termEnd} onChange={(e) => patch({ termEnd: e.target.value })} />
                  </div>
                  <Select
                    className="col-span-6 sm:col-span-3"
                    label={t.renew}
                    value={draft.renewMonths}
                    options={[...new Set([...RENEW_OPTIONS, draft.renewMonths])].sort((a, b) => a - b).map((n) => ({ value: n, label: t.renewOpt(n) }))}
                    onChange={(renewMonths) => patch({ renewMonths })}
                  />
                </>
              )}
              {draft.rule === 'dates' && (
                <TextInput className="col-span-6" label={t.dates} value={datesText} maxLength={80} mono hint={t.datesHint} placeholder="31.12" onChange={setDatesText} />
              )}
              <Select
                className="col-span-6 sm:col-span-2"
                label={t.notice}
                value={draft.noticeMonths}
                options={[...new Set([...NOTICE_OPTIONS, draft.noticeMonths])].sort((a, b) => a - b).map((n) => ({ value: n, label: t.noticeOpt(n) }))}
                onChange={(noticeMonths) => patch({ noticeMonths })}
              />
              <TextInput className="col-span-3 sm:col-span-2" label={t.cost} value={costText} maxLength={14} mono placeholder="0.00" onChange={setCostText} />
              <Select
                className="col-span-3 sm:col-span-2"
                label={'\u00a0'}
                value={draft.per}
                options={PERIODS.map((p) => ({ value: p, label: t.per[p] }))}
                onChange={(per) => patch({ per })}
              />

              <details className="col-span-6 border-t border-grid pt-2">
                <summary className="cursor-pointer text-sm text-muted hover:text-ink">{t.recipient}</summary>
                <div className="mt-3 grid grid-cols-6 gap-3">
                  <TextInput className="col-span-6" label={t.recName} value={draft.recipient.name} maxLength={70} onChange={(name) => patchAddr({ name })} />
                  <TextInput className="col-span-6" label={t.recLine2} value={draft.recipient.line2} maxLength={70} onChange={(line2) => patchAddr({ line2 })} />
                  <TextInput className="col-span-4" label={t.recStreet} value={draft.recipient.street} maxLength={70} onChange={(street) => patchAddr({ street })} />
                  <TextInput className="col-span-2" label={t.recNo} value={draft.recipient.buildingNumber} maxLength={16} onChange={(buildingNumber) => patchAddr({ buildingNumber })} />
                  <TextInput className="col-span-2" label={t.recZip} value={draft.recipient.postalCode} maxLength={16} mono onChange={(postalCode) => patchAddr({ postalCode })} />
                  <TextInput className="col-span-4" label={t.recTown} value={draft.recipient.town} maxLength={35} onChange={(town) => patchAddr({ town })} />
                </div>
              </details>
              <TextArea className="col-span-6" label={t.note} value={draft.note} rows={2} maxLength={500} onChange={(note) => patch({ note })} />

              <div className="col-span-6 flex flex-wrap items-center gap-2">
                {editing && (
                  <Button variant="ghost" onClick={resetForm}>
                    {t.cancelEdit}
                  </Button>
                )}
                <Button type="submit" variant="primary" className="ml-auto">
                  {editing ? t.save : t.add}
                </Button>
              </div>
              {message && (
                <p role="status" className={`col-span-6 text-xs ${message.ok ? 'text-ink' : 'text-accent'}`}>
                  {message.text}
                </p>
              )}
            </form>
          </Section>

          <Section index="02" title={t.remindersTitle}>
            <div className="grid grid-cols-2 gap-3">
              <Select label={t.leadDays} value={settings.leadDays} options={[...new Set([...LEAD_OPTIONS, settings.leadDays])].sort((a, b) => a - b).map((n) => ({ value: n, label: t.leadOpt(n) }))} onChange={(leadDays) => setSettings((s) => ({ ...s, leadDays }))} />
              <Select label={t.mailDays} value={settings.mailDays} options={[...new Set([...MAIL_OPTIONS, settings.mailDays])].sort((a, b) => a - b).map((n) => ({ value: n, label: t.mailOpt(n) }))} onChange={(mailDays) => setSettings((s) => ({ ...s, mailDays }))} />
            </div>
            <p className="mt-2 text-xs text-muted">{t.mailHint}</p>
            <div className="mt-4">
              <Button variant="primary" onClick={exportCalendar} disabled={openRows === 0}>
                {t.calendar}
              </Button>
              <p className="mt-2 text-xs text-muted">{t.calendarHint}</p>
            </div>
          </Section>

          <details className="border-t border-grid py-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">{t.moveDevice}</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => downloadBlob(JSON.stringify(store.exportBackup(), null, 2), `root-scadenze-backup-${today}.json`, 'application/json')}>{t.exportJson}</Button>
              <Button onClick={() => backupRef.current?.click()}>{t.importJson}</Button>
              <input
                ref={backupRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  try {
                    const ok = store.importBackup(await readJsonFile(file))
                    flash(ok, ok ? t.importOk : t.importError)
                  } catch {
                    flash(false, t.importError)
                  }
                }}
              />
              <Button variant="danger" onClick={() => window.confirm(t.clearConfirm) && (store.clearAll(), resetForm())}>
                {t.clearAll}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">{t.backupNote}</p>
          </details>
        </div>

        <div className="py-5">
          <section className="border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">{t.overview}</h2>
            <div className="mt-2 grid grid-cols-3 gap-px border border-ink bg-ink">
              <div className="bg-surface p-3">
                <div className="text-xs text-muted">{t.active}</div>
                <div className="root-mono text-lg font-bold">{activeCount}</div>
              </div>
              <div className="bg-surface p-3">
                <div className="text-xs text-muted">{t.perYear}</div>
                <div className="root-mono text-lg font-bold">{chf(yearly)}</div>
                <div className="root-mono text-xs text-muted">
                  {chf(yearly / 12)} {t.perMonth}
                </div>
              </div>
              <div className="bg-surface p-3">
                <div className="text-xs text-muted">{t.dueSoon}</div>
                <div className={`root-mono text-lg font-bold ${urgent.length ? 'text-accent' : ''}`}>{urgent.length}</div>
              </div>
            </div>
          </section>

          <section className="mt-6 border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">{t.todo}</h2>
            {urgent.length === 0 ? (
              <p className="py-3 text-sm text-muted">{t.nothingDue}</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {urgent.map(({ c, st }) =>
                  st.kind === 'open' ? (
                    <li key={c.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 border px-3 py-2 text-sm ${st.urgency === 'now' ? 'border-accent' : 'border-ink'}`}>
                      <span className="font-bold">{c.name}</span>
                      <span className="text-xs">
                        {t.deadline} <span className="root-mono font-bold">{swiss(st.next.deadline)}</span> · {t.daysLeft(st.next.daysLeft)}
                      </span>
                      <button type="button" className="ml-auto cursor-pointer text-xs font-bold underline hover:text-accent" onClick={() => writeLetter(c, st.next.end)}>
                        {t.write}
                      </button>
                    </li>
                  ) : null,
                )}
              </ul>
            )}
          </section>

          <section className="mt-6 border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              {t.list} · {contracts.length}
            </h2>
            {rows.length === 0 ? (
              <p className="py-6 text-sm text-muted">{t.empty}</p>
            ) : (
              <ul className="mt-2">
                {rows.map(({ c, st }) => (
                  <ContractRow
                    key={c.id}
                    t={t}
                    c={c}
                    st={st}
                    today={today}
                    onEdit={() => startEdit(c)}
                    onWrite={(ends) => writeLetter(c, ends)}
                    onSent={(ends) => window.confirm(t.markSentConfirm(swiss(ends))) && store.save({ ...c, cancelled: { sent: today, ends } })}
                    onUndo={() => store.save({ ...c, cancelled: null })}
                    onDelete={() => {
                      if (!window.confirm(t.deleteConfirm)) return
                      store.remove(c.id)
                      if (draft.id === c.id) resetForm()
                    }}
                  />
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-muted">{t.disclaimer}</p>
          </section>

          <section className="mt-8 border-t border-ink pt-3">
            <h2 className="root-label mb-3">{t.whyTitle}</h2>
            <div className="grid gap-3 text-sm md:grid-cols-3">
              {t.why.map((p, i) => (
                <p key={i} className={i === 2 ? 'font-bold' : ''}>
                  {p}
                </p>
              ))}
            </div>
          </section>
        </div>
      </div>
    </RootShell>
  )
}
