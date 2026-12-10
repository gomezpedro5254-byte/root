import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Checkbox, Segmented, TextInput } from '@root/components/ui'
import { useUiLang } from '@root/useUiLang'
import { downloadBlob } from '@root/storage'
import { todayIso } from '@root/date'
import { scansToPdf } from '../scanner/lib/export'
import {
  boxFrom,
  cleanPurpose,
  fontPx,
  isUsableBox,
  MARK_ANGLE,
  MARK_COLORS,
  swissDate,
  tilePositions,
  type Box,
  type MarkColor,
  type MarkSize,
} from './lib/watermark'
import { UI_TEXT } from './uiText'

interface DocPage {
  id: string
  source: HTMLCanvasElement
  boxes: Box[]
}

interface Look {
  text: string
  color: MarkColor
  size: MarkSize
  opacity: number
}

const MAX_SIDE = 2400
const MAX_PDF_PAGES = 10
const FONT = 'Helvetica, Arial, sans-serif'

async function imageToCanvas(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * s))
    c.height = Math.max(1, Math.round(bmp.height * s))
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height)
    return c
  } finally {
    bmp.close()
  }
}

/** Image + black boxes + repeated diagonal text, flattened into one new canvas. */
function compose(page: DocPage, look: Look): HTMLCanvasElement {
  const { width: w, height: h } = page.source
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) return c
  ctx.drawImage(page.source, 0, 0)
  ctx.fillStyle = '#000000'
  for (const b of page.boxes) ctx.fillRect(Math.floor(b.x * w), Math.floor(b.y * h), Math.ceil(b.w * w) + 1, Math.ceil(b.h * h) + 1)
  if (look.text) {
    const font = fontPx(w, h, look.size)
    ctx.save()
    ctx.globalAlpha = look.opacity
    ctx.fillStyle = MARK_COLORS[look.color]
    ctx.font = `bold ${font}px ${FONT}`
    ctx.textBaseline = 'middle'
    const textW = ctx.measureText(look.text).width
    ctx.translate(w / 2, h / 2)
    ctx.rotate((MARK_ANGLE * Math.PI) / 180)
    for (const p of tilePositions(w, h, textW, font)) ctx.fillText(look.text, p.x, p.y)
    ctx.restore()
  }
  return c
}

async function canvasJpeg(c: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.9))
  if (!blob) throw new Error('Encoding failed')
  return new Uint8Array(await blob.arrayBuffer())
}

