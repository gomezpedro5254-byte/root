import { useState } from 'react'
import { addDays, addMonths, daysBetween, daysInMonth, monthOf, weekday, weekStart } from './lib/dates'
import {
  byName,
  closedWeekdays,
  cost,
  dayTotal,
  firstDay,
  foodPct,
  isEmpty,
  monthCheck,
  monthStats,
  rating,
  toBuy,
  todos,
  unpaid,
  values,
  weekStats,
  type Todo,
} from './lib/calc'
import { chf, dayLong, dayShort, monthLabel, pct, signedPct, weekdayName, weekRange } from './lib/format'
import { del, newId, put } from './store'
import { withDemo } from './lib/sample'
import { SUPER, type Data, type Spesa } from './types'
import type { Strings } from './uiText'
import { Big, BigNum, Card, Chip, copyText, H1, H2, Hint, Kv, Lbl, Nav, Seg, useApp, type CashSeg, type ReportSeg, type ShopSeg, type Tone } from './parts'

/* ---- helpers shared with the sheets ---- */

export function supplierName(d: Data, id: string, t: Strings): string {
  if (id === SUPER) return t.supermarket
  return d.fornitori[id]?.nome ?? t.noSupplier
}

export const expenseWho = (d: Data, s: Spesa, t: Strings) => (s.fornitoreId ? supplierName(d, s.fornitoreId, t) : s.fornitoreNome || t.expense)

/* ---- Today ---- */

export function Today() {
  const { d, update, t, lang, today, open, go, toast } = useApp()
  const g = d.giorni[today]
  const [item, setItem] = useState('')
  const list = todos(d, today).slice(0, 3)

  return (
    <>
      <H1>{t.hello(new Date().getHours())}</H1>
      <p className="-mt-3 mb-4 text-muted">{dayLong(today, lang)}</p>

      {isEmpty(d) && (
        <Card tone="info">
          <h3 className="mb-1 text-lg font-bold">{t.welcomeTitle}</h3>
          <p className="mb-3 text-sm">{t.welcomeText}</p>
          <Big variant="primary" onClick={() => open({ k: 'start' })}>
            {t.startBase}
          </Big>
          <Big
            variant="ghost"
            onClick={() => {
              update((x) => withDemo(x, t, today))
              toast(t.demoLoaded)
            }}
          >
            {t.demoLook}
          </Big>
          <Hint>{t.why}</Hint>
        </Card>
      )}

      {g && !g.chiuso ? (
        <Card>
          <Lbl>{t.todayTakings}</Lbl>
          <BigNum>{chf(dayTotal(g))}</BigNum>
          <Big variant="ghost" className="mt-3 !mb-0" onClick={() => open({ k: 'cash', date: today })}>
            {t.editToday}
          </Big>
        </Card>
      ) : g?.chiuso ? (
        <Card>
          <b>{t.todayClosed}</b>
          <Big variant="ghost" className="mt-3 !mb-0" onClick={() => open({ k: 'cash', date: today })}>
            {t.change}
          </Big>
        </Card>
      ) : (
        <Big variant="accent" onClick={() => open({ k: 'cash', date: today })}>
          {t.closeToday}
        </Big>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Big onClick={() => open({ k: 'expenseStart' })}>{t.invoiceOrReceipt}</Big>
        <Big onClick={() => go('spesa', { shop: 'scorte' })}>{t.whatsMissing}</Big>
      </div>
      <Big onClick={() => open({ k: 'quick' })}>{t.quick}</Big>

      <Card className="mt-2">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const testo = item.trim()
            if (!testo) return toast(t.listAddEmpty)
            const id = newId()
            update((x) => put(x, 'lista', { id, testo: testo.slice(0, 200), fornitoreId: '' }))
            setItem('')
            toast(t.listAdded)
          }}
        >
          <label htmlFor="qa" className="root-label mb-1">
            {t.listAdd}
          </label>
          <div className="flex gap-2">
            <input id="qa" className="root-input !py-2.5 !text-base" value={item} maxLength={200} placeholder={t.listAddPh} autoComplete="off" onChange={(e) => setItem(e.target.value)} />
            <button type="submit" className="root-btn root-btn-primary shrink-0">
              + {t.add}
            </button>
          </div>
        </form>
      </Card>

      <H2>{t.todo}</H2>
      {list.length ? list.map((x, i) => <TodoCard key={i} todo={x} />) : (
        <Card tone="ok">
          <b>{t.allGood}</b>
        </Card>
      )}
    </>
  )
}

