import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Modal } from '@root/components/ui'
import { downloadBlob } from '@root/storage'
import { addDays, weekStart } from './lib/dates'
import { byName, cashPaidOn, cost, foodPct, leastProfitable, toBuy, unpaid, values, VAT_TABLE, weekdayAverages, whatsappLink } from './lib/calc'
import { amount, chf, dayLong, dayShort, parseMoney, pct, toInput, weekdayName } from './lib/format'
import { parseInvoice, parseReceipt } from './lib/parse'
import { canReadPhotos } from './lib/ocr'
import { hasDemo, withDemo, withoutDemo, withStarter } from './lib/sample'
import { backupJson, del, newId, parseBackup, put } from './store'
import { emptyData, SUPER, UNITS, type Channel, type Data, type Ingrediente } from './types'
import { Big, Card, Choice, Field, H2, Hint, Kv, Pick, pickFiles, copyText, useApp, type ExpenseDraft, type Sheet } from './parts'
import { expenseWho, supplierName, weekSummary } from './screens'

const MAX_BACKUP_BYTES = 20 * 1024 * 1024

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
    case 'cash':
      return <CashSheet key={sheet.date} date={sheet.date} />
    case 'expenseStart':
      return <ExpenseStart />
    case 'expense':
      return <ExpenseSheet draft={sheet.draft} />
    case 'supply':
      return <SupplySheet id={sheet.id} />
    case 'supplier':
      return <SupplierSheet id={sheet.id} />
    case 'product':
      return <ProductSheet id={sheet.id} />
    case 'order':
      return <OrderSheet supplierId={sheet.supplierId} />
    case 'quick':
      return <QuickSheet />
    case 'settings':
      return <SettingsSheet />
    case 'start':
      return <StartSheet />
  }
}

/* ---- cash close ---- */

