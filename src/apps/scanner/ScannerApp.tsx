import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Segmented } from '@root/components/ui'
import { useUiLang } from '@root/useUiLang'
import { downloadBlob } from '@root/storage'
import { todayIso } from '@root/date'
import { detectDocument, FULL_QUAD, processPage, type Filter, type Img, type Quad } from './lib/image'
import { fileToImg, imgToCanvas, imgToDataUrl, imgToJpeg } from './lib/browser'
import { scansToPdf, type PageFormat } from './lib/export'
import { UI_TEXT } from './uiText'

interface ScanPage {
  id: string
  src: Img
  srcUrl: string
  quad: Quad
  rotation: number
  filter: Filter
  result?: Img
  thumb?: string
}

const FILTERS: Filter[] = ['color', 'enhanced', 'gray', 'bw']

/** Draws an Img into a canvas element that scales with CSS. */
function ImgCanvas({ img, label }: { img: Img; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const c = imgToCanvas(img)
    c.className = 'block h-auto w-full'
    c.setAttribute('role', 'img')
    c.setAttribute('aria-label', label)
    el.replaceChildren(c)
  }, [img, label])
  return <div ref={ref} />
}

/** The photo with four draggable corner handles. */
function CornerEditor({ page, onQuad, label }: { page: ScanPage; onQuad: (q: Quad, done: boolean) => void; label: string }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [active, setActive] = useState<number | null>(null)
  const q = page.quad
  const toFrac = (e: RPointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))] as [
      number,
      number,
    ]
  }
  const move = (e: RPointerEvent, done: boolean) => {
    if (active === null) return
    const next = q.map((p, i) => (i === active ? toFrac(e) : p)) as Quad
    onQuad(next, done)
  }
  const W = page.src.width
  const H = page.src.height
  const pts = q.map(([x, y]) => `${x * W},${y * H}`).join(' ')
  const r = Math.max(W, H) / 40
  return (
    <div className="relative select-none">
      <img src={page.srcUrl} alt={label} className="block h-auto w-full" draggable={false} />
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="absolute inset-0 h-full w-full touch-none"
        onPointerMove={(e) => move(e, false)}
        onPointerUp={(e) => {
          move(e, true)
          setActive(null)
        }}
        onPointerCancel={() => setActive(null)}
      >
        <polygon points={pts} fill="rgba(213,43,30,0.12)" stroke="#D52B1E" strokeWidth={r / 4} />
        {q.map(([x, y], i) => (
          <circle
            key={i}
            cx={x * W}
            cy={y * H}
            r={r}
            fill="#ffffff"
            stroke="#D52B1E"
            strokeWidth={r / 3}
            className="cursor-grab"
            onPointerDown={(e) => {
              e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId)
              setActive(i)
            }}
          />
        ))}
      </svg>
    </div>
  )
}