function TodoCard({ todo }: { todo: Todo }) {
  const { t, lang, open, go } = useApp()
  let text = ''
  let btn = ''
  let act = () => {}
  switch (todo.kind) {
    case 'missingDays':
      text = t.todoMissing(todo.days.length, todo.days.slice(0, 3).map((x) => dayShort(x, lang)).join(', ') + (todo.days.length > 3 ? '…' : ''))
      btn = t.todoMissingBtn
      act = () => open({ k: 'cash', date: todo.days[0]! })
      break
    case 'invoices':
      text = t.todoInvoices(todo.count, todo.overdue, chf(todo.total))
      btn = t.todoInvoicesBtn
      act = () => go('cassa', { cash: 'pagare' })
      break
    case 'lastWeek':
      text = t.todoLastWeek(
        chf(todo.total),
        todo.change === null ? null : signedPct(todo.change),
        todo.missing,
        todo.visits.map((f) => `${f.nome} (${weekdayName(f.giorno as number, lang, true)})`).join(', '),
      )
      btn = t.todoLastWeekBtn
      act = () => go('rapporto', { report: 'settimana', week: todo.start })
      break
    case 'monthReport':
      text = t.todoMonth(monthLabel(todo.month, lang))
      btn = t.todoMonthBtn
      act = () => go('rapporto', { report: 'mese', month: todo.month })
      break
    case 'delivery':
      text = t.todoDelivery(todo.supplier.nome)
      btn = t.todoDeliveryBtn
      act = () => go('spesa', { shop: 'scorte' })
      break
    case 'shopping':
      text = t.todoShopping(todo.count)
      btn = t.todoShoppingBtn
      act = () => go('spesa', { shop: 'comprare' })
      break
  }
  return (
    <Card tone={todo.tone as Tone}>
      <p className="mb-3 font-bold">{text}</p>
      <Big className="!mb-0" onClick={act}>
        {btn}
      </Big>
    </Card>
  )
}

/* ---- Cash ---- */

export function Cash({ seg, setSeg, month, setMonth }: { seg: CashSeg; setSeg: (s: CashSeg) => void; month: string; setMonth: (m: string) => void }) {
  const { d, t, lang, today, open } = useApp()
  const toPay = unpaid(d).length
  const nav = (
    <Nav
      label={monthLabel(month, lang)}
      prevLabel={t.prev}
      nextLabel={t.next}
      onPrev={() => setMonth(addMonths(month, -1))}
      onNext={() => setMonth(addMonths(month, 1))}
      nextDisabled={month >= monthOf(today)}
    />
  )
  return (
    <>
      <H1>{t.cashTitle}</H1>
      <Seg
        label={t.cashTitle}
        value={seg}
        onChange={setSeg}
        options={[
          ['incassi', t.cashSeg.incassi],
          ['spese', t.cashSeg.spese],
          ['pagare', t.cashSeg.pagare + (toPay ? ` (${toPay})` : '')],
        ]}
      />
      {seg === 'incassi' && (
        <>
          <Big variant="accent" onClick={() => open({ k: 'cash', date: today })}>
            {t.closeToday}
          </Big>
          {nav}
          <DayList month={month} />
        </>
      )}
      {seg === 'spese' && (
        <>
          <Big variant="primary" onClick={() => open({ k: 'expenseStart' })}>
            {t.newExpense}
          </Big>
          {nav}
          <ExpenseList month={month} />
        </>
      )}
      {seg === 'pagare' && <ToPay />}
    </>
  )
}