function CashSheet({ date }: { date: string }) {
  const { d, update, t, lang, today, open, toast, read } = useApp()
  const g = d.giorni[date]
  const [locale, setLocale] = useState(toInput(g?.locale))
  const [asporto, setAsporto] = useState(toInput(g?.asporto))
  const [contanti, setContanti] = useState(toInput(g?.contanti))
  const [sold, setSold] = useState<Record<string, number>>({ ...(g?.pizze ?? {}) })
  const [ocr, setOcr] = useState(g?.ocr ?? '')
  const products = values(d.pizze).sort(byName)

  const L = parseMoney(locale)
  const A = parseMoney(asporto)
  const C = parseMoney(contanti)
  const total = (L || 0) + (A || 0)
  const paid = cashPaidOn(d, date)

  const save = () => {
    if ([L, A, C].some(Number.isNaN)) return toast(t.badNumber)
    if (total <= 0) return toast(t.needAmount)
    if (C > total) return toast(t.cashTooHigh)
    const pizze = Object.fromEntries(Object.entries(sold).filter(([id, n]) => n > 0 && d.pizze[id]))
    update((x) => put(x, 'giorni', { id: date, date, locale: L, asporto: A, contanti: C, pizze, chiuso: false, ocr: ocr || undefined, demo: g?.demo, ts: Date.now() }))
    open(null)
    toast(t.cashSaved)
  }

  const fromPhoto = () =>
    pickFiles(async (files) => {
      const text = await read(files)
      if (text === null) return
      const r = parseReceipt(text)
      if (r.totale && !L && !A) setLocale(String(r.totale))
      if (r.contanti !== null) setContanti(String(r.contanti))
      setOcr(text.slice(0, 1500))
      toast(r.totale ? t.receiptRead : t.noTotalFound)
    })

  return (
    <Frame
      title={t.cashOf(dayLong(date, lang))}
      foot={
        <>
          <Big variant="accent" onClick={save}>
            {t.save}
          </Big>
          <Big
            variant="ghost"
            onClick={() => {
              update((x) => put(x, 'giorni', { id: date, date, locale: 0, asporto: 0, contanti: 0, pizze: {}, chiuso: true, ts: Date.now() }))
              open(null)
              toast(t.markedClosed)
            }}
          >
            {t.wasClosed}
          </Big>
          {g && (
            <Big
              variant="ghost"
              className="text-accent"
              onClick={() => {
                update((x) => del(x, 'giorni', date))
                open(null)
                toast(t.dayDeleted)
              }}
            >
              {t.deleteDay}
            </Big>
          )}
        </>
      }
    >
      <div className="mb-3 flex justify-between gap-2">
        <button type="button" className="root-btn root-btn-secondary min-h-11" onClick={() => open({ k: 'cash', date: addDays(date, -1) })}>
          ← {t.dayBefore}
        </button>
        <button type="button" className="root-btn root-btn-secondary min-h-11" disabled={date >= today} onClick={() => open({ k: 'cash', date: addDays(date, 1) })}>
          {t.dayAfter} →
        </button>
      </div>
      {canReadPhotos() && (
        <Big variant="primary" onClick={fromPhoto}>
          {t.readReceipt}
        </Big>
      )}
      <Field label={t.table} value={locale} onChange={setLocale} money />
      <Field label={t.takeaway} value={asporto} onChange={setAsporto} money />
      <Field label={t.inCash} value={contanti} onChange={setContanti} money />
      <Card className="mt-4">
        <Kv k={t.dayTotal} v={chf(total)} big />
        <Kv k={t.cardTwint} v={C > total ? t.cashOver : chf(total - (C || 0))} />
        <Kv k={t.paidCash} v={chf(paid)} />
        <Kv k={t.expectedCash} v={chf((C || 0) - paid)} />
        <Hint>{t.noFloat}</Hint>
      </Card>
      {products.length > 0 && (
        <details className="border border-ink bg-surface p-4">
          <summary className="cursor-pointer font-bold">{t.sold}</summary>
          <Hint className="mb-2">{t.soldHint}</Hint>
          {products.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 border-b border-grid py-1.5 last:border-b-0">
              <span>{p.nome}</span>
              <span className="flex items-center gap-2">
                <button type="button" className="size-11 cursor-pointer border border-ink text-lg" aria-label={t.less(p.nome)} onClick={() => setSold((s) => ({ ...s, [p.id]: Math.max(0, (s[p.id] ?? 0) - 1) }))}>
                  −
                </button>
                <b className="root-mono w-8 text-center">{sold[p.id] ?? 0}</b>
                <button type="button" className="size-11 cursor-pointer border border-ink text-lg" aria-label={t.more(p.nome)} onClick={() => setSold((s) => ({ ...s, [p.id]: (s[p.id] ?? 0) + 1 }))}>
                  +
                </button>
              </span>
            </div>
          ))}
        </details>
      )}
    </Frame>
  )
}

/* ---- expenses ---- */

const blankExpense = (today: string): ExpenseDraft => ({ date: today, fornitoreId: '', fornitoreNuovo: '', importo: '', pagamento: 'contanti', scadenza: '', pagata: false, nota: '', righe: [] })

function ExpenseStart() {
  const { d, t, today, open, toast, read } = useApp()
  const fromPhoto = () =>
    pickFiles(async (files) => {
      const text = await read(files)
      if (text === null) return open({ k: 'expense', draft: blankExpense(today) })
      const r = parseInvoice(text, {
        today,
        fornitori: values(d.fornitori).map((f) => ({ id: f.id, nome: f.nome })),
        prodotti: values(d.prodotti).map((p) => ({ id: p.id, nome: p.nome, unita: p.unita })),
      })
      open({
        k: 'expense',
        draft: {
          ...blankExpense(today),
          date: r.data ?? today,
          fornitoreId: r.fornitoreId,
          fornitoreNuovo: r.fornitoreId ? '' : r.fornitoreNome,
          importo: r.totale ? String(r.totale) : '',
          pagamento: r.pagamento,
          scadenza: r.scadenza ?? '',
          nota: r.numero ? t.invoiceNo(r.numero) : '',
          ocr: text.slice(0, 1500),
          righe: r.prezzi.map((p) => ({ ...p, incl: false })),
        },
      })
      toast(r.totale ? (r.sure ? t.readOk : t.readUnsure) : t.noTotalFound)
    })
  if (!canReadPhotos()) {
    queueMicrotask(() => open({ k: 'expense', draft: blankExpense(today) }))
    return null
  }
  return (
    <Frame title={t.newExpense}>
      <p className="mb-4 text-sm">{t.expenseIntro}</p>
      <Big variant="primary" onClick={fromPhoto}>
        {t.photoOrPdf}
      </Big>
      <Big onClick={() => open({ k: 'expense', draft: blankExpense(today) })}>{t.manual}</Big>
      <Hint>{t.readStays}</Hint>
    </Frame>
  )
}

