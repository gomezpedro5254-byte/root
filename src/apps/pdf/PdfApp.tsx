import { useEffect, useRef, useState, type DragEvent, type PointerEvent as RPointerEvent } from 'react'
import { RootShell } from '@root/components/RootShell'
import { Button, Segmented } from '@root/components/ui'
import { useUiLang } from '@root/useUiLang'
import { downloadBlob } from '@root/storage'
import { baseName, buildPdf, displaySize, EncryptedPdfError, imageToPdf, inspectPdf, rotateStamps, splitToZip, type PageRef, type Source, type Stamp } from './lib/ops'
import { compressPdf, imageFileToEmbeddable, PdfRenderer, textToPng, trimSignature, type CompressLevel } from './lib/raster'
import { UI_TEXT } from './uiText'

type T = (typeof UI_TEXT)['it']

const thumbKey = (p: Pick<PageRef, 'sourceId' | 'index'>) => `${p.sourceId}:${p.index}`

function formatSize(n: number): string {
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`
}

function todayDots(): string {
  const d = new Date()
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

function isPdf(file: File, head: Uint8Array): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name) || new TextDecoder().decode(head.slice(0, 5)) === '%PDF-'
}

// ------------------------------------------------------------------ signature pad

function SignaturePad({ t, onUse, onCancel }: { t: T; onUse: (s: { png: Uint8Array; aspect: number }) => void; onCancel: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<[number, number] | null>(null)
  const pos = (e: RPointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height]
  }
  return (
    <div className="border border-ink bg-surface p-3">
      <p className="mb-2 text-xs text-muted">{t.padHint}</p>
      <canvas
        ref={ref}
        width={900}
        height={300}
        className="block h-auto w-full touch-none border border-dashed border-grid-strong bg-white"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drawing.current = true
          last.current = pos(e)
        }}
        onPointerMove={(e) => {
          if (!drawing.current || !last.current) return
          const ctx = e.currentTarget.getContext('2d')!
          const p = pos(e)
          ctx.strokeStyle = '#111111'
          ctx.lineWidth = 5
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          ctx.moveTo(...last.current)
          ctx.lineTo(...p)
          ctx.stroke()
          last.current = p
        }}
        onPointerUp={() => {
          drawing.current = false
          last.current = null
        }}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={async () => {
            const s = ref.current && (await trimSignature(ref.current))
            if (s) onUse(s)
          }}
        >
          {t.usePad}
        </Button>
        <Button onClick={() => ref.current?.getContext('2d')?.clearRect(0, 0, 900, 300)}>{t.clearPad}</Button>
        <Button variant="ghost" onClick={onCancel}>
          {t.close}
        </Button>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ stamp editor

function StampEditor({
  t,
  page,
  number,
  source,
  renderer,
  lastSignature,
  onSignature,
  onChange,
  onClose,
}: {
  t: T
  page: PageRef
  number: number
  source: Source
  renderer: PdfRenderer
  lastSignature: { png: Uint8Array; aspect: number } | null
  onSignature: (s: { png: Uint8Array; aspect: number }) => void
  onChange: (update: (prev: Stamp[]) => Stamp[]) => void
  onClose: () => void
}) {
  const [img, setImg] = useState<{ url: string; aspect: number } | null>(null)
  const [pad, setPad] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState<string | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const urls = useRef(new Map<string, string>())
  const stamps = page.stamps

  useEffect(() => {
    let live = true
    void renderer.render(source.id, source.bytes, page.index, 1100, page.rotation, 'image/png').then((url) => {
      const im = new Image()
      im.onload = () => live && setImg({ url, aspect: im.naturalWidth / im.naturalHeight })
      im.src = url
    })
    return () => {
      live = false
    }
  }, [renderer, source, page.index, page.rotation])

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])
  const urlFor = (s: Stamp) => {
    let u = urls.current.get(s.id)
    if (!u) {
      u = URL.createObjectURL(new Blob([s.png as Uint8Array<ArrayBuffer>], { type: 'image/png' }))
      urls.current.set(s.id, u)
    }
    return u
  }

  const add = (png: Uint8Array, aspect: number, w: number) => {
    if (!img) return
    const h = (w * img.aspect) / aspect
    const id = crypto.randomUUID()
    // Each new item appears a little lower than the previous one.
    onChange((prev) => [...prev, { id, png, u: Math.min(0.55, 1 - w), v: Math.min(1 - h, 0.62 + prev.length * 0.09), w, h }])
    const s = { id }
    setActive(s.id)
  }

  const setSize = (id: string, w: number) =>
    onChange((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s
        const h = (s.h / s.w) * w
        return { ...s, w, h, u: Math.min(s.u, 1 - w), v: Math.min(s.v, 1 - h) }
      }),
    )

  const frac = (e: RPointerEvent) => {
    const r = boxRef.current!.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const
  }

  const current = stamps.find((s) => s.id === active)

  return (
    <div role="dialog" aria-modal="true" aria-label={t.editorTitle(number)} className="fixed inset-0 z-50 flex flex-col bg-paper">
      <div className="flex items-center justify-between border-b border-ink px-4 py-3">
        <h2 className="text-sm font-bold tracking-wide uppercase">{t.editorTitle(number)}</h2>
        <Button variant="primary" onClick={onClose}>
          {t.done}
        </Button>
      </div>
      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex justify-center">
          {img ? (
            <div
              ref={boxRef}
              className="relative h-fit w-full max-w-[820px] touch-none border border-grid-strong bg-white select-none"
              onPointerMove={(e) => {
                const d = drag.current
                if (!d) return
                const [x, y] = frac(e)
                onChange((prev) =>
                  prev.map((s) =>
                    s.id === d.id ? { ...s, u: Math.min(1 - s.w, Math.max(0, x - d.dx)), v: Math.min(1 - s.h, Math.max(0, y - d.dy)) } : s,
                  ),
                )
              }}
              onPointerUp={() => (drag.current = null)}
            >
              <img src={img.url} alt={t.page(number)} className="block h-auto w-full" draggable={false} />
              {stamps.map((s) => (
                <img
                  key={s.id}
                  src={urlFor(s)}
                  alt=""
                  draggable={false}
                  className={`absolute cursor-move ${s.id === active ? 'outline-2 outline-accent' : 'outline-1 outline-grid-strong outline-dashed'}`}
                  style={{ left: `${s.u * 100}%`, top: `${s.v * 100}%`, width: `${s.w * 100}%`, height: `${s.h * 100}%` }}
                  onPointerDown={(e) => {
                    boxRef.current?.setPointerCapture(e.pointerId)
                    const [x, y] = frac(e)
                    drag.current = { id: s.id, dx: x - s.u, dy: y - s.v }
                    setActive(s.id)
                  }}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">{t.working}</p>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          {pad ? (
            <SignaturePad
              t={t}
              onCancel={() => setPad(false)}
              onUse={(s) => {
                onSignature(s)
                add(s.png, s.aspect, 0.3)
                setPad(false)
              }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <Button variant="primary" onClick={() => setPad(true)} disabled={!img}>
                {t.drawSignature}
              </Button>
              {lastSignature && (
                <button
                  type="button"
                  className="cursor-pointer border border-grid-strong bg-white p-2 hover:border-ink"
                  onClick={() => add(lastSignature.png, lastSignature.aspect, 0.3)}
                  aria-label={t.drawSignature}
                >
                  <img
                    src={URL.createObjectURL(new Blob([lastSignature.png as Uint8Array<ArrayBuffer>], { type: 'image/png' }))}
                    alt=""
                    className="mx-auto h-12 object-contain"
                  />
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label className="root-label" htmlFor="stamp-text">
              {t.addText}
            </label>
            <input id="stamp-text" className="root-input" value={text} maxLength={120} placeholder={t.textPlaceholder} onChange={(e) => setText(e.target.value)} />
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!text.trim() || !img}
                onClick={async () => {
                  const r = await textToPng(text.trim())
                  add(r.png, r.aspect, Math.min(0.6, r.aspect * 0.022))
                  setText('')
                }}
              >
                {t.addText}
              </Button>
              <Button
                disabled={!img}
                onClick={async () => {
                  const r = await textToPng(todayDots())
                  add(r.png, r.aspect, r.aspect * 0.022)
                }}
              >
                {t.addDate}
              </Button>
            </div>
          </div>

          {current && (
            <div className="flex flex-col gap-2 border-t border-grid pt-3">
              <label className="root-label" htmlFor="stamp-size">
                {t.size}
              </label>
              <input
                id="stamp-size"
                type="range"
                min={0.05}
                max={0.9}
                step={0.01}
                value={current.w}
                onChange={(e) => setSize(current.id, Number(e.target.value))}
              />
              <Button variant="danger" onClick={() => onChange((prev) => prev.filter((s) => s.id !== current.id))}>
                {t.deleteStamp}
              </Button>
            </div>
          )}
          <p className="text-xs text-muted">{t.placeHint}</p>
          <p className="text-xs text-muted">{t.signatureNote}</p>
        </aside>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ app

export function PdfApp() {
  const [lang, setLang] = useUiLang()
  const t = UI_TEXT[lang]
  const [sources, setSources] = useState<Source[]>([])
  const [pages, setPages] = useState<PageRef[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [level, setLevel] = useState<CompressLevel>('light')
  const [lastSignature, setLastSignature] = useState<{ png: Uint8Array; aspect: number } | null>(null)
  const [dropping, setDropping] = useState(false)
  const renderer = useRef(new PdfRenderer())
  const fileRef = useRef<HTMLInputElement>(null)
  const dragId = useRef<string | null>(null)

  useEffect(() => () => renderer.current.dispose(), [])

  // Render missing thumbnails, one at a time.
  useEffect(() => {
    const missing = pages.find((p) => !thumbs[thumbKey(p)])
    if (!missing) return
    const src = sources.find((s) => s.id === missing.sourceId)
    if (!src) return
    let live = true
    renderer.current
      .render(src.id, src.bytes, missing.index, 260)
      .then((url) => live && setThumbs((th) => ({ ...th, [thumbKey(missing)]: url })))
      .catch(() => live && setThumbs((th) => ({ ...th, [thumbKey(missing)]: 'error' })))
    return () => {
      live = false
    }
  }, [pages, thumbs, sources])

  const sourceMap = () => new Map(sources.map((s) => [s.id, s]))
  const outName = () => baseName(sources[0]?.name ?? 'documento')
  const selectedPages = pages.filter((p) => selected.has(p.id))

  async function addFiles(files: FileList | File[] | null) {
    if (!files || !files.length) return
    setBusy(t.working)
    setMessage(null)
    const newSources: Source[] = []
    const newPages: PageRef[] = []
    const errors: string[] = []
    for (const file of Array.from(files)) {
      try {
        let bytes: Uint8Array = new Uint8Array(await file.arrayBuffer())
        if (!isPdf(file, bytes)) {
          if (!(file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.name))) throw new Error('unsupported')
          const img = await imageFileToEmbeddable(file)
          bytes = await imageToPdf(img.bytes, img.kind, img)
        }
        const sizes = await inspectPdf(bytes)
        const pageCount = sizes.length
        const src: Source = { id: crypto.randomUUID(), name: file.name, bytes, pageCount, sizes }
        newSources.push(src)
        for (let i = 0; i < pageCount; i++) newPages.push({ id: crypto.randomUUID(), sourceId: src.id, index: i, rotation: 0, stamps: [] })
      } catch (e) {
        errors.push(e instanceof EncryptedPdfError ? t.encrypted(file.name) : t.unreadable(file.name))
      }
    }
    setSources((s) => [...s, ...newSources])
    setPages((p) => [...p, ...newPages])
    setBusy('')
    if (errors.length) setMessage({ ok: false, text: errors.join(' ') })
  }

  const rotate = (ids: string[], delta: number) =>
    setPages((ps) =>
      ps.map((p) => {
        if (!ids.includes(p.id)) return p
        const src = sources.find((x) => x.id === p.sourceId)
        const [W, H] = src ? displaySize(src, p) : [595, 842]
        return { ...p, rotation: (p.rotation + delta + 360) % 360, stamps: rotateStamps(p.stamps, delta, W, H) }
      }),
    )
  const removePages = (ids: string[]) => {
    setPages((ps) => ps.filter((p) => !ids.includes(p.id)))
    setSelected((s) => new Set([...s].filter((id) => !ids.includes(id))))
  }
  const move = (id: string, delta: number) =>
    setPages((ps) => {
      const i = ps.findIndex((p) => p.id === id)
      const j = i + delta
      if (i < 0 || j < 0 || j >= ps.length) return ps
      const next = [...ps]
      ;[next[i], next[j]] = [next[j]!, next[i]!]
      return next
    })
  const moveBefore = (id: string, targetId: string) =>
    setPages((ps) => {
      if (id === targetId) return ps
      const item = ps.find((p) => p.id === id)
      if (!item) return ps
      const rest = ps.filter((p) => p.id !== id)
      const at = rest.findIndex((p) => p.id === targetId)
      rest.splice(at < 0 ? rest.length : at, 0, item)
      return rest
    })

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label)
    setMessage(null)
    try {
      await fn()
    } catch {
      setMessage({ ok: false, text: t.unreadable(outName()) })
    } finally {
      setBusy('')
    }
  }

  const download = (list: PageRef[], suffix = '') =>
    run(t.working, async () => {
      const bytes = await buildPdf(sourceMap(), list, outName())
      downloadBlob(bytes as Uint8Array<ArrayBuffer>, `${outName()}${suffix}.pdf`, 'application/pdf')
    })

  const split = () =>
    run(t.working, async () => {
      const zip = await splitToZip(sourceMap(), selectedPages.length ? selectedPages : pages, outName())
      downloadBlob(zip as Uint8Array<ArrayBuffer>, `${outName()}-pagine.zip`, 'application/zip')
    })

  const compress = () =>
    run(t.working, async () => {
      const full = await buildPdf(sourceMap(), pages, outName())
      const small = await compressPdf(full, level, (a, b) => setBusy(t.progress(a, b)))
      if (small.length >= full.length * 0.95) {
        setMessage({ ok: true, text: t.compressNoGain(formatSize(full.length)) })
        return
      }
      downloadBlob(small as Uint8Array<ArrayBuffer>, `${outName()}-compresso.pdf`, 'application/pdf')
      setMessage({ ok: true, text: t.compressResult(formatSize(full.length), formatSize(small.length)) })
    })

  const editingPage = pages.find((p) => p.id === editing)
  const editingSource = editingPage && sources.find((s) => s.id === editingPage.sourceId)

  const onDrop = (e: DragEvent) => {
    if (!e.dataTransfer.files.length) return
    e.preventDefault()
    setDropping(false)
    void addFiles(e.dataTransfer.files)
  }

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
      app="pdf"
      lang={lang}
      onLangChange={setLang}
      actions={
        pages.length > 0 ? (
          <Button
            variant="ghost"
            onClick={() => {
              if (!window.confirm(t.clearConfirm)) return
              renderer.current.dispose()
              setSources([])
              setPages([])
              setSelected(new Set())
              setThumbs({})
              setMessage(null)
            }}
          >
            {t.clear}
          </Button>
        ) : undefined
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf,image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void addFiles(e.target.files ? Array.from(e.target.files) : null)
          e.target.value = ''
        }}
      />
      <div
        className={`mx-auto max-w-[1600px] px-4 lg:px-6 ${dropping ? 'outline-2 outline-accent outline-dashed' : ''}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setDropping(true)
          }
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={onDrop}
      >
        {pages.length === 0 ? (
          <>
            <section className="grid gap-6 py-10 lg:grid-cols-12 lg:py-14">
              <div className="lg:col-span-6">
                <h1 className="text-3xl leading-tight font-bold lg:text-4xl">{t.emptyTitle}</h1>
                <p className="mt-3 max-w-prose">{t.emptyText}</p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button variant="primary" onClick={() => fileRef.current?.click()} disabled={!!busy}>
                    {busy || t.open}
                  </Button>
                  <span className="text-sm text-muted">{t.dropHere}</span>
                </div>
                {message && <p className={`mt-3 text-sm ${message.ok ? '' : 'text-accent'}`}>{message.text}</p>}
              </div>
              <ul className="border-l border-ink pl-5 text-sm lg:col-span-6">
                {t.tools.map(([name, desc]) => (
                  <li key={name} className="grid grid-cols-[9rem_1fr] gap-3 border-b border-grid py-2 last:border-b-0">
                    <span className="font-bold">{name}</span>
                    <span>{desc}</span>
                  </li>
                ))}
              </ul>
            </section>
            {why}
          </>
        ) : (
          <>
            {/* Toolbar */}
            <div className="sticky top-14 z-10 -mx-4 flex flex-wrap items-center gap-2 border-b border-grid bg-paper px-4 py-3 lg:-mx-6 lg:px-6">
              <Button onClick={() => fileRef.current?.click()} disabled={!!busy}>
                {t.addMore}
              </Button>
              <span className="root-mono text-xs text-muted">
                {t.pagesCount(pages.length)}
                {selected.size > 0 && ` · ${t.selected(selected.size)}`}
              </span>
              <Button variant="ghost" onClick={() => setSelected(selected.size === pages.length ? new Set() : new Set(pages.map((p) => p.id)))}>
                {selected.size === pages.length ? t.selectNone : t.selectAll}
              </Button>
              {selected.size > 0 && (
                <>
                  <Button onClick={() => rotate([...selected], 90)}>{t.rotateSelected} ↻</Button>
                  <Button variant="danger" onClick={() => removePages([...selected])}>
                    {t.removeSelected}
                  </Button>
                </>
              )}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {selected.size > 0 && <Button onClick={() => download(selectedPages, '-estratto')}>{t.extract}</Button>}
                <Button onClick={split} disabled={!!busy}>
                  {t.split}
                </Button>
                <Button variant="primary" onClick={() => download(pages)} disabled={!!busy}>
                  {t.download}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 py-3 text-sm">
              {busy && <span className="font-bold">{busy}</span>}
              {message && <span className={message.ok ? 'font-bold' : 'text-accent'}>{message.text}</span>}
            </div>

            {/* Pages */}
            <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {pages.map((p, i) => {
                const sel = selected.has(p.id)
                const th = thumbs[thumbKey(p)]
                return (
                  <li
                    key={p.id}
                    draggable
                    onDragStart={() => (dragId.current = p.id)}
                    onDragOver={(e) => {
                      if (dragId.current) e.preventDefault()
                    }}
                    onDrop={(e) => {
                      if (!dragId.current) return
                      e.preventDefault()
                      e.stopPropagation()
                      moveBefore(dragId.current, p.id)
                      dragId.current = null
                    }}
                    className={`flex flex-col border bg-surface ${sel ? 'border-accent outline-1 outline-accent' : 'border-grid-strong'}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelected((s) => {
                          const n = new Set(s)
                          if (n.has(p.id)) n.delete(p.id)
                          else n.add(p.id)
                          return n
                        })
                      }
                      aria-pressed={sel}
                      aria-label={t.page(i + 1)}
                      className="relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden bg-grid p-2"
                    >
                      {th && th !== 'error' ? (
                        <img
                          src={th}
                          alt=""
                          className="max-h-full max-w-full bg-white object-contain shadow-sm transition-transform"
                          style={{ transform: `rotate(${p.rotation}deg)` }}
                          draggable={false}
                        />
                      ) : (
                        <span className="text-xs text-muted">{th === 'error' ? '?' : '…'}</span>
                      )}
                      <span className={`absolute top-1 left-1 size-4 border ${sel ? 'border-accent bg-accent' : 'border-ink bg-white'}`} aria-hidden="true" />
                      {p.stamps.length > 0 && (
                        <span className="absolute right-1 bottom-1 bg-ink px-1 text-[10px] text-paper uppercase">{t.signed}</span>
                      )}
                    </button>
                    <div className="flex items-baseline justify-between gap-2 border-t border-grid px-1.5 pt-1">
                      <span className="root-mono text-xs font-bold">{i + 1}</span>
                      <span className="truncate text-[10px] text-muted" title={sources.find((s) => s.id === p.sourceId)?.name}>
                        {sources.find((s) => s.id === p.sourceId)?.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 px-0.5 pb-0.5">
                      {[
                        ['↺', t.rotateLeft, () => rotate([p.id], -90)],
                        ['↻', t.rotateRight, () => rotate([p.id], 90)],
                        ['←', t.moveLeft, () => move(p.id, -1)],
                        ['→', t.moveRight, () => move(p.id, 1)],
                        ['✎', t.sign, () => setEditing(p.id)],
                        ['×', t.remove, () => removePages([p.id])],
                      ].map(([icon, label, fn]) => (
                        <button
                          key={label as string}
                          type="button"
                          title={label as string}
                          aria-label={`${label as string} · ${t.page(i + 1)}`}
                          onClick={fn as () => void}
                          className="h-7 cursor-pointer text-sm hover:bg-grid hover:text-accent"
                        >
                          {icon as string}
                        </button>
                      ))}
                    </div>
                  </li>
                )
              })}
            </ol>

            {/* Compress */}
            <section className="mt-6 flex flex-wrap items-center gap-3 border-t border-grid pt-4">
              <h2 className="root-label">{t.compress}</h2>
              <Segmented<CompressLevel>
                label={t.compress}
                size="sm"
                value={level}
                onChange={setLevel}
                options={[
                  { value: 'light', label: t.compressLight },
                  { value: 'strong', label: t.compressStrong },
                ]}
              />
              <Button onClick={compress} disabled={!!busy}>
                {t.compress}
              </Button>
              <p className="basis-full text-xs text-muted">{t.compressNote}</p>
            </section>

            <p className="py-4 text-xs text-muted">{t.memoryNote}</p>
            {why}
          </>
        )}
      </div>

      {editingPage && editingSource && (
        <StampEditor
          t={t}
          page={editingPage}
          number={pages.indexOf(editingPage) + 1}
          source={editingSource}
          renderer={renderer.current}
          lastSignature={lastSignature}
          onSignature={setLastSignature}
          onChange={(fn) => setPages((ps) => ps.map((p) => (p.id === editingPage.id ? { ...p, stamps: fn(p.stamps) } : p)))}
          onClose={() => setEditing(null)}
        />
      )}
    </RootShell>
  )
}