function DayList({ month }: { month: string }) {
  const { d, t, lang, today, open } = useApp()
  const first = firstDay(d, today)
  const rows = []
  for (let i = daysInMonth(month); i >= 1; i--) {
    const date = `${month}-${String(i).padStart(2, '0')}`
    if (date > today) continue
    const g = d.giorni[date]
    const status = g?.chiuso ? (
      <Chip>{t.dayClosed}</Chip>
    ) : g ? (
      <b className="root-mono">{chf(dayTotal(g))}</b>
    ) : closedWeekdays(d).includes(weekday(date)) ? (
      <Chip>{t.dayOff}</Chip>
    ) : date === today ? (
      <Chip tone="warn">{t.dayTodo}</Chip>
    ) : date >= first ? (
      <Chip tone="bad">{t.dayMissing}</Chip>
    ) : (
      <span className="text-muted">—</span>
    )
    rows.push(
      <li key={date}>
        <button type="button" className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 border-b border-grid px-1 text-left hover:bg-paper" onClick={() => open({ k: 'cash', date })}>
          <b>{dayShort(date, lang)}</b>
          {status}
        </button>
      </li>,
    )
  }
  return <ul className="border border-ink bg-surface px-3">{rows.length ? rows : <li className="py-3">{t.noDays}</li>}</ul>
}

function ExpenseList({ month }: { month: string }) {
  const { d, t, lang, open } = useApp()
  const list = values(d.spese)
    .filter((s) => s.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.ts - a.ts)
  return (
    <>
      <Card>
        <Lbl>{t.monthExpenses}</Lbl>
        <BigNum>{chf(list.reduce((a, s) => a + s.importo, 0))}</BigNum>
      </Card>
      <ul className="border border-ink bg-surface px-3">
        {list.length ? (
          list.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 border-b border-grid px-1 py-2 text-left hover:bg-paper"
                onClick={() => open({ k: 'expense', draft: draftOf(s) })}
              >
                <span>
                  <b>{expenseWho(d, s, t)}</b>
                  <span className="block text-xs text-muted">
                    {dayShort(s.date, lang)} · {t.payments[s.pagamento]}
                  </span>
                </span>
                <b className="root-mono">{chf(s.importo)}</b>
              </button>
            </li>
          ))
        ) : (
          <li className="py-3">{t.noExpenses}</li>
        )}
      </ul>
    </>
  )
}

export const draftOf = (s: Spesa) => ({
  id: s.id,
  date: s.date,
  fornitoreId: s.fornitoreId,
  fornitoreNuovo: s.fornitoreId ? '' : (s.fornitoreNome ?? ''),
  importo: String(s.importo),
  pagamento: s.pagamento,
  scadenza: s.scadenza,
  pagata: s.pagata,
  nota: s.nota,
  ocr: s.ocr,
  demo: s.demo,
  righe: [],
})

function ToPay() {
  const { d, update, t, lang, today, open, toast } = useApp()
  const list = unpaid(d)
  if (!list.length)
    return (
      <>
        <Card tone="ok">
          <b>{t.noInvoices}</b>
          <Hint>{t.noInvoicesHint}</Hint>
        </Card>
        <Big onClick={() => open({ k: 'expenseStart' })}>{t.newExpense}</Big>
      </>
    )
  return (
    <>
      <Card>
        <Lbl>{t.toPayTotal}</Lbl>
        <BigNum>{chf(list.reduce((a, s) => a + s.importo, 0))}</BigNum>
      </Card>
      {list.map((s) => {
        const days = daysBetween(today, s.due)
        const tone: Tone = days < 0 ? 'bad' : days <= 7 ? 'warn' : ''
        return (
          <Card key={s.id} tone={tone}>
            <div className="flex items-baseline justify-between gap-3">
              <b className="text-lg">{expenseWho(d, s, t)}</b>
              <b className="root-mono text-lg">{chf(s.importo)}</b>
            </div>
            <p className="my-2">
              <Chip tone={tone}>{days < 0 ? t.overdueOn(dayShort(s.due, lang)) : days === 0 ? t.dueToday : t.dueOn(dayShort(s.due, lang))}</Chip>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Big
                variant="primary"
                className="!mb-0"
                onClick={() => {
                  update((x) => put(x, 'spese', { ...x.spese[s.id]!, pagata: true, pagataIl: today }))
                  toast(t.markedPaid)
                }}
              >
                ✓ {t.markPaid}
              </Big>
              <Big className="!mb-0" onClick={() => open({ k: 'expense', draft: draftOf(d.spese[s.id]!) })}>
                {t.edit}
              </Big>
            </div>
          </Card>
        )
      })}
      <Big onClick={() => open({ k: 'expenseStart' })}>{t.newExpense}</Big>
    </>
  )
}