function ExpenseSheet({ draft }: { draft: ExpenseDraft }) {
  const { d, update, replace, t, today, open, toast } = useApp()
  const [x, setX] = useState<ExpenseDraft>(() => ({
    ...draft,
    scadenza: draft.pagamento === 'fattura' && !draft.scadenza ? addDays(draft.date, 30) : draft.scadenza,
  }))
  const set = (p: Partial<ExpenseDraft>) => setX((v) => ({ ...v, ...p }))
  const isNew = x.fornitoreId === '__new' || (!x.fornitoreId && !!x.fornitoreNuovo)
  const suppliers: [string, string][] = [[SUPER, t.supermarket], ...values(d.fornitori).sort(byName).map((f): [string, string] => [f.id, f.nome])]

  const save = () => {
    const importo = parseMoney(x.importo)
    if (!importo || Number.isNaN(importo)) return toast(t.needImporto)
    let fornitoreId = x.fornitoreId === '__new' ? '' : x.fornitoreId
    let n: Data = d
    if (isNew) {
      const nome = x.fornitoreNuovo.trim()
      if (!nome) return toast(t.needSupplierName)
      fornitoreId = newId()
      n = put(n, 'fornitori', { id: fornitoreId, nome: nome.slice(0, 80), canale: 'telefono', contatto: '', giorno: '', pagamento: x.pagamento === 'fattura' ? 'fattura' : 'contanti' })
    }
    if (!fornitoreId) return toast(t.needSupplier)
    const id = x.id ?? newId()
    const paid = x.pagamento === 'fattura' && x.pagata
    n = put(n, 'spese', {
      id,
      date: x.date || today,
      fornitoreId,
      importo: Math.round(importo * 100) / 100,
      pagamento: x.pagamento,
      nota: x.nota.slice(0, 500),
      scadenza: x.pagamento === 'fattura' ? x.scadenza || addDays(x.date || today, 30) : '',
      pagata: paid,
      pagataIl: paid ? (d.spese[id]?.pagataIl ?? today) : undefined,
      ocr: x.ocr,
      demo: x.demo,
      ts: Date.now(),
    })
    // Prices found on the invoice and ticked: update the supplies.
    let updated = 0
    for (const r of x.righe) {
      const p = n.prodotti[r.prodottoId]
      if (!r.incl || !p || p.unita !== r.unita || !(r.prezzo > 0) || p.prezzo === r.prezzo) continue
      n = put(n, 'prodotti', { ...p, prezzo: r.prezzo })
      updated++
    }
    replace(n)
    open(null)
    toast(updated ? t.savedPrices(updated) : t.saved)
  }

  return (
    <Frame
      title={x.id ? t.editExpense : t.newExpense}
      foot={
        <>
          <Big variant="accent" onClick={save}>
            {t.save}
          </Big>
          {x.id && (
            <Big
              variant="ghost"
              className="text-accent"
              onClick={() => {
                update((cur) => del(cur, 'spese', x.id!))
                open(null)
                toast(t.expenseDeleted)
              }}
            >
              {t.deleteExpense}
            </Big>
          )}
        </>
      }
    >
      <Choice
        label={t.supplier}
        value={isNew ? '__new' : x.fornitoreId}
        onChange={(v) => set({ fornitoreId: v, fornitoreNuovo: v === '__new' ? x.fornitoreNuovo : '' })}
        options={[['', t.choose], ...suppliers, ['__new', t.newSupplierOpt]]}
      />
      {isNew && <Field label={t.newSupplierName} value={x.fornitoreNuovo} onChange={(v) => set({ fornitoreNuovo: v, fornitoreId: '__new' })} maxLength={80} />}
      <Field label={t.date} type="date" value={x.date} max={today} onChange={(v) => v && set({ date: v })} />
      <Field label={t.total} value={x.importo} onChange={(v) => set({ importo: v })} money />
      <Pick
        label={t.howPaid}
        value={x.pagamento}
        onChange={(v) => set({ pagamento: v, scadenza: v === 'fattura' && !x.scadenza ? addDays(x.date, 30) : x.scadenza })}
        options={(['contanti', 'fattura', 'carta'] as const).map((k) => [k, t.payments[k]])}
      />
      {x.pagamento === 'fattura' && (
        <>
          <Field label={t.dueLabel} type="date" value={x.scadenza} onChange={(v) => set({ scadenza: v })} />
          {x.id && (
            <Pick
              label={t.invoiceState}
              value={x.pagata ? 'si' : 'no'}
              onChange={(v) => set({ pagata: v === 'si' })}
              options={[
                ['no', t.notPaid],
                ['si', t.alreadyPaid],
              ]}
            />
          )}
        </>
      )}
      <Field label={t.note} value={x.nota} onChange={(v) => set({ nota: v })} maxLength={500} />
      {x.righe.length > 0 && (
        <>
          <H2>{t.foundPrices}</H2>
          <Hint className="mb-2">{t.foundHint}</Hint>
          <div className="border border-ink bg-surface px-3">
            {x.righe.map((r, i) => (
              <label key={r.prodottoId} className="flex cursor-pointer items-center justify-between gap-3 border-b border-grid py-2 last:border-b-0">
                <span>
                  <b>
                    {r.nome} · {chf(r.prezzo)}
                  </b>
                  <span className="block text-xs text-muted">{r.riga}</span>
                </span>
                <input
                  type="checkbox"
                  className="size-5 accent-[#111111]"
                  checked={r.incl}
                  onChange={(e) => set({ righe: x.righe.map((y, j) => (j === i ? { ...y, incl: e.target.checked } : y)) })}
                />
              </label>
            ))}
          </div>
        </>
      )}
    </Frame>
  )
}

