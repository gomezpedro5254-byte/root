import { useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Section, Segmented, Select, TextInput } from '@root/components/ui'
import { downloadBlob, readJson, storageKey } from '@root/storage'
import { todayIso } from '@root/date'
import { parseContracts } from '../scadenze/store'
import { totalYearly } from '../scadenze/lib/deadlines'
import { chf, parseCents } from './lib/money'
import { monthOf, shiftMonth, swiss } from './lib/dates'
import { applyMapping, detectDelimiter, guessMapping, MAX_STATEMENT_BYTES, parseCamt, parseCsv, type CsvMapping, type RawEntry } from './lib/importers'
import { categorize, mergeImport, ruleWord } from './lib/categorize'
import { summarizeMonth, txCsv, yearRows } from './lib/summary'
import { newId, parseBackup, useSpeseStore } from './store'
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, SAVING_CATEGORY, kindOf, type Category, type Tx } from './types'
import { UI_TEXT } from './uiText'

type T = (typeof UI_TEXT)['it']

const monthLabel = (ym: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-15T00:00:00Z`))
const shortMonth = (ym: string, locale: string) => new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(`${ym}-15T00:00:00Z`))

/** Monthly fixed costs entered in root / scadenze (same browser), if any. */
function fixedCostsCents(today: string): number {
  const list = parseContracts(readJson(storageKey('scadenze', 'contracts')))
  return list.length ? Math.round((totalYearly(list, today) * 100) / 12) : 0
}

function sample(t: T, today: string): Tx[] {
  const s = t.sample
  const out: Tx[] = []
  const ym0 = monthOf(today)
  for (let k = 2; k >= 0; k--) {
    const ym = shiftMonth(ym0, -k)
    const d = (day: number) => `${ym}-${String(day).padStart(2, '0')}`
    const add = (day: number, cents: number, text: string) => out.push({ id: newId(), date: d(day), cents, text, category: categorize(text, cents, []), note: '', hash: '' })
    add(1, -165000, s.rent)
    add(2, -41260, s.lamal)
    add(4, -8735 - k * 410, s.migros)
    add(9, -5320 + k * 230, s.coop)
    add(12, -5900, s.swisscom)
    add(15, -9000, s.sbb)
    add(18, -6400 - k * 900, s.pizzeria)
    add(21, -11290 + k * 500, s.migros)
    add(25, 520000, s.salary)
    add(26, -50000, s.saving)
    if (k === 1) add(14, -34900, s.ikea)
  }
  // Only what has already happened.
  return out.filter((x) => x.date <= today)
}

function CategorySelect({ t, value, onChange, full = false }: { t: T; value: Category; onChange: (c: Category) => void; full?: boolean }) {
  return (
    <select aria-label={t.category} className={full ? 'root-input' : 'root-input !w-auto max-w-36 !py-1 text-xs'} value={value} onChange={(e) => onChange(e.target.value as Category)}>
      <optgroup label={t.expenses}>
        {EXPENSE_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {t.categories[c]}
          </option>
        ))}
      </optgroup>
      <optgroup label={t.income}>
        {INCOME_CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {t.categories[c]}
          </option>
        ))}
      </optgroup>
      <optgroup label={t.saved}>
        <option value={SAVING_CATEGORY}>{t.categories[SAVING_CATEGORY]}</option>
      </optgroup>
    </select>
  )
}

interface PendingCsv {
  rows: string[][]
  map: CsvMapping
}

export function SpeseApp() {
  const store = useSpeseStore()
  const { lang, txs, setTxs, rules, setRules, budgets, setBudgets } = store
  const t = UI_TEXT[lang]
  const today = todayIso()
  const [ym, setYm] = useState(monthOf(today))
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, setPending] = useState<PendingCsv | null>(null)
  const [suggest, setSuggest] = useState<{ word: string; category: Category } | null>(null)
  const statementRef = useRef<HTMLInputElement>(null)
  const backupRef = useRef<HTMLInputElement>(null)

  // New transaction form
  const [date, setDate] = useState(today)
  const [amount, setAmount] = useState('')
  const [sign, setSign] = useState<'out' | 'in'>('out')
  const [text, setText] = useState('')
  const [category, setCategory] = useState<Category>('spesa')
  const [budgetText, setBudgetText] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(budgets).map(([k, v]) => [k, String((v ?? 0) / 100)])),
  )

  const flash = (ok: boolean, msg: string) => {
    setMessage({ ok, text: msg })
    setTimeout(() => setMessage(null), 6000)
  }

  const summary = useMemo(() => summarizeMonth(txs, ym, budgets), [txs, ym, budgets])
  const monthTxs = useMemo(() => txs.filter((x) => monthOf(x.date) === ym).sort((a, b) => b.date.localeCompare(a.date) || a.text.localeCompare(b.text)), [txs, ym])
  const year = ym.slice(0, 4)
  const yRows = useMemo(() => yearRows(txs, year), [txs, year])
  const yMax = Math.max(1, ...yRows.map((r) => Math.max(r.income, r.expenses)))
  const fixed = useMemo(() => fixedCostsCents(today), [today])
  const barMax = Math.max(1, ...summary.byCategory.map((c) => Math.max(c.spent, c.budget ?? 0)))

  function addTx() {
    const c = parseCents(amount)
    if (c === null || c === 0) return flash(false, t.invalidAmount)
    const cents = sign === 'out' ? -Math.abs(c) : Math.abs(c)
    setTxs((xs) => [...xs, { id: newId(), date, cents, text: text.trim().slice(0, 200), category, note: '', hash: '' }])
    setYm(monthOf(date))
    setAmount('')
    setText('')
  }

  function finishImport(entries: RawEntry[], skipped: number) {
    const { added, duplicates } = mergeImport(txs, entries, rules, newId)
    setTxs((xs) => [...xs, ...added])
    const last = [...added].sort((a, b) => b.date.localeCompare(a.date))[0]
    if (last) setYm(monthOf(last.date))
    flash(true, t.importDone(added.length, duplicates, skipped))
  }

  async function readStatement(file: File) {
    if (file.size > MAX_STATEMENT_BYTES) return flash(false, t.tooBig)
    const buf = new Uint8Array(await file.arrayBuffer())
    // Most banks export UTF-8; some older CSV files are Windows-1252.
    let src = new TextDecoder('utf-8').decode(buf)
    if (src.includes('�')) src = new TextDecoder('windows-1252').decode(buf)
    src = src.replace(/^﻿/, '')
    if (/^\s*</.test(src)) {
      try {
        const r = parseCamt(src)
        finishImport(r.entries, r.skipped)
      } catch {
        flash(false, t.importBad)
      }
      return
    }
    const rows = parseCsv(src, detectDelimiter(src))
    const map = guessMapping(rows) ?? { header: 0, date: 0, text: 1, amount: 2, debit: -1, credit: -1 }
    if (!rows.length) return flash(false, t.importBad)
    setPending({ rows, map })
  }

  function changeCategory(x: Tx, c: Category) {
    setTxs((xs) => xs.map((y) => (y.id === x.id ? { ...y, category: c } : y)))
    const word = x.hash ? ruleWord(x.text) : ''
    setSuggest(word.length >= 3 ? { word, category: c } : null)
  }

  function addRule(word: string, c: Category) {
    const lower = word.toLowerCase()
    setRules((rs) => [...rs.filter((r) => r.match.toLowerCase() !== lower), { id: newId(), match: word, category: c }])
    // Apply it to the other imported transactions with the same words.
    setTxs((xs) => xs.map((x) => (x.hash && x.text.toLowerCase().includes(lower) ? { ...x, category: c } : x)))
    setSuggest(null)
    flash(true, t.ruleAdded)
  }

  const csvPreview = pending ? applyMapping(pending.rows, pending.map) : null
  const header = pending ? (pending.rows[pending.map.header] ?? []) : []
  const colOptions = [{ value: -1, label: t.notUsed }, ...header.map((h, i) => ({ value: i, label: `${i + 1}. ${h.slice(0, 30) || '…'}` }))]
  const setMap = (p: Partial<CsvMapping>) => setPending((cur) => (cur ? { ...cur, map: { ...cur.map, ...p } } : cur))

  const actions = (
    <Button
      onClick={() => {
        if (txs.length > 0 && !window.confirm(t.sampleConfirm)) return
        setTxs(sample(t, today))
        setYm(monthOf(today))
      }}
    >
      {t.loadSample}
    </Button>
  )

  return (
    <RootShell app="spese" lang={lang} onLangChange={store.setLang} actions={actions}>
      <div className="border-b border-grid bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
          <p className={`text-xs ${store.saveFailed ? 'font-bold text-accent' : 'text-muted'}`}>{store.saveFailed ? t.saveFailed : t.autosave}</p>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" aria-label={t.prevMonth} onClick={() => setYm((m) => shiftMonth(m, -1))}>
              ←
            </Button>
            <span className="min-w-36 text-center text-sm font-bold capitalize">{monthLabel(ym, t.locale)}</span>
            <Button variant="ghost" aria-label={t.nextMonth} onClick={() => setYm((m) => shiftMonth(m, 1))}>
              →
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1600px] gap-x-8 px-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-6">
        <div className="py-5">
          <Section index="01" title={t.importTitle}>
            <p className="mb-3 text-xs text-muted">{t.importHint}</p>
            <Button variant="primary" onClick={() => statementRef.current?.click()}>
              {t.chooseFile}
            </Button>
            <input
              ref={statementRef}
              type="file"
              accept=".xml,.csv,.txt,text/xml,application/xml,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void readStatement(f)
              }}
            />
            {pending && csvPreview && (
              <div className="mt-4 border border-ink p-3">
                <h3 className="root-label">{t.csvTitle}</h3>
                <p className="mb-3 text-xs text-muted">{t.csvHint}</p>
                <div className="grid grid-cols-2 gap-3">
                  <Select label={t.colDate} value={pending.map.date} options={colOptions} onChange={(date) => setMap({ date })} />
                  <Select label={t.colText} value={pending.map.text} options={colOptions} onChange={(text) => setMap({ text })} />
                  <Select label={t.colAmount} value={pending.map.amount} options={colOptions} onChange={(amount) => setMap({ amount })} />
                  <div />
                  <Select label={t.colDebit} value={pending.map.debit} options={colOptions} onChange={(debit) => setMap({ debit, amount: -1 })} />
                  <Select label={t.colCredit} value={pending.map.credit} options={colOptions} onChange={(credit) => setMap({ credit, amount: -1 })} />
                </div>
                <ul className="mt-3 text-xs">
                  {csvPreview.entries.slice(0, 3).map((e, i) => (
                    <li key={i} className="flex gap-2 border-b border-grid py-1">
                      <span className="root-mono">{swiss(e.date)}</span>
                      <span className="min-w-0 flex-1 truncate">{e.text}</span>
                      <span className="root-mono">{chf(e.cents)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">{t.preview(csvPreview.entries.length)}</span>
                  <Button variant="ghost" className="ml-auto" onClick={() => setPending(null)}>
                    {t.cancel}
                  </Button>
                  <Button
                    variant="primary"
                    disabled={csvPreview.entries.length === 0}
                    onClick={() => {
                      finishImport(csvPreview.entries, csvPreview.skipped)
                      setPending(null)
                    }}
                  >
                    {t.importCsv}
                  </Button>
                </div>
              </div>
            )}
            {message && (
              <p role="status" className={`mt-3 text-xs ${message.ok ? 'text-ink' : 'text-accent'}`}>
                {message.text}
              </p>
            )}
          </Section>

          <Section index="02" title={t.newTx}>
            <form
              className="grid grid-cols-6 gap-3"
              autoComplete="off"
              onSubmit={(e) => {
                e.preventDefault()
                addTx()
              }}
            >
              <div className="col-span-6">
                <Segmented
                  label={t.amount}
                  value={sign}
                  onChange={(v) => {
                    setSign(v)
                    setCategory(v === 'in' ? 'stipendio' : 'spesa')
                  }}
                  options={[
                    { value: 'out', label: t.out },
                    { value: 'in', label: t.in },
                  ]}
                />
              </div>
              <div className="col-span-3">
                <label className="root-label mb-1" htmlFor="tx-date">
                  {t.date}
                </label>
                <input id="tx-date" type="date" className="root-input root-mono" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
              </div>
              <TextInput className="col-span-3" label={t.amount} value={amount} maxLength={14} mono placeholder="0.00" inputMode="text" onChange={setAmount} />
              <TextInput className="col-span-6 sm:col-span-4" label={t.text} value={text} maxLength={200} placeholder={t.textPh} onChange={setText} />
              <div className="col-span-6 sm:col-span-2">
                <span className="root-label mb-1 block">{t.category}</span>
                <CategorySelect t={t} value={category} onChange={setCategory} full />
              </div>
              <div className="col-span-6 flex">
                <Button type="submit" variant="primary" className="ml-auto">
                  {t.add}
                </Button>
              </div>
            </form>
          </Section>

          <Section index="03" title={t.budgetsTitle}>
            <p className="mb-3 text-xs text-muted">{t.budgetsHint}</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {EXPENSE_CATEGORIES.map((c) => (
                <label key={c} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate">{t.categories[c]}</span>
                  <input
                    className="root-input root-mono !w-24 !py-1 text-right"
                    inputMode="decimal"
                    placeholder="—"
                    value={budgetText[c] ?? ''}
                    onChange={(e) => {
                      const v = e.target.value
                      setBudgetText((b) => ({ ...b, [c]: v }))
                      const n = parseCents(v)
                      setBudgets((b) => {
                        const next = { ...b }
                        if (n !== null && n > 0) next[c] = n
                        else delete next[c]
                        return next
                      })
                    }}
                  />
                </label>
              ))}
            </div>
          </Section>

          <Section index="04" title={t.rulesTitle}>
            <p className="mb-2 text-xs text-muted">{t.rulesHint}</p>
            {rules.length === 0 ? (
              <p className="text-sm text-muted">{t.noRules}</p>
            ) : (
              <ul className="text-sm">
                {rules.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 border-b border-grid py-1.5">
                    <span className="root-mono min-w-0 flex-1 truncate">{r.match}</span>
                    <span className="text-xs text-muted">{t.categories[r.category]}</span>
                    <button type="button" className="cursor-pointer text-xs text-accent" onClick={() => setRules((rs) => rs.filter((x) => x.id !== r.id))}>
                      {t.removeRule}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <details className="border-t border-grid py-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">{t.moveDevice}</summary>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  downloadBlob(
                    txCsv(txs.filter((x) => x.date.startsWith(year)), t.csv, (c) => t.categories[c]),
                    `spese-${year}.csv`,
                    'text/csv;charset=utf-8',
                  )
                }
              >
                {t.exportCsv} {year}
              </Button>
              <Button onClick={() => downloadBlob(JSON.stringify(store.exportBackup()), `root-spese-backup-${today}.json`, 'application/json')}>{t.exportJson}</Button>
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
                    if (file.size > MAX_STATEMENT_BYTES) throw new Error('too-large')
                    const raw = JSON.parse(await file.text()) as unknown
                    const ok = store.importBackup(raw)
                    if (ok) {
                      const b = parseBackup(raw)
                      setBudgetText(Object.fromEntries(Object.entries(b?.budgets ?? {}).map(([k, v]) => [k, String((v ?? 0) / 100)])))
                    }
                    flash(ok, ok ? t.importOk : t.importError)
                  } catch {
                    flash(false, t.importError)
                  }
                }}
              />
              <Button
                variant="danger"
                onClick={() => {
                  if (!window.confirm(t.clearConfirm)) return
                  store.clearAll()
                  setBudgetText({})
                }}
              >
                {t.clearAll}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">{t.backupNote}</p>
          </details>
        </div>

        <div className="py-5">
          <section className="border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              {t.summary} · <span className="capitalize">{monthLabel(ym, t.locale)}</span>
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-px border border-ink bg-ink sm:grid-cols-4">
              {(
                [
                  [t.income, summary.income, ''],
                  [t.expenses, summary.expenses, ''],
                  [t.saved, summary.saved, ''],
                  [t.left, summary.left, summary.left < 0 ? 'text-accent' : ''],
                ] as const
              ).map(([label, v, cls]) => (
                <div key={label} className="bg-surface p-3">
                  <div className="text-xs text-muted">{label}</div>
                  <div className={`root-mono text-lg font-bold ${cls}`}>{chf(v)}</div>
                </div>
              ))}
            </div>
            {fixed > 0 && <p className="mt-2 text-xs text-muted">{t.fixedCosts(chf(fixed))}</p>}
          </section>

          {summary.byCategory.length > 0 && (
            <section className="mt-6 border-t border-ink pt-3">
              <h2 className="text-sm font-bold tracking-wide uppercase">{t.byCategory}</h2>
              <ul className="mt-2 flex flex-col gap-2">
                {summary.byCategory.map((c) => {
                  const over = c.budget !== null && c.spent > c.budget
                  return (
                    <li key={c.category} className="text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <span>{t.categories[c.category]}</span>
                        <span className={`root-mono text-xs ${over ? 'font-bold text-accent' : ''}`}>
                          {chf(c.spent)}
                          {c.budget !== null && <span className="text-muted"> {t.ofBudget(chf(c.budget))}</span>}
                          {over && ` · ${t.over}`}
                        </span>
                      </div>
                      <div className="relative mt-1 h-2 bg-grid" aria-hidden="true">
                        <div className={`absolute inset-y-0 left-0 ${over ? 'bg-accent' : 'bg-ink'}`} style={{ width: `${(Math.max(0, c.spent) / barMax) * 100}%` }} />
                        {c.budget !== null && <div className="absolute inset-y-[-3px] w-px bg-accent" style={{ left: `${(c.budget / barMax) * 100}%` }} />}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          <section className="mt-6 border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              {t.txs} · {monthTxs.length}
            </h2>
            {suggest && (
              <div className="mt-2 flex flex-wrap items-center gap-2 border border-ink px-3 py-2 text-xs">
                <span>{t.ruleMake(suggest.word, t.categories[suggest.category])}</span>
                <Button className="ml-auto" onClick={() => addRule(suggest.word, suggest.category)}>
                  OK
                </Button>
                <Button variant="ghost" onClick={() => setSuggest(null)}>
                  {t.cancel}
                </Button>
              </div>
            )}
            {monthTxs.length === 0 ? (
              <p className="py-6 text-sm text-muted">{t.noTxs}</p>
            ) : (
              <ul className="mt-2">
                {monthTxs.map((x) => (
                  <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-grid py-2 text-sm">
                    <span className="root-mono w-12 text-xs text-muted">{swiss(x.date).slice(0, 5)}</span>
                    <span className="min-w-0 flex-1 basis-[calc(100%-4rem)] truncate sm:basis-0" title={x.text}>
                      {x.text || '—'}
                    </span>
                    <span className="ml-[3.75rem] sm:ml-0">
                      <CategorySelect t={t} value={x.category} onChange={(c) => changeCategory(x, c)} />
                    </span>
                    <span className="ml-auto flex items-center gap-3 sm:ml-0">
                      <span className={`root-mono w-20 text-right sm:w-24 ${kindOf(x.category) === 'in' ? 'font-bold' : ''}`}>{chf(x.cents)}</span>
                      <button
                        type="button"
                        aria-label={t.delete}
                        className="cursor-pointer text-xs text-accent"
                        onClick={() => window.confirm(t.deleteConfirm) && setTxs((xs) => xs.filter((y) => y.id !== x.id))}
                      >
                        ×
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-6 border-t border-ink pt-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">
              {t.year} {year}
            </h2>
            <table className="mt-2 w-full text-xs">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 font-normal">{t.colMonth}</th>
                  <th className="py-1 text-right font-normal">{t.income}</th>
                  <th className="py-1 text-right font-normal">{t.expenses}</th>
                  <th className="py-1 text-right font-normal">{t.left}</th>
                  <th className="w-1/3 py-1" />
                </tr>
              </thead>
              <tbody>
                {yRows.map((r) => (
                  <tr key={r.ym} className={`cursor-pointer border-t border-grid hover:bg-grid ${r.ym === ym ? 'font-bold' : ''}`} onClick={() => setYm(r.ym)}>
                    <td className="py-1 capitalize">{shortMonth(r.ym, t.locale)}</td>
                    <td className="root-mono py-1 text-right">{r.income ? chf(r.income) : '—'}</td>
                    <td className="root-mono py-1 text-right">{r.expenses ? chf(r.expenses) : '—'}</td>
                    <td className={`root-mono py-1 text-right ${r.left < 0 ? 'text-accent' : ''}`}>{r.income || r.expenses ? chf(r.left) : '—'}</td>
                    <td className="py-1 pl-3">
                      <div className="h-1.5 bg-ink" style={{ width: `${(r.income / yMax) * 100}%` }} />
                      <div className="mt-0.5 h-1.5 bg-accent" style={{ width: `${(r.expenses / yMax) * 100}%` }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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

