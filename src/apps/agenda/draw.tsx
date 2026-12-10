import { useEffect, useRef, type MutableRefObject } from 'react'

/**
 * Writing surface for a pen (tablet stylus), a finger or a mouse.
 * - pressure changes the line width;
 * - once a pen has been seen, touches are ignored (the palm resting on the screen);
 * - the eraser removes whole strokes; undo removes the last one.
 */

type Pt = [number, number, number] // x, y (0..1 of the width), pressure
interface Stroke {
  pts: Pt[]
}

export interface DrawApi {
  undo: () => void
  clear: () => void
  canvas: () => HTMLCanvasElement | null
}

const INK = '#111111'

export function Draw({ apiRef, erase, onChange, label }: { apiRef: MutableRefObject<DrawApi | null>; erase: boolean; onChange: (strokes: number) => void; label: string }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const cur = useRef<{ id: number; s: Stroke | null } | null>(null)
  const penSeen = useRef(false)
  const eraseRef = useRef(erase)
  eraseRef.current = erase
  const changed = useRef(onChange)
  changed.current = onChange

  useEffect(() => {
    const c = cv.current!
    const ctx = c.getContext('2d')!

    const lineW = (p: number, w: number) => (w / 900) * (1.2 + 3.2 * p)
    const paint = () => {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.strokeStyle = INK
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      const w = c.width
      for (const s of strokes.current) {
        const p = s.pts
        if (p.length === 1) {
          ctx.beginPath()
          ctx.fillStyle = INK
          ctx.arc(p[0]![0] * w, p[0]![1] * w, lineW(p[0]![2], w) / 1.5, 0, Math.PI * 2)
          ctx.fill()
          continue
        }
        for (let i = 1; i < p.length; i++) {
          ctx.beginPath()
          ctx.lineWidth = lineW((p[i - 1]![2] + p[i]![2]) / 2, w)
          ctx.moveTo(p[i - 1]![0] * w, p[i - 1]![1] * w)
          ctx.lineTo(p[i]![0] * w, p[i]![1] * w)
          ctx.stroke()
        }
      }
    }

    /** Matches the drawing buffer to the size on screen (strokes are stored relative, so nothing is lost). */
    const fit = () => {
      const r = c.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.max(1, Math.round(r.width * dpr))
      const h = Math.max(1, Math.round(r.height * dpr))
      if (w === c.width && h === c.height) return
      c.width = w
      c.height = h
      paint()
    }
    fit()
    const raf = requestAnimationFrame(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(c)

    const at = (e: PointerEvent): Pt => {
      const r = c.getBoundingClientRect()
      const p = e.pointerType === 'pen' ? e.pressure || 0.5 : e.pointerType === 'mouse' ? 0.5 : 0.45
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width, p]
    }
    const eraseAt = (pt: Pt) => {
      const r = 0.02
      const before = strokes.current.length
      strokes.current = strokes.current.filter((s) => !s.pts.some((q) => Math.hypot(q[0] - pt[0], q[1] - pt[1]) < r))
      if (strokes.current.length !== before) {
        paint()
        changed.current(strokes.current.length)
      }
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'pen') penSeen.current = true
      if (e.pointerType === 'touch' && penSeen.current) return // palm
      if (cur.current) return
      e.preventDefault()
      fit()
      c.setPointerCapture(e.pointerId)
      const pt = at(e)
      if (eraseRef.current || e.buttons === 32) {
        cur.current = { id: e.pointerId, s: null }
        eraseAt(pt)
        return
      }
      const s: Stroke = { pts: [pt] }
      strokes.current.push(s)
      cur.current = { id: e.pointerId, s }
      paint()
    }
    const move = (e: PointerEvent) => {
      const k = cur.current
      if (!k || k.id !== e.pointerId) return
      e.preventDefault()
      const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e]
      if (!k.s) {
        for (const ev of evs.length ? evs : [e]) eraseAt(at(ev))
        return
      }
      const w = c.width
      ctx.strokeStyle = INK
      ctx.lineCap = 'round'
      for (const ev of evs.length ? evs : [e]) {
        const pt = at(ev)
        const prev = k.s.pts[k.s.pts.length - 1]!
        k.s.pts.push(pt)
        ctx.beginPath()
        ctx.lineWidth = lineW((prev[2] + pt[2]) / 2, w)
        ctx.moveTo(prev[0] * w, prev[1] * w)
        ctx.lineTo(pt[0] * w, pt[1] * w)
        ctx.stroke()
      }
    }
    const up = (e: PointerEvent) => {
      const k = cur.current
      if (!k || k.id !== e.pointerId) return
      cur.current = null
      if (k.s) {
        paint()
        changed.current(strokes.current.length)
      }
    }

    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)

    apiRef.current = {
      undo: () => {
        strokes.current.pop()
        paint()
        changed.current(strokes.current.length)
      },
      clear: () => {
        strokes.current = []
        paint()
        changed.current(0)
      },
      canvas: () => {
        fit()
        return c
      },
    }

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      c.removeEventListener('pointerdown', down)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up)
      c.removeEventListener('pointercancel', up)
      apiRef.current = null
    }
  }, [apiRef])

  return <canvas ref={cv} aria-label={label} className={`block h-full w-full touch-none border border-grid-strong bg-white ${erase ? 'cursor-cell' : 'cursor-crosshair'}`} />
}