/* ---- supplies, suppliers, products ---- */

function SupplySheet({ id }: { id?: string }) {
  const { d, update, t, open, toast } = useApp()
  const p = id ? d.prodotti[id] : undefined
  const [nome, setNome] = useState(p?.nome ?? '')
  const [unita, setUnita] = useState(p?.unita ?? 'kg')
  const [prezzo, setPrezzo] = useState(p?.prezzo ? String(p.prezzo) : '')
  const [fornitoreId, setF] = useState(p?.fornitoreId ?? '')
  return (
    <Frame
      title={p ? t.editSupply : t.newSupply}
      foot={
        <>
          <Big
            variant="accent"
            onClick={() => {
              const price = parseMoney(prezzo)
              if (!nome.trim()) return toast(t.needName)
              if (Number.isNaN(price)) return toast(t.badNumber)
              update((x) => put(x, 'prodotti', { id: p?.id ?? newId(), nome: nome.trim().slice(0, 80), unita, prezzo: price, fornitoreId, stato: p?.stato ?? 'ok', demo: p?.demo }))
              open(null)
              toast(t.saved)
            }}
          >
            {t.save}
          </Big>
          {p && (
            <Big
              variant="ghost"
              className="text-accent"
              onClick={() => {
                update((x) => del(x, 'prodotti', p.id))
                open(null)
                toast(t.supplyDeleted)
              }}
            >
              {t.deleteSupply}
            </Big>
          )}
        </>
      }
    >
      <Field label={t.name} value={nome} onChange={setNome} placeholder={t.supplyPh} maxLength={80} />
      <Pick label={t.boughtBy} value={unita} onChange={setUnita} options={UNITS.map((u) => [u, t.units[u]])} />
      <Field label={t.pricePer} value={prezzo} onChange={setPrezzo} money hint={t.priceHint} />
      <Choice
        label={t.whereBuy}
        value={fornitoreId}
        onChange={setF}
        options={[['', t.choose], [SUPER, t.supermarket], ...values(d.fornitori).sort(byName).map((f): [string, string] => [f.id, f.nome])]}
      />
    </Frame>
  )
}

