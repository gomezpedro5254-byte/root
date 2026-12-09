import { useMemo, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Checkbox, Section, Segmented, Select, TextArea, TextInput } from '@root/components/ui'
import { downloadBlob } from '@root/storage'
import { ItemsEditor } from './components/ItemsEditor'
import { DataPanel } from './components/DataPanel'
import { Preview, PrintPages } from './components/Preview'
import { effectiveReferenceType, resolveReference, toQrBillData } from './lib/bill'
import { layoutDocument } from './lib/document'
import { fileSafe, todayIso } from './lib/format'
import { isQrIban, isSwissIban, normalizeIban } from './lib/iban'
import { computeTotals } from './lib/totals'
import { validateQrBill, type QrError } from './lib/validate'
import { formatReference } from './lib/slip'
import { SAMPLE_ISSUER, sampleDocument } from './sample'
import { newDocument, uid, useQrBillStore } from './store'
import type { Address, BillDocument, DocKind, DocLang, Issuer, ReferenceType } from './types'
import { UI_TEXT } from './uiText'

const DOC_LANGS: Array<{ value: DocLang; label: string }> = [
  { value: 'it', label: 'Italiano' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
]

function AddressFields<T extends Address>({
  value,
  onChange,
  t,
  errorFor,
  prefix,
}: {
  value: T
  onChange: (v: T) => void
  t: (typeof UI_TEXT)['it']
  errorFor: (field: string) => string | undefined
  prefix: 'issuer' | 'customer'
}) {
  const set = (patch: Partial<Address>) => onChange({ ...value, ...patch })
  return (
    <div className="grid grid-cols-6 gap-3">
      <TextInput className="col-span-6" label={t.name} value={value.name} maxLength={70} onChange={(v) => set({ name: v })} error={errorFor(`${prefix}.name`)} autoComplete="organization" />
      <TextInput className="col-span-4" label={t.street} value={value.street} maxLength={70} onChange={(v) => set({ street: v })} />
      <TextInput className="col-span-2" label={t.buildingNumber} value={value.buildingNumber} maxLength={16} onChange={(v) => set({ buildingNumber: v })} />
      <TextInput className="col-span-2" label={t.postalCode} value={value.postalCode} maxLength={16} onChange={(v) => set({ postalCode: v })} error={errorFor(`${prefix}.postalCode`)} mono />
      <TextInput className="col-span-3" label={t.town} value={value.town} maxLength={35} onChange={(v) => set({ town: v })} error={errorFor(`${prefix}.town`)} />
      <TextInput className="col-span-1" label={t.country} value={value.country} maxLength={2} onChange={(v) => set({ country: v.toUpperCase() })} error={errorFor(`${prefix}.country`)} mono />
    </div>
  )
}

export function QrBillApp() {
  const store = useQrBillStore()
  const { issuer, setIssuer, doc, setDoc, lang } = store
  const t = UI_TEXT[lang]
  const [busy, setBusy] = useState(false)

  const setD = (patch: Partial<BillDocument>) => setDoc((d) => ({ ...d, ...patch }))
  const setI = (patch: Partial<Issuer>) => setIssuer((i) => ({ ...i, ...patch }))

  const totals = useMemo(() => computeTotals(doc, issuer.currency), [doc, issuer.currency])
  const pages = useMemo(() => layoutDocument(doc, issuer), [doc, issuer])
  const errors: QrError[] = useMemo(
    () => (doc.kind === 'invoice' ? validateQrBill(toQrBillData(doc, issuer)) : []),
    [doc, issuer],
  )
  const errorFor = (field: string) => {
    const e = errors.find((x) => x.field === field)
    return e ? t.errors[e.code] : undefined
  }

  const ibanNorm = normalizeIban(issuer.iban)
  const qrIban = isQrIban(ibanNorm)
  const refType = effectiveReferenceType(doc, issuer)
  const resolvedRef = resolveReference(doc, issuer)
  const isSample = ibanNorm === normalizeIban(SAMPLE_ISSUER.iban)

  const fileName = `${doc.kind === 'invoice' ? 'fattura' : 'preventivo'}-${fileSafe(doc.number)}.pdf`

  async function downloadPdf() {
    setBusy(true)
    try {
      const { renderPdf } = await import('@root/a4/pdf')
      const bytes = await renderPdf(pages, { title: `${doc.number} — ${doc.customer.name}`, author: issuer.name })
      downloadBlob(bytes as Uint8Array<ArrayBuffer>, fileName, 'application/pdf')
      store.saveToHistory(doc)
    } finally {
      setBusy(false)
    }
  }

  function printA4() {
    const prev = document.title
    document.title = fileName.replace(/\.pdf$/, '')
    window.print()
    document.title = prev
  }

  function loadSample() {
    const hasOwnProfile = issuer.name.trim() !== '' && issuer.name !== SAMPLE_ISSUER.name
    if (hasOwnProfile && !window.confirm(t.sampleConfirm)) return
    setIssuer({ ...SAMPLE_ISSUER })
    setDoc({ ...sampleDocument(), id: uid(), lang: doc.lang })
  }

  function convertToInvoice() {
    store.saveToHistory(doc)
    setDoc((d) => ({
      ...d,
      id: uid(),
      kind: 'invoice',
      date: todayIso(),
      termDays: 30,
      conditions: '',
      message: d.message || `${d.number}`,
      updatedAt: Date.now(),
    }))
  }

  const actions = (
    <>
      <Button variant="ghost" onClick={() => setDoc(newDocument(doc.kind, doc.lang))}>
        {t.newDoc}
      </Button>
      <Button onClick={loadSample}>{t.loadSample}</Button>
    </>
  )

  return (
    <RootShell app="qr-bill" lang={lang} onLangChange={store.setLang} actions={actions}>
      <div className="root-no-print border-b border-grid bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
          <Segmented<DocKind>
            label={t.docType}
            value={doc.kind}
            onChange={(kind) => setD({ kind })}
            options={[
              { value: 'quote', label: t.quote },
              { value: 'invoice', label: t.invoice },
            ]}
          />
          {doc.kind === 'quote' && (
            <Button onClick={convertToInvoice} className="border-accent text-accent hover:bg-accent hover:text-accent-ink">
              → {t.convert}
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button onClick={printA4}>{t.print}</Button>
            <Button variant="primary" onClick={downloadPdf} disabled={busy}>
              {busy ? t.generating : t.download}
            </Button>
          </div>
        </div>
      </div>

      <div className="root-no-print mx-auto grid max-w-[1600px] gap-x-8 px-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-6">
        {/* ----------------------------------------------------------- FORM */}
        <form className="py-5" onSubmit={(e) => e.preventDefault()} autoComplete="off">
          <Section index="01" title={t.issuer}>
            <AddressFields value={issuer} onChange={setIssuer} t={t} errorFor={errorFor} prefix="issuer" />
            <div className="mt-3 grid grid-cols-6 gap-3">
              <TextInput className="col-span-6 sm:col-span-4" label={t.iban} value={issuer.iban} mono maxLength={34} placeholder="CH00 0000 0000 0000 0000 0" onChange={(v) => setI({ iban: v.toUpperCase() })}
                error={errorFor('issuer.iban')}
                hint={isSwissIban(ibanNorm) ? (qrIban ? t.ibanIsQr : t.ibanIsNormal) : t.ibanHint} />
              <div className="col-span-6 sm:col-span-2">
                <span className="root-label mb-1">{t.currency}</span>
                <Segmented label={t.currency} value={issuer.currency} onChange={(currency) => setI({ currency })} options={[{ value: 'CHF', label: 'CHF' }, { value: 'EUR', label: 'EUR' }]} />
              </div>
              <TextInput className="col-span-6 sm:col-span-3" label={t.email} value={issuer.email} maxLength={120} inputMode="email" onChange={(v) => setI({ email: v })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.phone} value={issuer.phone} maxLength={40} inputMode="tel" onChange={(v) => setI({ phone: v })} />
              <TextInput className="col-span-6" label={t.vatNumber} hint={t.vatNumberHint} value={issuer.vatNumber} maxLength={40} onChange={(v) => setI({ vatNumber: v })} />
            </div>
          </Section>

          <Section index="02" title={t.customer}>
            <AddressFields value={doc.customer} onChange={(customer) => setD({ customer })} t={t} errorFor={errorFor} prefix="customer" />
          </Section>

          <Section index="03" title={t.document}>
            <div className="grid grid-cols-6 gap-3">
              <TextInput className="col-span-3 sm:col-span-2" label={t.number} value={doc.number} mono maxLength={40} onChange={(number) => setD({ number })} />
              <div className="col-span-3 sm:col-span-2">
                <label className="root-label mb-1" htmlFor="doc-date">{t.date}</label>
                <input id="doc-date" type="date" className="root-input root-mono" value={doc.date} onChange={(e) => e.target.value && setD({ date: e.target.value })} />
              </div>
              <div className="col-span-3 sm:col-span-2">
                {!(doc.kind === 'invoice' && doc.noDueDate) && (
                  <TextInput label={doc.kind === 'invoice' ? t.dueDays : t.validDays} value={String(doc.termDays)} mono inputMode="numeric" maxLength={4}
                    onChange={(v) => setD({ termDays: Math.min(3650, Math.max(0, Number(v.replace(/\D/g, '')) || 0)) })} />
                )}
                {doc.kind === 'invoice' && (
                  <div className={doc.noDueDate ? 'pt-6' : 'mt-1.5'}>
                    <Checkbox label={t.noDueDate} checked={doc.noDueDate} onChange={(noDueDate) => setD({ noDueDate })} />
                  </div>
                )}
              </div>
              <TextInput className="col-span-3 sm:col-span-3" label={t.customerRef} value={doc.customerRef} mono maxLength={35} onChange={(customerRef) => setD({ customerRef })} />
              <Select<DocLang> className="col-span-6 sm:col-span-3" label={t.docLang} value={doc.lang} options={DOC_LANGS} onChange={(l) => setD({ lang: l })} />
            </div>
          </Section>

          <Section index="04" title={t.items}>
            <ItemsEditor
              items={doc.items}
              onChange={(items) => setD({ items })}
              vatEnabled={doc.vatEnabled}
              onVatEnabled={(vatEnabled) => setD({ vatEnabled })}
              round5={doc.round5}
              onRound5={(round5) => setD({ round5 })}
              currency={issuer.currency}
              totals={totals}
            />
          </Section>

          {doc.kind === 'invoice' && (
            <Section index="05" title={t.payment}>
              <div className="grid grid-cols-6 gap-3">
                <Select<ReferenceType>
                  className="col-span-6 sm:col-span-3"
                  label={t.referenceType}
                  value={refType}
                  disabled={qrIban}
                  onChange={(referenceType) => setD({ referenceType, customReference: '' })}
                  options={qrIban ? [{ value: 'QRR', label: t.refQrr }] : [{ value: 'SCOR', label: t.refScor }, { value: 'NON', label: t.refNon }]}
                />
                {refType !== 'NON' && (
                  <TextInput className="col-span-6 sm:col-span-3" label={t.reference} value={doc.customReference} mono maxLength={40}
                    placeholder={formatReference(resolvedRef.type, resolvedRef.reference)} hint={t.referenceHint}
                    error={errorFor('doc.customReference')} onChange={(customReference) => setD({ customReference })} />
                )}
                <TextInput className="col-span-6" label={t.message} value={doc.message} maxLength={140} onChange={(message) => setD({ message })} />
              </div>
            </Section>
          )}

          <Section index={doc.kind === 'invoice' ? '06' : '05'} title={t.notes}>
            <div className="grid gap-3">
              {doc.kind === 'quote' && <TextArea label={t.conditionsField} value={doc.conditions} onChange={(conditions) => setD({ conditions })} />}
              <TextArea label={t.notesField} value={doc.notes} onChange={(notes) => setD({ notes })} />
            </div>
          </Section>

          <Section index={doc.kind === 'invoice' ? '07' : '06'} title={t.data}>
            <DataPanel
              doc={doc}
              history={store.history}
              currency={issuer.currency}
              onSave={() => store.saveToHistory(doc)}
              onOpen={(d) => setDoc(d)}
              onRemove={store.removeFromHistory}
              exportBackup={store.exportBackup}
              importBackup={store.importBackup}
              clearAll={store.clearAll}
            />
          </Section>
        </form>

        {/* ----------------------------------------------------------- PREVIEW */}
        <aside className="py-5 lg:sticky lg:top-14 lg:max-h-[calc(100dvh-3.5rem)] lg:self-start lg:overflow-y-auto">
          <Preview pages={pages} isInvoice={doc.kind === 'invoice'} errors={errors} isSample={isSample} />
        </aside>
      </div>

      <PrintPages pages={pages} />
    </RootShell>
  )
}