/** The composed page, with an overlay to draw boxes when `drawing` is on. */
function Preview({
  page,
  look,
  drawing,
  onBox,
  label,
}: {
  page: DocPage
  look: Look
  drawing: boolean
  onBox: (b: Box) => void
  label: string
}) {
  const holder = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null)

  useEffect(() => {
    const el = holder.current
    if (!el) return
    const timer = setTimeout(() => {
      const c = compose(page, look)
      c.className = 'block h-auto w-full'
      c.setAttribute('role', 'img')
      c.setAttribute('aria-label', label)
      el.replaceChildren(c)
    }, 60)
    return () => clearTimeout(timer)
  }, [page, look, label])

  const point = (e: RPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }
  }
  const box = draft ? boxFrom(draft.a, draft.b) : null

  return (
    <div className="relative border border-grid-strong bg-white" style={{ aspectRatio: `${page.source.width} / ${page.source.height}` }}>
      <div ref={holder} />
      {drawing && (
        <div
          className="absolute inset-0 cursor-crosshair touch-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            const p = point(e)
            setDraft({ a: p, b: p })
          }}
          onPointerMove={(e) => draft && setDraft({ ...draft, b: point(e) })}
          onPointerUp={() => {
            if (box && isUsableBox(box)) onBox(box)
            setDraft(null)
          }}
          onPointerCancel={() => setDraft(null)}
        >
          {box && (
            <div
              className="absolute border-2 border-accent bg-black/70"
              style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.w * 100}%`, height: `${box.h * 100}%` }}
            />
          )}
        </div>
      )}
    </div>
  )
}

export function FiligranaApp() {
  const [lang, setLang] = useUiLang()
  const t = UI_TEXT[lang]
  const [pages, setPages] = useState<DocPage[]>([])
  const [current, setCurrent] = useState<string | null>(null)
  const [purpose, setPurpose] = useState('')
  const [withDate, setWithDate] = useState(true)
  const [color, setColor] = useState<MarkColor>('gray')
  const [size, setSize] = useState<MarkSize>('m')
  const [opacity, setOpacity] = useState(0.35)
  const [drawing, setDrawing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const cameraRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<HTMLInputElement>(null)

  const text = t.markText(cleanPurpose(purpose), withDate ? swissDate() : '')
  const look: Look = { text, color, size, opacity }
  const page = pages.find((p) => p.id === current) ?? pages[0]
  const index = page ? pages.indexOf(page) : -1

  const addFiles = useCallback(
    async (list: FileList | File[] | null) => {
      const files = [...(list ?? [])]
      if (files.length === 0) return
      setBusy(true)
      setNote(null)
      const added: DocPage[] = []
      const notes: string[] = []
      for (const file of files) {
        try {
          if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
            const { openPdfJs, renderPage } = await import('@root/pdfjs')
            const doc = await openPdfJs(new Uint8Array(await file.arrayBuffer())).catch((e: unknown) => {
              if (e instanceof Error && e.name === 'PasswordException') notes.push(t.encrypted(file.name))
              else notes.push(t.unreadable(file.name))
              return null
            })
            if (!doc) continue
            const n = Math.min(doc.numPages, MAX_PDF_PAGES)
            if (doc.numPages > MAX_PDF_PAGES) notes.push(t.tooManyPages(MAX_PDF_PAGES))
            for (let i = 1; i <= n; i++) added.push({ id: crypto.randomUUID(), source: await renderPage(doc, i, { width: 1800 }), boxes: [] })
            await doc.loadingTask.destroy()
          } else {
            added.push({ id: crypto.randomUUID(), source: await imageToCanvas(file), boxes: [] })
          }
        } catch {
          notes.push(t.unreadable(file.name))
        }
      }
      setPages((ps) => [...ps, ...added])
      if (added[0]) setCurrent(added[0].id)
      setNote(notes.join(' ') || null)
      setBusy(false)
    },
    [t],
  )

  const updateBoxes = (id: string, fn: (b: Box[]) => Box[]) => setPages((ps) => ps.map((p) => (p.id === id ? { ...p, boxes: fn(p.boxes) } : p)))

  const baseName = `copia-${todayIso()}`
  async function downloadJpg() {
    if (!page) return
    setBusy(true)
    try {
      const jpeg = await canvasJpeg(compose(page, look))
      downloadBlob(jpeg as Uint8Array<ArrayBuffer>, pages.length > 1 ? `${baseName}-${index + 1}.jpg` : `${baseName}.jpg`, 'image/jpeg')
    } finally {
      setBusy(false)
    }
  }
  async function downloadPdf() {
    setBusy(true)
    try {
      const out = []
      for (const p of pages) {
        const c = compose(p, look)
        out.push({ jpeg: await canvasJpeg(c), width: c.width, height: c.height })
      }
      const pdf = await scansToPdf(out, 'photo', text)
      downloadBlob(pdf as Uint8Array<ArrayBuffer>, `${baseName}.pdf`, 'application/pdf')
    } finally {
      setBusy(false)
    }
  }

  const inputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
      <input ref={filesRef} type="file" accept="image/*,application/pdf,.pdf" multiple className="hidden" onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
    </>
  )

  const why = (
    <section className="border-t border-ink py-6">
      <h2 className="root-label mb-3">{t.whyTitle}</h2>
      <div className="grid gap-4 text-sm md:grid-cols-3">
        {t.why.map((p, i) => (
          <p key={i} className={i === 2 ? 'font-bold' : ''}>
            {p}
          </p>
        ))}
      </div>
    </section>
  )

  return (
    <RootShell
      app="filigrana"
      lang={lang}
      onLangChange={setLang}
      actions={
        pages.length > 0 ? (
          <Button
            variant="ghost"
            onClick={() => {
              if (!window.confirm(t.restartConfirm)) return
              setPages([])
              setCurrent(null)
              setDrawing(false)
            }}
          >
            {t.restart}
          </Button>
        ) : undefined
      }
    >
      {inputs}
      <div
        className="mx-auto max-w-[1600px] px-4 lg:px-6"
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          void addFiles(e.dataTransfer.files)
        }}
      >
        {!page ? (
          <>
            <section className={`grid gap-6 py-10 lg:grid-cols-12 lg:py-14 ${dragOver ? 'outline-2 outline-accent outline-dashed' : ''}`}>
              <div className="lg:col-span-7">
                <h1 className="text-3xl leading-tight font-bold lg:text-4xl">{t.emptyTitle}</h1>
                <p className="mt-3 max-w-prose">{t.emptyText}</p>
                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <Button variant="primary" onClick={() => filesRef.current?.click()} disabled={busy}>
                    {t.open}
                  </Button>
                  <Button onClick={() => cameraRef.current?.click()} disabled={busy}>
                    {t.takePhoto}
                  </Button>
                  <span className="text-xs text-muted">{t.dropHint}</span>
                </div>
                {busy && <p className="mt-3 text-sm text-muted">{t.working}</p>}
                {note && <p className="mt-3 text-sm text-accent">{note}</p>}
              </div>
              <ol className="self-end border-l border-ink pl-5 text-sm lg:col-span-5">
                {t.steps.map((s, i) => (
                  <li key={i} className="flex gap-3 py-1.5">
                    <span className="root-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            </section>
            {why}
          </>
        ) : (
          <>
            {note && <p className="pt-3 text-sm text-accent">{note}</p>}
            <div className="grid gap-6 py-5 lg:grid-cols-[minmax(0,1fr)_360px]">
              <div>
                {pages.length > 1 && (
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {pages.map((p, i) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setCurrent(p.id)}
                        className={`root-mono cursor-pointer border px-2.5 py-1 text-xs ${p === page ? 'border-ink bg-ink text-paper' : 'border-grid-strong bg-surface hover:border-ink'}`}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <Button
                      variant="ghost"
                      className="ml-auto"
                      onClick={() => {
                        setPages((ps) => ps.filter((p) => p.id !== page.id))
                        setCurrent(null)
                      }}
                    >
                      {t.remove}
                    </Button>
                  </div>
                )}
                <Preview page={page} look={look} drawing={drawing} onBox={(b) => updateBoxes(page.id, (bs) => [...bs, b])} label={t.page(index + 1)} />
              </div>

              <aside className="flex flex-col gap-5 lg:sticky lg:top-16 lg:self-start">
                <div>
                  <TextInput label={t.purpose} value={purpose} maxLength={80} placeholder={t.purposePlaceholder} onChange={setPurpose} />
                  <div className="mt-2">
                    <Checkbox label={t.withDate} checked={withDate} onChange={setWithDate} />
                  </div>
                  <p className="mt-2 border-l-2 border-accent pl-2 text-xs font-bold break-words">{text}</p>
                </div>

                <div>
                  <h2 className="root-label mb-2">{t.look}</h2>
                  <div className="flex flex-col gap-2">
                    <Segmented
                      size="sm"
                      label={t.color}
                      value={color}
                      onChange={setColor}
                      options={(['gray', 'red', 'blue'] as const).map((c) => ({ value: c, label: t.colors[c] }))}
                    />
                    <Segmented
                      size="sm"
                      label={t.size}
                      value={size}
                      onChange={setSize}
                      options={(['s', 'm', 'l'] as const).map((s) => ({ value: s, label: t.sizes[s] }))}
                    />
                    <label className="flex items-center gap-3 text-xs">
                      <span className="w-20 text-muted">{t.opacity}</span>
                      <input
                        type="range"
                        min={0.15}
                        max={0.7}
                        step={0.05}
                        value={opacity}
                        onChange={(e) => setOpacity(Number(e.target.value))}
                        className="flex-1 accent-[#D52B1E]"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <h2 className="root-label mb-2">{t.hide}</h2>
                  <div className="flex flex-wrap gap-2">
                    <Button variant={drawing ? 'primary' : 'secondary'} onClick={() => setDrawing((d) => !d)}>
                      {drawing ? t.hideStop : t.hideStart}
                    </Button>
                    {page.boxes.length > 0 && <Button onClick={() => updateBoxes(page.id, (bs) => bs.slice(0, -1))}>{t.undo}</Button>}
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {page.boxes.length > 0 ? `${t.boxes(page.boxes.length)}. ` : ''}
                    {t.hideHint}
                  </p>
                </div>

                <div className="border border-ink bg-surface p-4">
                  <h2 className="root-label mb-2">{t.download}</h2>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => void downloadJpg()} disabled={busy}>
                      {t.downloadJpg}
                    </Button>
                    <Button variant="primary" onClick={() => void downloadPdf()} disabled={busy}>
                      {t.downloadPdf}
                      {pages.length > 1 ? ` · ${t.pages(pages.length)}` : ''}
                    </Button>
                  </div>
                  <p className="mt-3 text-xs text-muted">{t.flatNote}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="ghost" onClick={() => filesRef.current?.click()} disabled={busy}>
                    + {t.open}
                  </Button>
                </div>
                <p className="text-xs text-muted">{t.memoryNote}</p>
              </aside>
            </div>
            {why}
          </>
        )}
      </div>
    </RootShell>
  )
}
