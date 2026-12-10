import { useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Checkbox, Section, Segmented, Select, TextInput } from '@root/components/ui'
import { downloadBlob, readJsonFile } from '@root/storage'
import { chf, franchiseFor, FRANCHISES, parseAmount, shares, summarize, yearOf } from './lib/calc'
import { getFile, MAX_FILE_BYTES, putFile } from './lib/files'
import { archiveZip, billsCsv, type CsvLabels } from './lib/export'
import { newPerson, useFattureStore } from './store'
import { BILL_KINDS, type Attachment, type Bill, type BillKind, type Person } from './types'
import { UI_TEXT } from './uiText'

type T = (typeof UI_TEXT)['it']

async function storeFiles(list: FileList | null, t: T, onError: (m: string) => void): Promise<Attachment[]> {
  const out: Attachment[] = []
  for (const f of [...(list ?? [])].slice(0, 10)) {
    if (f.size > MAX_FILE_BYTES) {
      onError(t.tooBig(f.name))
      continue
    }
    const id = crypto.randomUUID()
    await putFile(id, f)
    out.push({ id, name: f.name.slice(0, 200), type: f.type, size: f.size })
  }
  return out
}

async function openAttachment(a: Attachment) {
  const blob = await getFile(a.id)
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener'
  // Images and PDFs open in a new tab; anything else downloads.
  if (!/^(image\/|application\/pdf)/.test(a.type)) link.download = a.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function Stat({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className="py-1.5">
      <div className="text-xs text-muted">{label}</div>
      <div className={`root-mono ${strong ? 'text-lg font-bold' : 'text-sm'}`}>{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  )
}

function BillRow({
  t,
  bill,
  person,
  share,
  onChange,
  onRemove,
  onFiles,
}: {
  t: T
  bill: Bill
  person: string
  share: number
  onChange: (patch: Partial<Bill>) => void
  onRemove: () => void
  onFiles: (files: FileList | null) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const expected = bill.amount - share
  const [refund, setRefund] = useState(bill.reimbursed === null ? '' : bill.reimbursed.toFixed(2))
  return (
    <li className="border-b border-grid py-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-bold">{bill.provider || '—'}</div>
          <div className="text-xs text-muted">
            <span className="root-mono">{bill.date.split('-').reverse().join('.')}</span> · {person} · {t.kindsShort[bill.kind]}
            {bill.note ? ` · ${bill.note}` : ''}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="root-mono font-bold">{chf(bill.amount)}</div>
          <div className="root-mono text-xs text-muted">{bill.kind === 'out' ? t.kindsShort.out : `${t.share} ${chf(share)}`}</div>
        </div>
      </div>
      {bill.files.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-3">
          {bill.files.map((f) => (
            <button key={f.id} type="button" onClick={() => void openAttachment(f)} className="cursor-pointer text-xs underline hover:text-accent" title={f.name}>
              {t.openFile} · {f.name.length > 28 ? `${f.name.slice(0, 26)}…` : f.name}
            </button>
          ))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Checkbox label={t.paid} checked={bill.paid} onChange={(paid) => onChange({ paid })} />
        {bill.kind === 'garant' && <Checkbox label={t.sent} checked={bill.sent} onChange={(sent) => onChange({ sent })} />}
        {bill.kind === 'garant' && (
          <label className="flex items-center gap-2 text-xs">
            <span className="text-muted">{t.reimbursed}</span>
            <input
              className="root-input root-mono w-24 !py-1"
              value={refund}
              inputMode="decimal"
              placeholder={chf(expected)}
              title={t.reimbursedHint(chf(expected))}
              onChange={(e) => {
                setRefund(e.target.value)
                const v = e.target.value.trim()
                if (v === '') onChange({ reimbursed: null })
                else if (/^0+([.,]0*)?$/.test(v)) onChange({ reimbursed: 0 })
                else {
                  const n = parseAmount(v)
                  if (n !== null) onChange({ reimbursed: n })
                }
              }}
            />
          </label>
        )}
        <div className="ml-auto flex gap-3 text-xs">
          <button type="button" className="cursor-pointer text-muted hover:text-ink" onClick={() => fileRef.current?.click()}>
            {t.addFile}
          </button>
          <button type="button" className="cursor-pointer text-accent" onClick={onRemove}>
            {t.delete}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf,.pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              onFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      </div>
    </li>
  )
}

function sampleData(t: T, year: string): { people: Person[]; bills: Bill[] } {
  const [a, b] = [newPerson(t.sample.people[0]), { ...newPerson(t.sample.people[1]), type: 'child' as const }]
  a.franchise[year] = 1500
  b.franchise[year] = 0
  const p = t.sample.providers
  const bill = (personId: string, md: string, provider: string, amount: number, kind: BillKind, extra: Partial<Bill> = {}): Bill => ({
    id: crypto.randomUUID(), personId, date: `${year}-${md}`, provider, amount, kind,
    paid: true, sent: false, reimbursed: null, note: '', files: [], ...extra,
  })
  return {
    people: [a, b],
    bills: [
      bill(a.id, '01-14', p[0]!, 186.4, 'garant', { sent: true, reimbursed: 0 }),
      bill(a.id, '02-03', p[1]!, 64.9, 'payant'),
      bill(a.id, '03-20', p[2]!, 2840, 'payant', { paid: false }),
      bill(a.id, '04-11', p[0]!, 142.2, 'garant', { sent: true, reimbursed: 127.98 }),
      bill(a.id, '05-02', p[3]!, 310, 'out'),
      bill(b.id, '02-17', p[4]!, 98.5, 'garant', { sent: true, reimbursed: 88.65 }),
      bill(b.id, '05-08', p[4]!, 120, 'garant'),
    ],
  }
}

export function FattureApp() {
  const store = useFattureStore()
  const { lang, people, setPeople, bills, setBills, today } = store
  const t = UI_TEXT[lang]
  const [year, setYear] = useState(yearOf(today))
  const [filter, setFilter] = useState('all')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const backupRef = useRef<HTMLInputElement>(null)
  const draftFiles = useRef<HTMLInputElement>(null)

  // New-bill form
  const [personId, setPersonId] = useState(people[0]?.id ?? '')
  const [date, setDate] = useState(today)
  const [provider, setProvider] = useState('')
  const [amount, setAmount] = useState('')
  const [kind, setKind] = useState<BillKind>('garant')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState<Attachment[]>([])

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text })
    setTimeout(() => setMessage(null), 4000)
  }
  const nameOf = (p: Person | undefined, i = 0) => p?.name.trim() || t.unnamed(i + 1)
  const activePerson = people.find((p) => p.id === personId) ? personId : (people[0]?.id ?? '')

  const years = useMemo(() => {
    const ys = new Set([yearOf(today), year, ...bills.map((b) => yearOf(b.date))])
    return [...ys].sort().reverse()
  }, [bills, today, year])

  const yearBills = bills.filter((b) => yearOf(b.date) === year)
  const shareMap = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of people) for (const [k, v] of shares(p, year, bills)) m.set(k, v)
    return m
  }, [people, bills, year])
  const visible = yearBills.filter((b) => filter === 'all' || b.personId === filter).sort((x, y) => y.date.localeCompare(x.date))

  const todo = {
    pay: yearBills.filter((b) => !b.paid && b.kind !== 'payant').length,
    send: yearBills.filter((b) => b.kind === 'garant' && !b.sent).length,
    refund: yearBills.filter((b) => b.kind === 'garant' && b.sent && b.reimbursed === null).length,
  }

  const update = (id: string, patch: Partial<Bill>) => setBills((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)))

  function addBill() {
    const value = parseAmount(amount)
    if (value === null) return flash(false, t.invalidAmount)
    const bill: Bill = {
      id: crypto.randomUUID(),
      personId: activePerson,
      date,
      provider: provider.trim(),
      amount: value,
      kind,
      paid: kind === 'payant',
      sent: false,
      reimbursed: null,
      note: note.trim(),
      files: pending,
    }
    setBills((bs) => [...bs, bill])
    setYear(yearOf(date))
    setProvider('')
    setAmount('')
    setNote('')
    setPending([])
  }

  const csvLabels: CsvLabels = { ...t.csv, kinds: t.kindsShort }
  const csvFor = () => billsCsv(yearBills, people, shareMap, csvLabels)

  async function exportZip() {
    setBusy(true)
    try {
      const zip = await archiveZip(`fatture-mediche-${year}.csv`, csvFor(), yearBills, people, getFile)
      downloadBlob(zip, `fatture-mediche-${year}.zip`, 'application/zip')
    } finally {
      setBusy(false)
    }
  }

  const actions = (
    <Button
      onClick={() => {
        if (bills.length > 0 && !window.confirm(t.sampleConfirm)) return
        const s = sampleData(t, yearOf(today))
        setPeople(s.people)
        setBills(s.bills)
        setPersonId(s.people[0]!.id)
        setYear(yearOf(today))
      }}
    >
      {t.loadSample}
    </Button>
  )

  return (
    <RootShell app="fatture-mediche" lang={lang} onLangChange={store.setLang} actions={actions}>
      <div className="border-b border-grid bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
          <p className="text-xs text-muted">{t.autosave}</p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="root-label">{t.year}</span>
            <Segmented size="sm" label={t.year} value={year} onChange={setYear} options={years.slice(0, 5).map((y) => ({ value: y, label: y }))} />
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1600px] gap-x-8 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-6">
        <div className="py-5">
          <Section index="01" title={t.newBill}>
            <form
              className="grid grid-cols-6 gap-3"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                addBill()
              }}
            >
              <Select
                className="col-span-6 sm:col-span-3"
                label={t.person}
                value={activePerson}
                options={people.map((p, i) => ({ value: p.id, label: nameOf(p, i) }))}
                onChange={setPersonId}
              />
              <div className="col-span-6 sm:col-span-3">
                <label className="root-label mb-1" htmlFor="bill-date">
                  {t.date}
                </label>
                <input id="bill-date" type="date" className="root-input root-mono" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
              </div>
              <TextInput className="col-span-6 sm:col-span-4" label={t.provider} value={provider} maxLength={120} onChange={setProvider} />
              <TextInput className="col-span-6 sm:col-span-2" label={t.amount} value={amount} maxLength={14} mono placeholder="0.00" onChange={setAmount} />
              <div className="col-span-6">
                <span className="root-label mb-1 block">{t.kind}</span>
                <div role="radiogroup" aria-label={t.kind} className="grid gap-px border border-ink bg-ink">
                  {BILL_KINDS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={k === kind}
                      onClick={() => setKind(k)}
                      className={`cursor-pointer px-3 py-2 text-left text-sm ${k === kind ? 'bg-ink font-bold text-paper' : 'bg-surface hover:bg-grid'}`}
                    >
                      {t.kinds[k]}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted">{t.kindHint}</p>
              </div>
              <TextInput className="col-span-6" label={t.note} value={note} maxLength={500} onChange={setNote} />
              <div className="col-span-6 flex flex-wrap items-center gap-2">
                <Button onClick={() => draftFiles.current?.click()}>{t.attach}</Button>
                {pending.length > 0 && <span className="text-xs text-muted">{t.attached(pending.length)}</span>}
                <input
                  ref={draftFiles}
                  type="file"
                  accept="image/*,application/pdf,.pdf"
                  multiple
                  className="hidden"
                  onChange={async (e) => {
                    const list = e.target.files
                    const added = await storeFiles(list, t, (m) => flash(false, m))
                    e.target.value = ''
                    setPending((p) => [...p, ...added])
                  }}
                />
                <Button type="submit" variant="primary" className="ml-auto">
                  {t.add}
                </Button>
              </div>
              {message && (
                <p role="status" className={`col-span-6 text-xs ${message.ok ? 'text-ink' : 'text-accent'}`}>
                  {message.text}
                </p>
              )}
            </form>
          </Section>

          <Section index="02" title={t.people}>
            <p className="mb-3 text-xs text-muted">{t.peopleHint}</p>
            <div className="flex flex-col gap-3">
              {people.map((p, i) => (
                <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-2">
                  <TextInput
                    label={t.personName}
                    value={p.name}
                    maxLength={60}
                    placeholder={t.unnamed(i + 1)}
                    onChange={(name) => setPeople((ps) => ps.map((x) => (x.id === p.id ? { ...x, name } : x)))}
                  />
                  <Select
                    label={t.personType}
                    value={p.type}
                    options={(['adult', 'child'] as const).map((v) => ({ value: v, label: t.types[v] }))}
                    onChange={(type) => setPeople((ps) => ps.map((x) => (x.id === p.id ? { ...x, type, franchise: { ...x.franchise, [year]: FRANCHISES[type][0]! } } : x)))}
                  />
                  <Select
                    label={`${t.franchise} ${year}`}
                    value={franchiseFor(p, year)}
                    options={[...new Set([...FRANCHISES[p.type], franchiseFor(p, year)])].sort((a, b) => a - b).map((f) => ({ value: f, label: `CHF ${chf(f).replace('.00', '')}` }))}
                    onChange={(f) => setPeople((ps) => ps.map((x) => (x.id === p.id ? { ...x, franchise: { ...x.franchise, [year]: f } } : x)))}
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setPeople((ps) => [...ps, newPerson()])}>{t.addPerson}</Button>
                {people.length > 1 && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      const last = people[people.length - 1]!
                      if (bills.some((b) => b.personId === last.id)) return flash(false, t.removePersonBlocked)
                      setPeople((ps) => ps.slice(0, -1))
                    }}
                  >
                    {t.removePerson} «{nameOf(people[people.length - 1], people.length - 1)}»
                  </Button>
                )}
              </div>
            </div>
          </Section>

          <Section index="03" title={t.exportTitle}>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => downloadBlob(csvFor(), `fatture-mediche-${year}.csv`, 'text/csv;charset=utf-8')} disabled={yearBills.length === 0}>
                {t.exportCsv}
              </Button>
              <Button variant="primary" onClick={() => void exportZip()} disabled={busy || yearBills.length === 0}>
                {t.exportZip}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">{t.exportHint}</p>
            <h3 className="root-label mt-5 mb-1">{t.taxTitle}</h3>
            <p className="text-xs">{t.taxNote}</p>
          </Section>

          <details className="border-t border-grid py-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">{t.moveDevice}</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => downloadBlob(JSON.stringify(store.exportBackup(), null, 2), `root-fatture-mediche-backup-${today}.json`, 'application/json')}>
                {t.exportJson}
              </Button>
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
              <Button variant="danger" onClick={() => window.confirm(t.clearConfirm) && void store.clearAll()}>
                {t.clearAll}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">{t.backupNote}</p>
          </details>
        </div>

        <div className="py-5">
          <section className="border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              {t.summary} {year}
            </h2>
            <div className="mt-2 grid gap-px border border-ink bg-ink sm:grid-cols-2">
              {people.map((p, i) => {
                const s = summarize(p, year, bills)
                return (
                  <div key={p.id} className="bg-surface p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-bold">{nameOf(p, i)}</h3>
                      <span className="root-mono text-xs text-muted">CHF {chf(s.total)}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-x-4">
                      <Stat label={t.franchiseUsed} value={`${chf(s.franchiseUsed)} / ${chf(s.franchise)}`} />
                      <Stat label={t.percentUsed} value={`${chf(s.capUsed)} / ${chf(s.cap)}`} />
                      <Stat label={t.refund} value={chf(s.refundExpected - s.refundReceived)} sub={t.refundOf(chf(s.refundReceived), chf(s.refundExpected))} />
                      <Stat label={t.payToInsurer} value={chf(s.payToInsurer)} />
                      <Stat label={t.notCovered} value={chf(s.notCovered)} />
                      <Stat label={t.forTaxes} value={chf(s.outOfPocket)} strong />
                    </div>
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-muted">{t.disclaimer}</p>
          </section>

          <section className="mt-6 border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">{t.todo}</h2>
            <ul className="mt-2 flex flex-wrap gap-2 text-sm">
              {todo.pay + todo.send + todo.refund === 0 && <li className="text-muted">{t.allDone}</li>}
              {todo.pay > 0 && <li className="border border-accent px-2 py-1 text-accent">{t.todoPay(todo.pay)}</li>}
              {todo.send > 0 && <li className="border border-accent px-2 py-1 text-accent">{t.todoSend(todo.send)}</li>}
              {todo.refund > 0 && <li className="border border-ink px-2 py-1">{t.todoRefund(todo.refund)}</li>}
            </ul>
          </section>

          <section className="mt-6 border-t border-ink pt-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="text-sm font-bold tracking-wide uppercase">
                {t.bills} {year} · {yearBills.length}
              </h2>
              {people.length > 1 && (
                <Select
                  label={t.person}
                  value={filter}
                  options={[{ value: 'all', label: t.allPeople }, ...people.map((p, i) => ({ value: p.id, label: nameOf(p, i) }))]}
                  onChange={setFilter}
                />
              )}
            </div>
            {visible.length === 0 ? (
              <p className="py-6 text-sm text-muted">{t.noBills}</p>
            ) : (
              <ul className="mt-2">
                {visible.map((b) => (
                  <BillRow
                    key={b.id}
                    t={t}
                    bill={b}
                    person={nameOf(people.find((p) => p.id === b.personId), people.findIndex((p) => p.id === b.personId))}
                    share={shareMap.get(b.id) ?? 0}
                    onChange={(patch) => update(b.id, patch)}
                    onRemove={() => window.confirm(t.deleteConfirm) && store.removeBill(b.id)}
                    onFiles={async (list) => {
                      const added = await storeFiles(list, t, (m) => flash(false, m))
                      setBills((bs) => bs.map((x) => (x.id === b.id ? { ...x, files: [...x.files, ...added] } : x)))
                    }}
                  />
                ))}
              </ul>
            )}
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