function SupplierSheet({ id }: { id?: string }) {
  const { d, update, t, lang, open, toast } = useApp()
  const f = id ? d.fornitori[id] : undefined
  const [nome, setNome] = useState(f?.nome ?? '')
  const [canale, setCanale] = useState<Channel>(f?.canale ?? 'whatsapp')
  const [contatto, setContatto] = useState(f?.contatto ?? '')
  const [giorno, setGiorno] = useState(f?.giorno === undefined || f.giorno === '' ? '' : String(f.giorno))
  const [pagamento, setPagamento] = useState<'contanti' | 'fattura'>(f?.pagamento ?? 'contanti')
  return (
    <Frame
      title={f ? t.editSupplier : t.newSupplier}
      foot={
        <>
          <Big
            variant="accent"
            onClick={() => {
              if (!nome.trim()) return toast(t.needName)
              update((x) =>
                put(x, 'fornitori', { id: f?.id ?? newId(), nome: nome.trim().slice(0, 80), canale, contatto: contatto.slice(0, 120), giorno: giorno === '' ? '' : Number(giorno), pagamento, demo: f?.demo }),
              )
              open(null)
              toast(t.saved)
            }}
          >
            {t.save}
          </Big>
          {f && (
            <Big
              variant="ghost"
              className="text-accent"
              onClick={() => {
                update((x) => del(x, 'fornitori', f.id))
                open(null)
                toast(t.supplierDeleted)
              }}
            >
              {t.deleteSupplier}
            </Big>
          )}
        </>
      }
    >
      <Field label={t.name} value={nome} onChange={setNome} maxLength={80} />
      <Pick label={t.howOrder} value={canale} onChange={setCanale} options={(['whatsapp', 'telefono', 'email', 'passa'] as const).map((c) => [c, t.channels[c]])} />
      <Field label={t.contact} value={contatto} onChange={setContatto} placeholder="+41 79 123 45 67" hint={t.contactHint} />
      <Choice label={t.deliveryDay} value={giorno} onChange={setGiorno} options={[['', t.noFixedDay], ...[1, 2, 3, 4, 5, 6, 0].map((n): [string, string] => [String(n), weekdayName(n, lang)])]} />
      <Pick
        label={t.howPay}
        value={pagamento}
        onChange={setPagamento}
        options={[
          ['contanti', t.payCash],
          ['fattura', t.payInvoice],
        ]}
      />
    </Frame>
  )
}