/* ---- Shopping ---- */

export function Shopping({ seg, setSeg }: { seg: ShopSeg; setSeg: (s: ShopSeg) => void }) {
  const { t } = useApp()
  return (
    <>
      <H1>{t.shopTitle}</H1>
      <Seg
        label={t.shopTitle}
        value={seg}
        onChange={setSeg}
        options={[
          ['comprare', t.shopSeg.comprare],
          ['scorte', t.shopSeg.scorte],
          ['fornitori', t.shopSeg.fornitori],
        ]}
      />
      {seg === 'comprare' && <ToBuyList setSeg={setSeg} />}
      {seg === 'scorte' && <StockList />}
      {seg === 'fornitori' && <SupplierList />}
    </>
  )
}

function ToBuyList({ setSeg }: { setSeg: (s: ShopSeg) => void }) {
  const { d, update, t, open } = useApp()
  const items = toBuy(d)
  if (!items.length)
    return (
      <>
        <Card tone="ok">
          <b>{t.nothingMissing}</b>
          <Hint>{t.nothingMissingHint}</Hint>
        </Card>
        <Big onClick={() => setSeg('scorte')}>{t.goStock}</Big>
      </>
    )
  const groups = new Map<string, typeof items>()
  for (const x of items) groups.set(x.f, [...(groups.get(x.f) ?? []), x])
  const keys = [...groups.keys()].sort(
    (a, b) => Number(a === 'altro') - Number(b === 'altro') || supplierName(d, a, t).localeCompare(supplierName(d, b, t), 'it'),
  )
  return (
    <>
      {keys.map((k) => {
        const f = k === 'altro' || k === SUPER ? null : d.fornitori[k]
        return (
          <Card key={k}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold">{k === 'altro' ? t.other : supplierName(d, k, t)}</h3>
              {f && <Chip>{t.channels[f.canale]}</Chip>}
            </div>
            <ul>
              {groups.get(k)!.map((x) => (
                <li key={x.kind + x.id} className="flex items-center justify-between gap-3 border-b border-grid py-2 last:border-b-0">
                  <span>
                    <b>{x.nome}</b>
                    {x.stato && <span className="block text-xs text-muted">{x.stato === 'finito' ? t.finished : t.running}</span>}
                  </span>
                  <button
                    type="button"
                    className="root-btn root-btn-secondary min-h-11 shrink-0"
                    onClick={() =>
                      update((dd) => (x.kind === 'stock' ? put(dd, 'prodotti', { ...dd.prodotti[x.id]!, stato: 'ok' }) : del(dd, 'lista', x.id)))
                    }
                  >
                    ✓ {t.bought}
                  </button>
                </li>
              ))}
            </ul>
            {f && f.canale !== 'passa' && (
              <Big variant="primary" className="mt-3 !mb-0" onClick={() => open({ k: 'order', supplierId: k })}>
                {t.writeOrder}
              </Big>
            )}
          </Card>
        )
      })}
    </>
  )
}

