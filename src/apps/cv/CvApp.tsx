import { useMemo, useRef, useState } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Checkbox, Section, Segmented, Select, TextArea, TextInput } from '@root/components/ui'
import { PageSvg, PrintPages } from '@root/a4/PageSvg'
import { downloadBlob, readJsonFile } from '@root/storage'
import { todayIso } from '@root/date'
import { DOCX_MIME, renderDocx } from '@root/docx'
import { layoutCv, layoutCvAts } from './lib/layout'
import { cvToDocx } from './lib/docx'
import { CV_LABELS } from './lib/labels'
import { emptyCv, newEntry, newLanguage, useCvStore } from './store'
import { CV_TEMPLATES, type Cv, type CvEntry, type CvLang, type CvLanguage } from './types'
import { UI_TEXT } from './uiText'

type T = (typeof UI_TEXT)['it']

const CV_LANG_OPTIONS: Array<{ value: CvLang; label: string }> = [
  { value: 'it', label: 'Italiano' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
]

/** Centre crop to 4:5, 480 × 600 JPEG: small enough for localStorage, sharp enough for print (≈ 400 dpi at 30 mm). */
async function photoDataUrl(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const ratio = 4 / 5
    let sw = bmp.width
    let sh = bmp.height
    if (sw / sh > ratio) sw = sh * ratio
    else sh = sw / ratio
    const c = document.createElement('canvas')
    c.width = 480
    c.height = 600
    const ctx = c.getContext('2d')
    if (!ctx) throw new Error('No canvas')
    // Faces sit in the upper part of most portraits: crop a little higher than centre.
    ctx.drawImage(bmp, (bmp.width - sw) / 2, Math.max(0, (bmp.height - sh) * 0.35), sw, sh, 0, 0, 480, 600)
    return c.toDataURL('image/jpeg', 0.85)
  } finally {
    bmp.close()
  }
}

function move<T>(list: T[], i: number, d: -1 | 1): T[] {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}