function ProductSheet({ id }: { id?: string }) {
  const { d, update, t, open, toast } = useApp()
  const p = id ? d.pizze[id] : undefined
  const [nome, setNome] = useState(p?.nome ?? '')
  const [prezzo, setPrezzo] = useState(p?.prezzo ? String(p.prezzo) : '')
  const [ing, setIng] = useState<{ prodottoId: string; qta: string }[]>(() => (p?.ingredienti ?? []).map((i) => ({ prodottoId: i.prodottoId, qta: String(i.qta) })))
  const supplies = values(d.prodotti).sort(byName)
  const parsed: Ingrediente[] = ing.filter((i) => i.prodottoId).map((i) => ({ prodottoId: i.prodottoId, qta: parseMoney(i.qta) || 0 }))
  const price = parseMoney(prezzo) || 0
  const c = cost({ ingredienti: parsed }, d)
  const weight = price > 0 && c.tot > 0 ? foodPct({ ingredienti: parsed, prezzo: price }, d) : null
  return (
    <Frame
      title={p ? t.editProduct : t.newProduct}
      foot={
        <>
          <Big
            variant="accent"
            onClick={() => {
              if (!nome.trim()) return toast(t.needName)
              if (Number.isNaN(parseMoney(prezzo))) return toast(t.badNumber)
              update((x) => put(x, 'pizze', { id: p?.id ?? newId(), nome: nome.trim().slice(0, 80), prezzo: Math.round(price * 100) / 100, ingredienti: parsed, demo: p?.demo }))
              open(null)
              toast(t.saved)
            }}
          >
            {t.save}
          </Big>
          {p && (
            <Big
              variant="ghost"
              className="text-accent"
              onClick={() => {
                update((x) => del(x, 'pizze', p.id))
                open(null)
                toast(t.productDeleted)
              }}
            >
              {t.deleteProduct}
            </Big>
          )}
        </>
      }
    >
      <Field label={t.name} value={nome} onChange={setNome} placeholder={t.productPh} maxLength={80} />
      <Field label={t.salePrice} value={prezzo} onChange={setPrezzo} money />
      <H2>{t.ingredients}</H2>
      {!ing.length && <Hint className="mb-2">{t.noIngredients}</Hint>}
      {!supplies.length && (
        <Card tone="warn">
          <b>{t.addSuppliesFirst}</b>
        </Card>
      )}
      {ing.map((row, i) => {
        const s = d.prodotti[row.prodottoId]
        return (
          <div key={i} className="mb-2 border border-grid-strong bg-surface p-3">
            <Choice
              label={t.ingredient}
              value={row.prodottoId}
              onChange={(v) => setIng((xs) => xs.map((y, j) => (j === i ? { ...y, prodottoId: v } : y)))}
              options={[['', t.choose], ...supplies.map((x): [string, string] => [x.id, x.nome])]}
            />
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field label={t.qty(s ? t.recipeUnit[s.unita] : '')} value={row.qta} placeholder={t.qtyPh} money onChange={(v) => setIng((xs) => xs.map((y, j) => (j === i ? { ...y, qta: v } : y)))} />
              </div>
              <button type="button" className="mb-3 size-11 cursor-pointer border border-accent text-accent" aria-label={t.removeIngredient} onClick={() => setIng((xs) => xs.filter((_, j) => j !== i))}>
                ✕
              </button>
            </div>
            {s && !s.prezzo && <p className="text-xs text-accent">{t.noPriceYet}</p>}
          </div>
        )
      })}
      <Big onClick={() => setIng((xs) => [...xs, { prodottoId: '', qta: '' }])}>+ {t.addIngredient}</Big>
      <Card className="mt-3">
        <Kv k={t.ingredientsCost} v={chf(c.tot)} big />
        <Kv k={t.weightOnPrice} v={weight === null ? '–' : pct(weight)} />
        {c.miss > 0 && <Hint>{t.missingPrices(c.miss)}</Hint>}
        <Hint>{`IVA ${VAT_TABLE}%`}</Hint>
      </Card>
    </Frame>
  )
}

/* ---- order to a supplier ---- */

function OrderSheet({ supplierId }: { supplierId: string }) {
  const { d, t, shop, toast } = useApp()
  const f = d.fornitori[supplierId]
  const items = toBuy(d).filter((x) => x.f === supplierId).map((x) => x.nome)
  const [text, setText] = useState(() => t.orderText(shop, items))
  if (!f) return null
  const wa = whatsappLink(f.contatto, text)
  return (
    <Frame title={t.orderFor(f.nome)} foot={<Big onClick={() => void copyText(text, t, toast)}>{t.copyText}</Big>}>
      <Hint className="mb-2">{t.orderHint}</Hint>
      <label className="root-label mb-1" htmlFor="order-text">
        {t.message}
      </label>
      <textarea id="order-text" className="root-input mb-3 min-h-40 !text-base" value={text} onChange={(e) => setText(e.target.value)} />
      {f.canale === 'whatsapp' &&
        (wa ? (
          <a className="mb-2 flex min-h-12 items-center justify-center border border-accent bg-accent px-4 py-3 font-bold text-accent-ink" href={wa} target="_blank" rel="noopener noreferrer">
            {t.openWhatsApp}
          </a>
        ) : (
          <Card tone="warn">{t.needPrefix}</Card>
        ))}
      {f.canale === 'telefono' && (
        <Card>
          <b>{t.callNumber(f.contatto || t.numberMissing)}</b>
        </Card>
      )}
      {f.canale === 'email' && f.contatto && (
        <a
          className="mb-2 flex min-h-12 items-center justify-center border border-accent bg-accent px-4 py-3 font-bold text-accent-ink"
          href={`mailto:${encodeURIComponent(f.contatto)}?subject=${encodeURIComponent(t.orderSubject(shop))}&body=${encodeURIComponent(text)}`}
        >
          {t.openEmail}
        </a>
      )}
    </Frame>
  )
}