function StockList() {
  const { d, update, t, open } = useApp()
  const list = values(d.prodotti).sort(byName)
  return (
    <>
      <Big variant="primary" onClick={() => open({ k: 'supply' })}>
        + {t.newSupply}
      </Big>
      {!list.length ? (
        <Card>{t.noSupplies}</Card>
      ) : (
        <ul className="border border-ink bg-surface px-3">
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-grid py-2 last:border-b-0">
              <button type="button" className="min-w-0 flex-1 cursor-pointer text-left hover:text-accent" onClick={() => open({ k: 'supply', id: p.id })}>
                <b>{p.nome}</b>
                <span className="block text-xs text-muted">
                  {supplierName(d, p.fornitoreId, t)} · {p.prezzo ? t.perUnit(chf(p.prezzo), t.unitShort[p.unita]) : t.noPrice}
                </span>
              </button>
              <div role="radiogroup" aria-label={t.stockOf(p.nome)} className="flex border border-ink">
                {(['ok', 'poco', 'finito'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={p.stato === s}
                    onClick={() => update((x) => put(x, 'prodotti', { ...x.prodotti[p.id]!, stato: s }))}
                    className={`min-h-11 cursor-pointer border-r border-ink px-2.5 text-xs font-bold last:border-r-0 ${
                      p.stato === s ? (s === 'finito' ? 'bg-accent text-accent-ink' : 'bg-ink text-paper') : 'bg-surface hover:bg-paper'
                    }`}
                  >
                    {t.stock[s]}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function SupplierList() {
  const { d, t, lang, open } = useApp()
  const list = values(d.fornitori).sort(byName)
  return (
    <>
      <Big variant="primary" onClick={() => open({ k: 'supplier' })}>
        + {t.newSupplier}
      </Big>
      {!list.length && <Card>{t.noSuppliers}</Card>}
      {list.map((f) => (
        <button key={f.id} type="button" className="mb-2 block w-full cursor-pointer border border-ink bg-surface p-4 text-left hover:bg-paper" onClick={() => open({ k: 'supplier', id: f.id })}>
          <b>{f.nome}</b>
          <span className="block text-xs text-muted">
            {t.channelsLong[f.canale]}
            {f.giorno !== '' ? ` · ${t.comesOn(weekdayName(f.giorno, lang))}` : ''} · {f.pagamento === 'fattura' ? t.payInvoice : t.payCash}
          </span>
        </button>
      ))}
    </>
  )
}

/* ---- Costs ---- */

export function Costs() {
  const { d, t, open, go } = useApp()
  const list = values(d.pizze).sort(byName)
  const noPrice = values(d.prodotti).filter((p) => !p.prezzo).length
  return (
    <>
      <H1>{t.costsTitle}</H1>
      <p className="-mt-3 mb-4 text-sm text-muted">{t.costsHint}</p>
      <Big variant="primary" onClick={() => open({ k: 'product' })}>
        + {t.newProduct}
      </Big>
      {noPrice > 0 && (
        <Card tone="warn">
          <b>{t.suppliesNoPrice(noPrice)}</b>
          <Hint className="mb-3">{t.noPriceHint}</Hint>
          <Big className="!mb-0" onClick={() => go('spesa', { shop: 'scorte' })}>
            {t.enterPrices}
          </Big>
        </Card>
      )}
      {!list.length ? (
        <Card>{t.noProducts}</Card>
      ) : (
        <>
          {list.map((p) => {
            const c = cost(p, d)
            const r = rating(p, d)
            return (
              <button key={p.id} type="button" className="mb-2 block w-full cursor-pointer border border-ink bg-surface p-4 text-left hover:bg-paper" onClick={() => open({ k: 'product', id: p.id })}>
                <div className="flex items-center justify-between gap-2">
                  <b className="text-lg">{p.nome}</b>
                  <Chip tone={r === 'missing' ? '' : r}>{t.ratings[r]}</Chip>
                </div>
                {c.empty ? (
                  <span className="text-xs text-muted">{t.addIngredients}</span>
                ) : (
                  <>
                    <div className="mt-1 flex justify-between text-sm">
                      <span>{t.priceIs(p.prezzo ? chf(p.prezzo) : '?')}</span>
                      <span>{t.ingredientsAre(c.miss ? t.incomplete : chf(c.tot))}</span>
                    </div>
                    {!c.miss && p.prezzo > 0 && <span className="text-xs text-muted">{t.weighs(pct(foodPct(p, d)))}</span>}
                  </>
                )}
              </button>
            )
          })}
          <Hint>{t.costsFoot}</Hint>
        </>
      )}
    </>
  )
}

/* ---- Report ---- */

export function Report({
  seg,
  setSeg,
  month,
  setMonth,
  week,
  setWeek,
}: {
  seg: ReportSeg
  setSeg: (s: ReportSeg) => void
  month: string
  setMonth: (m: string) => void
  week: string
  setWeek: (w: string) => void
}) {
  const { t } = useApp()
  return (
    <>
      <H1>{t.reportTitle}</H1>
      <Seg
        label={t.reportTitle}
        value={seg}
        onChange={setSeg}
        options={[
          ['settimana', t.reportSeg.settimana],
          ['mese', t.reportSeg.mese],
        ]}
      />
      {seg === 'settimana' ? <WeekReport week={week} setWeek={setWeek} /> : <MonthReport month={month} setMonth={setMonth} />}
    </>
  )
}

function MissingDays({ days, tone }: { days: string[]; tone: Tone }) {
  const { t, lang, open } = useApp()
  return (
    <div className="flex flex-wrap gap-2">
      {days.slice(0, 7).map((x) => (
        <button key={x} type="button" className={`root-btn min-h-11 ${tone === 'bad' ? 'root-btn-danger' : 'root-btn-secondary'}`} onClick={() => open({ k: 'cash', date: x })}>
          {dayShort(x, lang)}
        </button>
      ))}
      <span className="sr-only">{t.todoMissingBtn}</span>
    </div>
  )
}

function Bestsellers({ sold, max }: { sold: Record<string, number>; max: number }) {
  const { d, t } = useApp()
  const top = Object.keys(sold)
    .filter((id) => d.pizze[id] && sold[id]! > 0)
    .sort((a, b) => sold[b]! - sold[a]!)
    .slice(0, max)
  if (!top.length) return null
  return (
    <>
      <H2>{t.topProducts}</H2>
      <Card>
        {top.map((id) => (
          <Kv key={id} k={d.pizze[id]!.nome} v={sold[id]} />
        ))}
      </Card>
      <Hint className="-mt-2 mb-3">{t.countedNote}</Hint>
    </>
  )
}

export function weekSummary(d: Data, start: string, t: Strings, lang: Parameters<typeof dayShort>[1], today: string, shop: string) {
  const w = weekStats(d, start, today)
  const prev = weekStats(d, addDays(start, -7), today)
  const out = [t.summaryWeek(shop, weekRange(start, addDays(start, 6), lang)), '', `${t.weekTakings}: ${chf(w.totale)} (${w.open})`]
  if (prev.totale > 0) out.push(t.summaryPrev(chf(prev.totale), signedPct(((w.totale - prev.totale) / prev.totale) * 100)))
  out.push(`  ${t.tableTakeaway}: ${chf(w.locale)} / ${chf(w.asporto)} · ${t.cashLabel}: ${chf(w.contanti)}`)
  if (w.best) out.push(`${t.bestDay}: ${dayShort(w.best.date, lang)} (${chf(w.best.tot!)})`)
  if (w.worst) out.push(`${t.worstDay}: ${dayShort(w.worst.date, lang)} (${chf(w.worst.tot!)})`)
  out.push(`${t.weekExpenses}: ${chf(w.spese)} · ${t.result}: ${chf(w.risultato)}`)
  if (w.miss.length) out.push(t.summaryMissing(w.miss.map((x) => dayShort(x, lang)).join(', ')))
  return out.join('\n')
}

function WeekReport({ week, setWeek }: { week: string; setWeek: (w: string) => void }) {
  const { d, t, lang, today, shop, toast } = useApp()
  const w = weekStats(d, week, today)
  const prev = weekStats(d, addDays(week, -7), today)
  const nav = (
    <Nav
      label={weekRange(week, addDays(week, 6), lang)}
      prevLabel={t.prev}
      nextLabel={t.next}
      onPrev={() => setWeek(addDays(week, -7))}
      onNext={() => setWeek(addDays(week, 7))}
      nextDisabled={addDays(week, 7) > today}
    />
  )
  const missing = w.miss.length > 0 && (
    <Card tone="bad">
      <p className="mb-2 font-bold">{t.missingCloses(w.miss.length)}</p>
      <MissingDays days={w.miss} tone="bad" />
    </Card>
  )
  if (!w.open)
    return (
      <>
        {nav}
        {missing}
        <Card>{t.noWeekData}</Card>
      </>
    )
  const change = prev.totale > 0 ? ((w.totale - prev.totale) / prev.totale) * 100 : null
  const top = Math.max(1, ...w.days.map((x) => x.tot ?? 0))
  return (
    <>
      {nav}
      {missing}
      <Card>
        <Lbl>{t.weekTakings}</Lbl>
        <BigNum>{chf(w.totale)}</BigNum>
        {change !== null ? (
          <p className="mt-2 text-sm">
            <Chip tone={change >= 0 ? 'ok' : change < -10 ? 'bad' : 'warn'}>{signedPct(change)}</Chip> {t.vsPrev(chf(prev.totale))}
          </p>
        ) : (
          <Hint>{t.noCompare}</Hint>
        )}
        {(w.miss.length > 0 || w.current) && <Hint>{t.weekIncomplete}</Hint>}
      </Card>
      <H2>{t.dayByDay}</H2>
      <Card>
        {w.days.map((x) => (
          <div key={x.date} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-3 border-b border-grid py-1.5 last:border-b-0">
            <span className="text-sm">{dayShort(x.date, lang)}</span>
            {x.tot !== null ? (
              <>
                <span className="h-3 bg-grid">
                  <span className="block h-full bg-ink" style={{ width: `${Math.round((x.tot / top) * 100)}%` }} />
                </span>
                <b className="root-mono text-sm">{chf(x.tot)}</b>
              </>
            ) : (
              <>
                <span className="text-xs text-muted">{x.chiuso ? t.dayClosed : x.missing ? t.dayMissing : x.date >= today ? '—' : t.dayOff}</span>
                <span />
              </>
            )}
          </div>
        ))}
      </Card>
      <Card>
        {w.best && <Kv k={t.bestDay} v={`${dayShort(w.best.date, lang)} · ${chf(w.best.tot!)}`} />}
        {w.worst && <Kv k={t.worstDay} v={`${dayShort(w.worst.date, lang)} · ${chf(w.worst.tot!)}`} />}
        <Kv k={t.avgDay} v={chf(w.totale / w.open)} />
        <Kv k={t.tableTakeaway} v={`${chf(w.locale)} / ${chf(w.asporto)}`} />
      </Card>
      <Card>
        <Kv k={t.weekExpenses} v={chf(w.spese)} />
        <Kv k={<b>{t.result}</b>} v={chf(w.risultato)} big />
      </Card>
      <Bestsellers sold={w.sold} max={3} />
      <Big variant="primary" onClick={() => void copyText(weekSummary(d, week, t, lang, today, shop), t, toast)}>
        {t.copySummary}
      </Big>
      <Hint>{t.weekFoot}</Hint>
    </>
  )
}

function monthSummary(d: Data, month: string, t: Strings, lang: Parameters<typeof dayShort>[1], today: string, shop: string) {
  const m = monthStats(d, month)
  const c = monthCheck(d, month, today)
  const out = [
    t.summaryMonth(shop, monthLabel(month, lang)),
    '',
    `${t.monthTakings}: ${chf(m.totale)} (${t.openDays(m.open, chf(m.media))})`,
    `  ${t.tableVat}: ${chf(m.locale)}`,
    `  ${t.takeawayVat}: ${chf(m.asporto)}`,
    `  ${t.cashLabel}: ${chf(m.contanti)} · ${t.cardTwint}: ${chf(m.cardTwint)}`,
    `${t.vat}: ${chf(m.iva)} · ${t.net}: ${chf(m.netto)}`,
    `${t.expensesRec}: ${chf(m.spese)}`,
    `${t.result}: ${chf(m.risultato)}`,
  ]
  const sup = Object.keys(m.perSupplier).sort((a, b) => m.perSupplier[b]! - m.perSupplier[a]!).slice(0, 6)
  if (sup.length) out.push('', `${t.whereExpenses}:`, ...sup.map((k) => `  ${k === 'altro' ? t.other : supplierName(d, k, t)}: ${chf(m.perSupplier[k]!)}`))
  const top = Object.keys(m.sold).filter((id) => d.pizze[id] && m.sold[id]! > 0).sort((a, b) => m.sold[b]! - m.sold[a]!).slice(0, 5)
  if (top.length) out.push('', `${t.topProducts}:`, ...top.map((id) => `  ${d.pizze[id]!.nome}: ${m.sold[id]}`))
  out.push('')
  if (c.expected) out.push(t.summaryComplete(Math.round((c.ok / c.expected) * 100)) + (c.miss.length ? ` – ${t.summaryMissing(c.miss.map((x) => dayShort(x, lang)).join(', '))}` : ''))
  out.push(t.summaryFoot)
  return out.join('\n')
}

function MonthReport({ month, setMonth }: { month: string; setMonth: (m: string) => void }) {
  const { d, t, lang, today, shop, toast, go } = useApp()
  const m = monthStats(d, month)
  const c = monthCheck(d, month, today)
  const complete = c.expected ? Math.round((c.ok / c.expected) * 100) : 100
  const sup = Object.keys(m.perSupplier).sort((a, b) => m.perSupplier[b]! - m.perSupplier[a]!).slice(0, 6)
  return (
    <>
      <Nav
        label={monthLabel(month, lang)}
        prevLabel={t.prev}
        nextLabel={t.next}
        onPrev={() => setMonth(addMonths(month, -1))}
        onNext={() => setMonth(addMonths(month, 1))}
        nextDisabled={month >= monthOf(today)}
      />
      {c.expected > 0 && (
        <Card tone={complete === 100 ? 'ok' : complete >= 80 ? 'warn' : 'bad'}>
          <Lbl>{t.dataComplete}</Lbl>
          <BigNum>{complete}%</BigNum>
          <div className="my-2 h-2 bg-grid" aria-hidden="true">
            <div className="h-full bg-ink" style={{ width: `${complete}%` }} />
          </div>
          {c.miss.length ? (
            <>
              <p className="mb-2 font-bold">{t.missingCloses(c.miss.length)}</p>
              <MissingDays days={c.miss} tone="bad" />
            </>
          ) : (
            <b>{t.allRecorded}</b>
          )}
        </Card>
      )}
      {(c.prodNoPrice > 0 || c.pizzeIncomplete > 0) && (
        <Card tone="info">
          <b>{t.costsMissing}</b>
          <ul className="my-2 list-disc pl-5 text-sm">
            {c.prodNoPrice > 0 && <li>{t.suppliesNoPrice(c.prodNoPrice)}</li>}
            {c.pizzeIncomplete > 0 && <li>{t.productsIncomplete(c.pizzeIncomplete)}</li>}
          </ul>
          <Big className="!mb-0" onClick={() => go('spesa', { shop: 'scorte' })}>
            {t.completePrices}
          </Big>
        </Card>
      )}
      {!m.open && !m.spese ? (
        <Card>{t.noMonthData}</Card>
      ) : (
        <>
          <Card>
            <Lbl>{t.monthTakings}</Lbl>
            <BigNum>{chf(m.totale)}</BigNum>
            <Hint>{t.openDays(m.open, chf(m.media))}</Hint>
          </Card>
          <Card>
            <Kv k={t.tableVat} v={chf(m.locale)} />
            <Kv k={t.takeawayVat} v={chf(m.asporto)} />
            <Kv k={t.cashLabel} v={chf(m.contanti)} />
            <Kv k={t.cardTwint} v={chf(m.cardTwint)} />
          </Card>
          <Card>
            <Kv k={t.vat} v={chf(m.iva)} />
            <Kv k={t.net} v={chf(m.netto)} />
            <Kv k={t.expensesRec} v={chf(m.spese)} />
            <Kv k={<b>{t.result}</b>} v={chf(m.risultato)} big />
          </Card>
          {sup.length > 0 && (
            <>
              <H2>{t.whereExpenses}</H2>
              <Card>
                {sup.map((k) => (
                  <Kv key={k} k={k === 'altro' ? t.other : supplierName(d, k, t)} v={chf(m.perSupplier[k]!)} />
                ))}
              </Card>
            </>
          )}
          <Bestsellers sold={m.sold} max={5} />
          <Big variant="primary" onClick={() => void copyText(monthSummary(d, month, t, lang, today, shop), t, toast)}>
            {t.copySummary}
          </Big>
          <Hint>{t.monthFoot}</Hint>
        </>
      )}
    </>
  )
}

export { weekStart }
