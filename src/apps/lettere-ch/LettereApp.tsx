import { useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Checkbox, Section, Select, TextArea, TextInput } from '@root/components/ui'
import { PageSvg, PrintPages } from '@root/a4/PageSvg'
import { downloadBlob, readJsonFile } from '@root/storage'
import { todayIso } from '@root/date'
import { DOCX_MIME, renderDocx } from '@root/docx'
import { layoutLetter, letterToDocx } from './lib/letter'
import { countPlaceholders } from './templates'
import { applyTemplate, EMPTY_PERSON, isPristine, newLetter, switchLanguage, useLettereStore } from './store'
import { TEMPLATE_IDS, type Letter, type LetterLang, type Person, type TemplateId } from './types'
import { UI_TEXT } from './uiText'

const LETTER_LANG_OPTIONS: Array<{ value: LetterLang; label: string }> = [
  { value: 'it', label: 'Italiano' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
]

/** FICTITIOUS example data. */
const SAMPLE_SENDER: Person = {
  name: 'Laura Fontana',
  line2: '',
  street: 'Via Nassa',
  buildingNumber: '5',
  postalCode: '6900',
  town: 'Lugano',
  country: 'CH',
}
const SAMPLE_RECIPIENT: Person = {
  name: 'Esempio Telecom SA',
  line2: 'Servizio clienti',
  street: 'Casella postale',
  buildingNumber: '',
  postalCode: '6901',
  town: 'Lugano',
  country: 'CH',
}

function PersonFields({
  value,
  onChange,
  t,
  withLine2,
}: {
  value: Person
  onChange: (p: Person) => void
  t: (typeof UI_TEXT)['it']
  withLine2?: boolean
}) {
  const set = (patch: Partial<Person>) => onChange({ ...value, ...patch })
  return (
    <div className="grid grid-cols-6 gap-3">
      <TextInput className="col-span-6" label={t.name} value={value.name} maxLength={70} onChange={(v) => set({ name: v })} />
      {withLine2 && (
        <TextInput className="col-span-6" label={t.line2} hint={t.line2Hint} value={value.line2} maxLength={70} onChange={(v) => set({ line2: v })} />
      )}
      <TextInput className="col-span-4" label={t.street} value={value.street} maxLength={70} onChange={(v) => set({ street: v })} />
      <TextInput className="col-span-2" label={t.buildingNumber} value={value.buildingNumber} maxLength={16} onChange={(v) => set({ buildingNumber: v })} />
      <TextInput className="col-span-2" label={t.postalCode} value={value.postalCode} maxLength={16} mono onChange={(v) => set({ postalCode: v })} />
      <TextInput className="col-span-3" label={t.town} value={value.town} maxLength={35} onChange={(v) => set({ town: v })} />
      <TextInput className="col-span-1" label={t.country} value={value.country} maxLength={2} mono onChange={(v) => set({ country: v.toUpperCase() })} />
    </div>
  )
}

export function LettereApp() {
  const store = useLettereStore()
  const { lang, sender, setSender, letter, setLetter } = store
  const t = UI_TEXT[lang]
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const setL = (patch: Partial<Letter>) => setLetter((l) => ({ ...l, ...patch, updatedAt: Date.now() }))
  const pages = useMemo(() => layoutLetter(letter, sender), [letter, sender])
  const open = countPlaceholders(letter.subject, letter.body, letter.enclosures)
  const fileName = `lettera-${todayIso()}.pdf`

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text })
    setTimeout(() => setMessage(null), 3000)
  }

  function chooseTemplate(id: TemplateId) {
    if (id === letter.templateId) return
    if (!isPristine(letter) && !window.confirm(t.templateConfirm)) return
    setLetter((l) => applyTemplate(l, id))
  }

  async function downloadPdf() {
    setBusy(true)
    try {
      const { renderPdf } = await import('@root/a4/pdf')
      const bytes = await renderPdf(pages, { title: letter.subject || 'Lettera', author: sender.name })
      downloadBlob(bytes as Uint8Array<ArrayBuffer>, fileName, 'application/pdf')
    } finally {
      setBusy(false)
    }
  }

  function downloadWord() {
    const bytes = renderDocx(letterToDocx(letter, sender), { title: letter.subject || 'Lettera', author: sender.name })
    downloadBlob(bytes, fileName.replace(/\.pdf$/, '.docx'), DOCX_MIME)
  }

  const exportButtons = (
    <>
      <Button onClick={printA4}>{t.print}</Button>
      <Button onClick={downloadWord}>{t.downloadWord}</Button>
      <Button variant="primary" onClick={downloadPdf} disabled={busy}>
        {busy ? t.generating : t.download}
      </Button>
    </>
  )

  function printA4() {
    const prev = document.title
    document.title = fileName.replace(/\.pdf$/, '')
    window.print()
    document.title = prev
  }

  function loadSample() {
    const hasOwn = sender.name.trim() !== '' && sender.name !== SAMPLE_SENDER.name
    if (hasOwn && !window.confirm(t.sampleConfirm)) return
    setSender({ ...SAMPLE_SENDER })
    setLetter({ ...newLetter(letter.lang, 'cancel-contract', SAMPLE_SENDER), recipient: { ...SAMPLE_RECIPIENT } })
  }

  const actions = (
    <>
      <Button variant="ghost" onClick={() => setLetter(newLetter(letter.lang, letter.templateId, sender))}>
        {t.newLetter}
      </Button>
      <Button onClick={loadSample}>{t.loadSample}</Button>
    </>
  )

  return (
    <RootShell app="lettere-ch" lang={lang} onLangChange={store.setLang} actions={actions}>
      <div className="root-no-print border-b border-grid bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
          <p className={`text-sm ${open > 0 ? 'text-accent' : 'font-bold'}`}>{open > 0 ? t.placeholders(open) : t.ready}</p>
          <p className="text-xs text-muted">{t.autosave}</p>
          <div className="ml-auto flex flex-wrap gap-2">{exportButtons}</div>
        </div>
      </div>

      <div className="root-no-print mx-auto grid max-w-[1600px] gap-x-8 px-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-6">
        <form className="py-5" onSubmit={(e) => e.preventDefault()} autoComplete="off">
          <Section index="01" title={t.template}>
            <div role="radiogroup" aria-label={t.template} className="grid gap-px border border-ink bg-ink sm:grid-cols-2">
              {TEMPLATE_IDS.map((id) => {
                const active = id === letter.templateId
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => chooseTemplate(id)}
                    className={`cursor-pointer px-3 py-2.5 text-left text-sm transition-colors sm:last:odd:col-span-2 ${
                      active ? 'bg-ink font-bold text-paper' : 'bg-surface hover:bg-grid'
                    }`}
                  >
                    {t.templates[id]}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-xs text-muted">{t.disclaimer}</p>
          </Section>

          <Section index="02" title={t.sender}>
            <PersonFields value={sender} onChange={setSender} t={t} />
          </Section>

          <Section index="03" title={t.recipient}>
            <PersonFields value={letter.recipient} onChange={(recipient) => setL({ recipient })} t={t} withLine2 />
            <div className="mt-3">
              <Checkbox label={t.registered} checked={letter.registered} onChange={(registered) => setL({ registered })} />
              <p className="mt-1 text-xs text-muted">{t.registeredHint}</p>
            </div>
          </Section>

          <Section index="04" title={t.letter}>
            <div className="grid grid-cols-6 gap-3">
              <Select<LetterLang>
                className="col-span-6 sm:col-span-2"
                label={t.letterLang}
                value={letter.lang}
                options={LETTER_LANG_OPTIONS}
                onChange={(l) => setLetter((cur) => switchLanguage(cur, l))}
              />
              <TextInput className="col-span-3 sm:col-span-2" label={t.place} value={letter.place} maxLength={60} placeholder={sender.town} onChange={(place) => setL({ place })} />
              <div className="col-span-3 sm:col-span-2">
                <label className="root-label mb-1" htmlFor="letter-date">
                  {t.date}
                </label>
                <input id="letter-date" type="date" className="root-input root-mono" value={letter.date} onChange={(e) => e.target.value && setL({ date: e.target.value })} />
              </div>
              <TextInput className="col-span-6" label={t.subject} value={letter.subject} maxLength={300} onChange={(subject) => setL({ subject })} />
              <TextInput className="col-span-6" label={t.salutation} value={letter.salutation} maxLength={120} onChange={(salutation) => setL({ salutation })} />
              <TextArea className="col-span-6" label={t.body} rows={12} maxLength={20_000} value={letter.body} onChange={(body) => setL({ body })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.closing} value={letter.closing} maxLength={200} onChange={(closing) => setL({ closing })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.signature} value={letter.signature} maxLength={120} placeholder={sender.name} onChange={(signature) => setL({ signature })} />
              <TextArea className="col-span-6" label={t.enclosures} rows={2} maxLength={1000} value={letter.enclosures} onChange={(enclosures) => setL({ enclosures })} />
            </div>
          </Section>

          <details className="border-t border-grid py-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">{t.moveDevice}</summary>
            <div className="mt-3">
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  downloadBlob(JSON.stringify(store.exportBackup(), null, 2), `root-lettere-backup-${todayIso()}.json`, 'application/json')
                }
              >
                {t.exportJson}
              </Button>
              <Button onClick={() => fileRef.current?.click()}>{t.importJson}</Button>
              <input
                ref={fileRef}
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
              <Button
                variant="danger"
                onClick={() => {
                  if (window.confirm(t.clearConfirm)) {
                    store.clearAll()
                    setSender({ ...EMPTY_PERSON })
                  }
                }}
              >
                {t.clearAll}
              </Button>
            </div>
            {message && (
              <p role="status" className={`mt-2 text-xs ${message.ok ? 'text-ink' : 'text-accent'}`}>
                {message.text}
              </p>
            )}
            <p className="mt-3 text-xs text-muted">{t.storageNote}</p>
          </div>
          </details>
        </form>

        <aside className="py-5 lg:sticky lg:top-14 lg:max-h-[calc(100dvh-3.5rem)] lg:self-start lg:overflow-y-auto">
          <div className="mb-3 flex items-baseline gap-3">
            <h2 className="text-sm font-bold tracking-wide uppercase">{t.preview}</h2>
            <span className="root-mono text-xs text-muted">210 × 297 mm · {t.pages(pages.length)}</span>
          </div>
          <div className="flex flex-col gap-4">
            {pages.map((p, i) => (
              <div key={i} className="border border-grid-strong bg-white">
                <PageSvg page={p} label={`${t.preview} ${i + 1}`} />
              </div>
            ))}
          </div>
          <div className="mt-4 border border-ink bg-surface p-4">
            <h3 className="text-sm font-bold tracking-wide uppercase">{t.exportTitle}</h3>
            <p className="mt-1 text-xs text-muted">{t.exportHint}</p>
            <div className="mt-3 flex flex-wrap gap-2">{exportButtons}</div>
          </div>
        </aside>
      </div>

      <PrintPages pages={pages} />
    </RootShell>
  )
}