/* ---- quick questions ---- */

function QuickSheet() {
  const { d, t, lang, today, shop } = useApp()
  const [answer, setAnswer] = useState('')
  const questions: [string, () => string][] = [
    [
      t.q.todayYesterday,
      () =>
        [
          [today, t.aToday],
          [addDays(today, -1), t.aYesterday],
        ]
          .map(([date, label]) => {
            const g = d.giorni[date!]
            return `${label}: ${!g ? t.aNotYet : g.chiuso ? t.aClosed : `${chf(g.locale + g.asporto)} (${t.aSplit(chf(g.locale), chf(g.asporto))})`}`
          })
          .join('\n'),
    ],
    [t.q.lastWeek, () => weekSummary(d, addDays(weekStart(today), -7), t, lang, today, shop)],
    [
      t.q.bestWeekday,
      () => {
        const avg = weekdayAverages(d, today)
        return avg.length ? [t.aAverages, ...avg.map((a) => `- ${weekdayName(a.weekday, lang)}: ${chf(a.avg)} (${t.aDays(a.n)})`)].join('\n') : t.aNoData
      },
    ],
    [
      t.q.leastProfitable,
      () => {
        const r = leastProfitable(d)
        if (!r.list.length) return t.aCantYet
        return [t.aLeast, ...r.list.map((x) => t.aLeastLine(x.p.nome, pct(x.pct), chf(x.cost), chf(x.p.prezzo)))].join('\n') + (r.skipped ? `\n\n${t.aSkipped(r.skipped)}` : '')
      },
    ],
    [
      t.q.toBuy,
      () => {
        const items = toBuy(d)
        if (!items.length) return t.aNothing
        const by = new Map<string, string[]>()
        for (const x of items) by.set(x.f, [...(by.get(x.f) ?? []), x.nome + (x.stato === 'finito' ? ` (${t.finished.toLowerCase()})` : x.stato === 'poco' ? ` (${t.stock.poco.toLowerCase()})` : '')])
        return [...by].map(([f, xs]) => `${f === 'altro' ? t.other : supplierName(d, f, t)}:\n${xs.map((x) => `- ${x}`).join('\n')}`).join('\n\n')
      },
    ],
    [
      t.q.invoices,
      () => {
        const list = unpaid(d)
        if (!list.length) return t.aNoInvoices
        return [...list.map((s) => t.aInvoice(expenseWho(d, s, t), chf(s.importo), s.due < today, dayShort(s.due, lang))), '', t.aTotal(chf(list.reduce((a, s) => a + s.importo, 0)))].join('\n')
      },
    ],
  ]
  return (
    <Frame title={t.quick}>
      <Hint className="mb-3">{t.quickHint}</Hint>
      {questions.map(([q, fn]) => (
        <Big key={q} className="!justify-start text-left" onClick={() => setAnswer(fn())}>
          {q}
        </Big>
      ))}
      {answer && (
        <div className="mt-3 border border-ink bg-paper p-4 text-sm whitespace-pre-line" aria-live="polite">
          {answer}
        </div>
      )}
    </Frame>
  )
}

/* ---- settings ---- */