export function ScannerApp() {
  const [lang, setLang] = useUiLang()
  const t = UI_TEXT[lang]
  const [pages, setPages] = useState<ScanPage[]>([])
  const [current, setCurrent] = useState<string | null>(null)
  const [format, setFormat] = useState<PageFormat>('a4')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const cameraRef = useRef<HTMLInputElement>(null)
  const filesRef = useRef<HTMLInputElement>(null)

  const page = pages.find((p) => p.id === current) ?? null
  const index = page ? pages.indexOf(page) : -1

  const update = useCallback((id: string, patch: Partial<ScanPage>) => {
    setPages((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  }, [])

  // (Re)process pages whose settings changed: the current one first, then the rest.
  const pending = page && !page.result ? page : pages.find((p) => !p.result)
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => {
      const result = processPage(pending.src, pending.quad, pending.rotation, pending.filter)
      update(pending.id, { result, thumb: imgToDataUrl(result) })
    }, 30)
    return () => clearTimeout(timer)
  }, [pending, update])

  // Free object URLs when pages go away.
  const urls = useRef(new Set<string>())
  useEffect(() => {
    const live = new Set(pages.map((p) => p.srcUrl))
    for (const u of urls.current) if (!live.has(u)) URL.revokeObjectURL(u)
    urls.current = live
  }, [pages])

  async function addFiles(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setNote('')
    const added: ScanPage[] = []
    for (const file of Array.from(files)) {
      try {
        const src = await fileToImg(file)
        const blob = await new Promise<Blob | null>((res) => imgToCanvas(src).toBlob(res, 'image/jpeg', 0.9))
        const quad = detectDocument(src)
        added.push({
          id: crypto.randomUUID(),
          src,
          srcUrl: URL.createObjectURL(blob ?? file),
          quad: quad ?? FULL_QUAD,
          rotation: 0,
          filter: 'enhanced',
        })
        if (!quad) setNote(t.autoFailed)
      } catch {
        setNote(t.loadError)
      }
    }
    setPages((ps) => [...ps, ...added])
    if (added.length) setCurrent(added[added.length - 1]!.id)
    setBusy(false)
  }

  async function downloadPdf() {
    if (!pages.length) return
    setBusy(true)
    try {
      const scans = []
      for (const p of pages) {
        const result = p.result ?? processPage(p.src, p.quad, p.rotation, p.filter)
        scans.push({ jpeg: await imgToJpeg(result, p.filter === 'bw' ? 0.8 : 0.85), width: result.width, height: result.height })
      }
      const bytes = await scansToPdf(scans, format)
      downloadBlob(bytes as Uint8Array<ArrayBuffer>, `scansione-${todayIso()}.pdf`, 'application/pdf')
    } finally {
      setBusy(false)
    }
  }

  async function downloadJpg() {
    if (!page?.result) return
    const bytes = await imgToJpeg(page.result, 0.9)
    downloadBlob(bytes as Uint8Array<ArrayBuffer>, `scansione-${todayIso()}-${index + 1}.jpg`, 'image/jpeg')
  }

  function move(delta: number) {
    if (!page) return
    setPages((ps) => {
      const i = ps.indexOf(page)
      const j = i + delta
      if (j < 0 || j >= ps.length) return ps
      const next = [...ps]
      ;[next[i], next[j]] = [next[j]!, next[i]!]
      return next
    })
  }

  function remove() {
    if (!page) return
    const next = pages.filter((p) => p.id !== page.id)
    setPages(next)
    setCurrent(next[Math.min(index, next.length - 1)]?.id ?? null)
  }

  const inputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
      <input ref={filesRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void addFiles(e.target.files); e.target.value = '' }} />
    </>
  )
  const addButtons = (
    <>
      <Button variant="primary" onClick={() => cameraRef.current?.click()} disabled={busy}>
        {t.takePhoto}
      </Button>
      <Button onClick={() => filesRef.current?.click()} disabled={busy}>
        {t.addImages}
      </Button>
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
      app="scanner"
      lang={lang}
      onLangChange={setLang}
      actions={
        pages.length > 0 ? (
          <Button variant="ghost" onClick={() => window.confirm(t.newScanConfirm) && (setPages([]), setCurrent(null))}>
            {t.newScan}
          </Button>
        ) : undefined
      }
    >
      {inputs}
      <div className="mx-auto max-w-[1600px] px-4 lg:px-6">
        {pages.length === 0 ? (
          <>
            <section className="grid gap-6 py-10 lg:grid-cols-12 lg:py-14">
              <div className="lg:col-span-7">
                <h1 className="text-3xl leading-tight font-bold lg:text-4xl">{t.emptyTitle}</h1>
                <p className="mt-3 max-w-prose">{t.emptyText}</p>
                <div className="mt-6 flex flex-wrap gap-2">{addButtons}</div>
                {busy && <p className="mt-3 text-sm text-muted">{t.working}</p>}
                {note && <p className="mt-3 text-sm text-accent">{note}</p>}
              </div>
              <ol className="self-end border-l border-ink pl-5 text-sm lg:col-span-5">
                {t.tips.map((tip, i) => (
                  <li key={i} className="flex gap-3 py-1.5">
                    <span className="root-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ol>
            </section>
            {why}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-grid py-3">
              {addButtons}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <span className="root-label">{t.format}</span>
                <Segmented<PageFormat>
                  label={t.format}
                  size="sm"
                  value={format}
                  onChange={setFormat}
                  options={[
                    { value: 'a4', label: t.formatA4 },
                    { value: 'photo', label: t.formatPhoto },
                  ]}
                />
                <Button variant="primary" onClick={downloadPdf} disabled={busy}>
                  {busy ? t.working : `${t.downloadPdf} · ${pages.length}`}
                </Button>
              </div>
            </div>

            {/* Page strip */}
            <ol aria-label={t.pages} className="flex gap-2 overflow-x-auto py-3">
              {pages.map((p, i) => (
                <li key={p.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setCurrent(p.id)}
                    aria-current={p.id === current}
                    className={`flex w-20 cursor-pointer flex-col items-center gap-1 border p-1 text-[11px] ${p.id === current ? 'border-accent' : 'border-grid hover:border-ink'}`}
                  >
                    <img src={p.thumb ?? p.srcUrl} alt="" className="h-20 w-full bg-grid object-contain" />
                    <span className="root-mono">{i + 1}</span>
                  </button>
                </li>
              ))}
            </ol>
            {note && <p className="text-sm text-accent">{note}</p>}

            {page && (
              <div className="grid gap-6 pb-8 lg:grid-cols-2">
                <section>
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="root-label">
                      {t.page(index + 1)} · {t.corners}
                    </h2>
                    <p className="text-xs text-muted">{t.cornersHint}</p>
                  </div>
                  <div className="border border-grid-strong bg-grid">
                    <CornerEditor
                      page={page}
                      label={t.page(index + 1)}
                      onQuad={(quad, done) => update(page.id, done ? { quad, result: undefined } : { quad })}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      onClick={() => {
                        const q = detectDocument(page.src)
                        setNote(q ? '' : t.autoFailed)
                        update(page.id, { quad: q ?? FULL_QUAD, result: undefined })
                      }}
                    >
                      {t.auto}
                    </Button>
                    <Button onClick={() => update(page.id, { quad: FULL_QUAD, result: undefined })}>{t.whole}</Button>
                  </div>
                </section>

                <section>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="root-label">{t.result}</h2>
                    <Segmented<Filter>
                      label={t.filter}
                      size="sm"
                      value={page.filter}
                      onChange={(filter) => update(page.id, { filter, result: undefined })}
                      options={FILTERS.map((f) => ({ value: f, label: t.filters[f] }))}
                    />
                  </div>
                  <div className="border border-grid-strong bg-white">
                    {page.result ? <ImgCanvas img={page.result} label={t.result} /> : <p className="p-6 text-sm text-muted">{t.working}</p>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button onClick={() => update(page.id, { rotation: (page.rotation + 90) % 360, result: undefined })}>{t.rotate} ↻</Button>
                    <Button onClick={() => move(-1)} disabled={index === 0} aria-label={t.moveLeft}>
                      ←
                    </Button>
                    <Button onClick={() => move(1)} disabled={index === pages.length - 1} aria-label={t.moveRight}>
                      →
                    </Button>
                    <Button onClick={downloadJpg} disabled={!page.result}>
                      {t.downloadJpg}
                    </Button>
                    <Button variant="danger" onClick={remove}>
                      {t.remove}
                    </Button>
                  </div>
                </section>
              </div>
            )}
            <p className="pb-4 text-xs text-muted">{t.memoryNote}</p>
            {why}
          </>
        )}
      </div>
    </RootShell>
  )
}