function RowTools({ t, i, n, onMove, onRemove }: { t: T; i: number; n: number; onMove: (d: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="flex gap-1">
      <Button variant="ghost" className="!px-2" title={t.moveUp} aria-label={t.moveUp} disabled={i === 0} onClick={() => onMove(-1)}>
        ↑
      </Button>
      <Button variant="ghost" className="!px-2" title={t.moveDown} aria-label={t.moveDown} disabled={i === n - 1} onClick={() => onMove(1)}>
        ↓
      </Button>
      <Button variant="ghost" className="!px-2 text-accent" title={t.remove} aria-label={t.remove} onClick={onRemove}>
        ×
      </Button>
    </div>
  )
}

function EntryList({ t, items, onChange, kind }: { t: T; items: CvEntry[]; onChange: (v: CvEntry[]) => void; kind: 'job' | 'school' | 'project' }) {
  const set = (id: string, patch: Partial<CvEntry>) => onChange(items.map((e) => (e.id === id ? { ...e, ...patch } : e)))
  return (
    <div className="flex flex-col gap-4">
      {items.map((e, i) => (
        <div key={e.id} className="border-l-2 border-grid-strong pl-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="root-mono text-xs text-muted">{String(i + 1).padStart(2, '0')}</span>
            <RowTools t={t} i={i} n={items.length} onMove={(d) => onChange(move(items, i, d))} onRemove={() => onChange(items.filter((x) => x.id !== e.id))} />
          </div>
          <div className="grid grid-cols-6 gap-3">
            <TextInput className="col-span-6" label={kind === 'job' ? t.jobTitle : kind === 'project' ? t.projectName : t.degree} value={e.title} maxLength={160} onChange={(title) => set(e.id, { title })} />
            <TextInput className="col-span-6 sm:col-span-4" label={kind === 'job' ? t.employer : kind === 'project' ? t.projectTech : t.school} value={e.org} maxLength={160} onChange={(org) => set(e.id, { org })} />
            <TextInput className="col-span-6 sm:col-span-2" label={kind === 'project' ? t.projectLink : t.place} value={e.place} maxLength={160} onChange={(place) => set(e.id, { place })} />
            <TextInput className="col-span-3" label={t.from} value={e.from} maxLength={20} placeholder="2021" onChange={(from) => set(e.id, { from })} />
            <TextInput className="col-span-3" label={t.to} value={e.to} maxLength={20} placeholder={t.toHint} onChange={(to) => set(e.id, { to })} />
            <TextArea className="col-span-6" label={kind === 'project' ? t.projectText : t.tasks} hint={t.tasksHint} rows={3} maxLength={4000} value={e.text} onChange={(text) => set(e.id, { text })} />
          </div>
        </div>
      ))}
      <div>
        <Button onClick={() => onChange([...items, newEntry()])}>{kind === 'job' ? t.addJob : kind === 'project' ? t.addProject : t.addSchool}</Button>
      </div>
    </div>
  )
}

function sampleCv(t: T, cv: Cv): Cv {
  const s = t.sample
  const entry = ([title, org, place, from, to, text]: (typeof s.jobs)[number]): CvEntry => ({ id: crypto.randomUUID(), title, org, place, from, to, text })
  return {
    ...emptyCv(cv.lang),
    template: cv.template,
    accent: cv.accent,
    name: 'Laura Fontana',
    headline: s.headline,
    email: 'laura.fontana@example.ch',
    phone: '+41 79 000 00 00',
    address: 'Via Esempio 5, 6900 Lugano',
    personal: s.personal,
    summary: s.summary,
    experience: s.jobs.map(entry),
    projects: s.projects.map(entry),
    education: s.schools.map(entry),
    skills: s.skills,
    languages: s.languages.map(([name, level]): CvLanguage => ({ id: crypto.randomUUID(), name, level })),
    extra: s.extra,
  }
}

export function CvApp() {
  const store = useCvStore()
  const { lang, cv, setCv } = store
  const t = UI_TEXT[lang]
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const photoRef = useRef<HTMLInputElement>(null)

  const set = (patch: Partial<Cv>) => setCv((c) => ({ ...c, ...patch, updatedAt: Date.now() }))
  const pages = useMemo(() => layoutCv(cv), [cv])
  const slug = cv.name.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const fileName = `cv${slug ? `-${slug}` : ''}-${todayIso()}`
  const title = [CV_LABELS[cv.lang].title, cv.name.trim()].filter(Boolean).join(' – ')

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text })
    setTimeout(() => setMessage(null), 3000)
  }

  async function downloadPdf(ats = false) {
    setBusy(true)
    try {
      const { renderPdf } = await import('@root/a4/pdf')
      const bytes = await renderPdf(ats ? layoutCvAts(cv) : pages, { title, author: cv.name.trim(), creator: 'root / cv' })
      downloadBlob(bytes as Uint8Array<ArrayBuffer>, `${fileName}${ats ? '-ats' : ''}.pdf`, 'application/pdf')
    } finally {
      setBusy(false)
    }
  }
  function downloadWord() {
    const bytes = renderDocx(cvToDocx(cv), { title, author: cv.name.trim(), marginMm: { top: 18, right: 18, bottom: 18, left: 18 } })
    downloadBlob(bytes, `${fileName}.docx`, DOCX_MIME)
  }
  function printA4() {
    const prev = document.title
    document.title = fileName
    window.print()
    document.title = prev
  }

  const exportButtons = (
    <>
      <Button onClick={printA4}>{t.print}</Button>
      <Button onClick={downloadWord}>{t.downloadWord}</Button>
      <Button variant="primary" onClick={() => void downloadPdf()} disabled={busy}>
        {busy ? t.generating : t.downloadPdf}
      </Button>
    </>
  )

  const actions = (
    <>
      <Button variant="ghost" onClick={() => window.confirm(t.newConfirm) && setCv(emptyCv(cv.lang))}>
        {t.newCv}
      </Button>
      <Button onClick={() => (!cv.name.trim() || window.confirm(t.sampleConfirm)) && setCv(sampleCv(t, cv))}>{t.loadSample}</Button>
    </>
  )

  return (
    <RootShell app="cv" lang={lang} onLangChange={store.setLang} actions={actions}>
      <div className="root-no-print border-b border-grid bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3 px-4 py-2.5 lg:px-6">
          <p className="text-sm text-muted">{t.autosave}</p>
          <div className="ml-auto flex flex-wrap gap-2">{exportButtons}</div>
        </div>
      </div>

      <div className="root-no-print mx-auto grid max-w-[1600px] gap-x-8 px-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-6">
        <form className="py-5" onSubmit={(e) => e.preventDefault()} autoComplete="off">
          <Section index="01" title={t.design}>
            <div className="grid grid-cols-6 items-end gap-3">
              <Select<CvLang> className="col-span-6 sm:col-span-2" label={t.cvLang} value={cv.lang} options={CV_LANG_OPTIONS} onChange={(l) => set({ lang: l })} />
              <div className="col-span-6 sm:col-span-4">
                <span className="root-label mb-1 block">{t.template}</span>
                <Segmented label={t.template} value={cv.template} onChange={(template) => set({ template })} options={CV_TEMPLATES.map((v) => ({ value: v, label: t.templates[v] }))} />
              </div>
              <div className="col-span-6">
                <Checkbox label={t.accent} checked={cv.accent} onChange={(accent) => set({ accent })} />
              </div>
            </div>
          </Section>

          <Section index="02" title={t.personalSection}>
            <div className="grid grid-cols-6 gap-3">
              <TextInput className="col-span-6 sm:col-span-3" label={t.name} value={cv.name} maxLength={100} onChange={(name) => set({ name })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.headline} value={cv.headline} maxLength={160} placeholder={t.headlinePlaceholder} onChange={(headline) => set({ headline })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.email} value={cv.email} maxLength={120} inputMode="email" onChange={(email) => set({ email })} />
              <TextInput className="col-span-6 sm:col-span-3" label={t.phone} value={cv.phone} maxLength={40} inputMode="tel" onChange={(phone) => set({ phone })} />
              <TextInput className="col-span-6" label={t.address} value={cv.address} maxLength={200} onChange={(address) => set({ address })} />
              <TextInput className="col-span-6" label={t.website} value={cv.website} maxLength={160} onChange={(website) => set({ website })} />
              <TextArea className="col-span-6" label={t.personal} hint={t.personalHint} rows={2} maxLength={600} value={cv.personal} onChange={(personal) => set({ personal })} />
              <div className="col-span-6">
                <span className="root-label mb-1 block">{t.photo}</span>
                <div className="flex flex-wrap items-center gap-3">
                  {cv.photo && <img src={cv.photo} alt="" className="h-20 w-16 border border-grid-strong object-cover" />}
                  <Button onClick={() => photoRef.current?.click()}>{cv.photo ? t.changePhoto : t.addPhoto}</Button>
                  {cv.photo && (
                    <Button variant="ghost" onClick={() => set({ photo: '' })}>
                      {t.removePhoto}
                    </Button>
                  )}
                  <input
                    ref={photoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      try {
                        set({ photo: await photoDataUrl(file) })
                      } catch {
                        flash(false, t.importError)
                      }
                    }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted">{t.photoHint}</p>
              </div>
            </div>
          </Section>

          <Section index="03" title={t.profile}>
            <TextArea label={t.summary} hint={t.summaryHint} rows={4} maxLength={2000} value={cv.summary} onChange={(summary) => set({ summary })} />
          </Section>

          <Section index="04" title={t.experience}>
            <EntryList t={t} kind="job" items={cv.experience} onChange={(experience) => set({ experience })} />
          </Section>

          <Section index="05" title={t.projects}>
            <p className="mb-3 text-xs text-muted">{t.projectsHint}</p>
            <EntryList t={t} kind="project" items={cv.projects} onChange={(projects) => set({ projects })} />
          </Section>

          <Section index="06" title={t.education}>
            <EntryList t={t} kind="school" items={cv.education} onChange={(education) => set({ education })} />
          </Section>

          <Section index="07" title={t.skills}>
            <TextArea label={t.skills} hint={t.skillsHint} rows={3} maxLength={2000} value={cv.skills} onChange={(skills) => set({ skills })} />
          </Section>

          <Section index="08" title={t.languages}>
            <div className="flex flex-col gap-2">
              {cv.languages.map((l, i) => (
                <div key={l.id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
                  <TextInput label={t.langName} value={l.name} maxLength={60} onChange={(name) => set({ languages: cv.languages.map((x) => (x.id === l.id ? { ...x, name } : x)) })} />
                  <TextInput label={t.langLevel} value={l.level} maxLength={80} placeholder={t.levelPlaceholder} onChange={(level) => set({ languages: cv.languages.map((x) => (x.id === l.id ? { ...x, level } : x)) })} />
                  <RowTools t={t} i={i} n={cv.languages.length} onMove={(d) => set({ languages: move(cv.languages, i, d) })} onRemove={() => set({ languages: cv.languages.filter((x) => x.id !== l.id) })} />
                </div>
              ))}
              <div>
                <Button onClick={() => set({ languages: [...cv.languages, newLanguage()] })}>{t.addLanguage}</Button>
              </div>
            </div>
          </Section>

          <Section index="09" title={t.extra}>
            <TextArea label={t.extra} hint={t.extraHint} rows={3} maxLength={3000} value={cv.extra} onChange={(extra) => set({ extra })} />
          </Section>

          <details className="border-t border-grid py-4 text-sm">
            <summary className="cursor-pointer text-muted hover:text-ink">{t.moveDevice}</summary>
            <div className="mt-3">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => downloadBlob(JSON.stringify(store.exportBackup(), null, 2), `root-cv-backup-${todayIso()}.json`, 'application/json')}>{t.exportJson}</Button>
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
              <Button variant="danger" onClick={() => window.confirm(t.clearConfirm) && store.clearAll()}>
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

          <section className="border-t border-ink pt-5">
            <h2 className="root-label mb-3">{t.whyTitle}</h2>
            <div className="grid gap-3 text-sm">
              {t.why.map((p, i) => (
                <p key={i} className={i === 2 ? 'font-bold' : ''}>
                  {p}
                </p>
              ))}
            </div>
          </section>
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
            <p className="mt-1 text-xs text-muted">
              {t.exportHint} {cv.template === 'sidebar' ? t.wordNote : ''}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">{exportButtons}</div>
            <div className="mt-4 border-t border-grid pt-3">
              <h3 className="text-sm font-bold tracking-wide uppercase">{t.atsTitle}</h3>
              <p className="mt-1 text-xs text-muted">{t.atsHint}</p>
              <div className="mt-3">
                <Button onClick={() => void downloadPdf(true)} disabled={busy}>
                  {t.atsButton}
                </Button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <PrintPages pages={pages} />
    </RootShell>
  )
}