function SettingsSheet() {
  const { d, update, replace, t, lang, today, open, toast } = useApp()
  const [nome, setNome] = useState(d.config.app?.nome ?? '')
  const [closed, setClosed] = useState<number[]>(d.config.app?.chiusura ?? [])
  const fileRef = useRef<HTMLInputElement>(null)
  const demo = useMemo(() => hasDemo(d), [d])
  const confirmThen = (q: string, fn: () => void) => window.confirm(q) && fn()

  return (
    <Frame
      title={t.settings}
      foot={
        <Big
          variant="accent"
          onClick={() => {
            update((x) => ({ ...x, config: { app: { ...(x.config.app ?? { avviato: true }), avviato: x.config.app?.avviato ?? true, nome: nome.trim().slice(0, 80), chiusura: closed } } }))
            open(null)
            toast(t.saved)
          }}
        >
          {t.save}
        </Big>
      }
    >
      <Field label={t.shopName} value={nome} onChange={setNome} placeholder={t.defaultName} maxLength={80} />
      <fieldset className="mb-1">
        <legend className="root-label mb-1">{t.closedDays}</legend>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6, 0].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={closed.includes(n)}
              onClick={() => setClosed((c) => (c.includes(n) ? c.filter((x) => x !== n) : [...c, n]))}
              className={`min-h-11 min-w-12 cursor-pointer border px-2 text-sm font-bold ${closed.includes(n) ? 'border-ink bg-ink text-paper' : 'border-grid-strong bg-surface hover:border-ink'}`}
            >
              {weekdayName(n, lang, true)}
            </button>
          ))}
        </div>
      </fieldset>
      <Hint className="mb-4">{t.closedDaysHint}</Hint>

      <H2>{t.backupTitle}</H2>
      <Card tone="info">
        <p className="text-sm">{t.backupText}</p>
      </Card>
      <Big
        onClick={() => {
          downloadBlob(backupJson(d, today), `cuaderno-copia-${today}.json`, 'application/json')
          toast(t.downloaded)
        }}
      >
        {t.download}
      </Big>
      <Big onClick={() => fileRef.current?.click()}>{t.restore}</Big>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > MAX_BACKUP_BYTES) throw new Error('bad-file')
            const data = parseBackup(JSON.parse(await file.text()))
            if (!window.confirm(t.restoreConfirm)) return
            replace(data)
            open(null)
            toast(t.restored)
          } catch {
            toast(t.badFile)
          }
        }}
      />

      {(values(d.prodotti).length > 0 || values(d.pizze).length > 0) && (
        <>
          <H2>{t.starter}</H2>
          <Big
            onClick={() =>
              confirmThen(t.clearBaseConfirm, () => {
                update((x) => ({ ...x, prodotti: {}, pizze: {} }))
                open(null)
                toast(t.clearedBase)
              })
            }
          >
            {t.clearBase}
          </Big>
          <Hint className="-mt-1 mb-2">{t.clearBaseHint}</Hint>
        </>
      )}

      <H2>{t.demo}</H2>
      {demo ? (
        <Big
          onClick={() => {
            update(withoutDemo)
            open(null)
            toast(t.demoCleared)
          }}
        >
          {t.demoClear}
        </Big>
      ) : (
        <Big
          onClick={() => {
            update((x) => withDemo(x, t, today))
            open(null)
            toast(t.demoLoaded)
          }}
        >
          {t.demoLoad}
        </Big>
      )}

      <Big
        variant="ghost"
        className="mt-4 text-accent"
        onClick={() =>
          confirmThen(t.wipeConfirm, () => {
            replace(emptyData())
            open(null)
            toast(t.wiped)
          })
        }
      >
        {t.wipe}
      </Big>
    </Frame>
  )
}

/* ---- first start ---- */

function StartSheet() {
  const { update, t, open, toast } = useApp()
  const [name, setName] = useState('')
  const go = (kind: 'pizzeria' | 'altro' | 'zero') => {
    update((x) => withStarter(x, kind, t, name))
    open(null)
    toast(kind === 'zero' ? t.startDoneZero : t.startDone)
  }
  return (
    <Frame title={t.startTitle}>
      <Field label={t.startName} value={name} onChange={setName} placeholder={t.startNamePh} maxLength={80} />
      <Hint className="mb-3">{t.startHint}</Hint>
      <Big variant="primary" onClick={() => go('pizzeria')}>
        {t.kinds.pizzeria}
      </Big>
      <Big variant="primary" onClick={() => go('altro')}>
        {t.kinds.altro}
      </Big>
      <Big variant="ghost" onClick={() => go('zero')}>
        {t.kinds.zero}
      </Big>
    </Frame>
  )
}

export { amount }
