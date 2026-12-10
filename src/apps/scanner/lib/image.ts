/**
 * Image processing for root / scanner. Pure functions on RGBA buffers
 * (same layout as ImageData), so they run — and are tested — without a browser.
 */

export interface Img {
  data: Uint8ClampedArray
  width: number
  height: number
}

/** Corners as fractions (0..1) of the image: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [[number, number], [number, number], [number, number], [number, number]]

export const FULL_QUAD: Quad = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
]

export function createImg(width: number, height: number): Img {
  return { data: new Uint8ClampedArray(width * height * 4), width, height }
}

export function toGray(img: Img): Uint8Array {
  const g = new Uint8Array(img.width * img.height)
  const d = img.data
  for (let i = 0, p = 0; p < g.length; i += 4, p++) g[p] = (d[i]! * 77 + d[i + 1]! * 150 + d[i + 2]! * 29) >> 8
  return g
}

/** Nearest-neighbour downscale so that the longest side is at most `max` pixels. */
export function downscale(img: Img, max: number): Img {
  const s = Math.min(1, max / Math.max(img.width, img.height))
  if (s === 1) return img
  const w = Math.max(1, Math.round(img.width * s))
  const h = Math.max(1, Math.round(img.height * s))
  const out = createImg(w, h)
  for (let y = 0; y < h; y++) {
    const sy = Math.min(img.height - 1, Math.floor(y / s))
    for (let x = 0; x < w; x++) {
      const sx = Math.min(img.width - 1, Math.floor(x / s))
      const si = (sy * img.width + sx) * 4
      const di = (y * w + x) * 4
      out.data[di] = img.data[si]!
      out.data[di + 1] = img.data[si + 1]!
      out.data[di + 2] = img.data[si + 2]!
      out.data[di + 3] = 255
    }
  }
  return out
}

/** Otsu's threshold on a grey histogram. */
export function otsu(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0)
  for (const v of gray) hist[v]!++
  const total = gray.length
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * hist[i]!
  let sumB = 0
  let wB = 0
  let best = 0
  let threshold = 127
  for (let t = 0; t < 256; t++) {
    wB += hist[t]!
    if (wB === 0) continue
    const wF = total - wB
    if (wF === 0) break
    sumB += t * hist[t]!
    const mB = sumB / wB
    const mF = (sum - sumB) / wF
    const between = wB * wF * (mB - mF) ** 2
    if (between > best) {
      best = between
      threshold = t
    }
  }
  return threshold
}

/**
 * Finds a sheet of paper: the largest bright region (Otsu threshold) and its
 * four extreme points. Works well for a light page on a darker surface.
 * Returns null when no plausible page is found.
 */
export function detectDocument(src: Img): Quad | null {
  const img = downscale(src, 320)
  const { width: w, height: h } = img
  const gray = toGray(img)
  const t = otsu(gray)
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < mask.length; i++) mask[i] = gray[i]! > t ? 1 : 0

  // Largest 4-connected bright component.
  const label = new Int32Array(w * h).fill(-1)
  const stack = new Int32Array(w * h)
  let bestId = -1
  let bestSize = 0
  let id = 0
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || label[start] !== -1) continue
    let sp = 0
    stack[sp++] = start
    label[start] = id
    let size = 0
    while (sp > 0) {
      const p = stack[--sp]!
      size++
      const x = p % w
      const y = (p - x) / w
      const n = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]
      for (const q of n) {
        if (q >= 0 && mask[q] && label[q] === -1) {
          label[q] = id
          stack[sp++] = q
        }
      }
    }
    if (size > bestSize) {
      bestSize = size
      bestId = id
    }
    id++
  }
  const area = bestSize / (w * h)
  if (bestId < 0 || area < 0.12 || area > 0.985) return null

  let tl = [0, 0], tr = [0, 0], br = [0, 0], bl = [0, 0]
  let minSum = Infinity, maxSum = -Infinity, maxDiff = -Infinity, minDiff = Infinity
  for (let p = 0; p < label.length; p++) {
    if (label[p] !== bestId) continue
    const x = p % w
    const y = (p - x) / w
    const s = x + y
    const d = x - y
    if (s < minSum) { minSum = s; tl = [x, y] }
    if (s > maxSum) { maxSum = s; br = [x, y] }
    if (d > maxDiff) { maxDiff = d; tr = [x, y] }
    if (d < minDiff) { minDiff = d; bl = [x, y] }
  }
  const f = (p: number[]): [number, number] => [(p[0]! + 0.5) / w, (p[1]! + 0.5) / h]
  const quad: Quad = [f(tl), f(tr), f(br), f(bl)]
  // Reject degenerate shapes (e.g. a diagonal strip).
  return quadArea(quad) < 0.1 ? null : quad
}

/** Shoelace area of a quad given in fractions. */
export function quadArea(q: Quad): number {
  let a = 0
  for (let i = 0; i < 4; i++) {
    const [x1, y1] = q[i]!
    const [x2, y2] = q[(i + 1) % 4]!
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** Output size (px) of the straightened page for a quad on an image of w×h. */
export function outputSize(q: Quad, w: number, h: number, max = 2200): { width: number; height: number } {
  const px = q.map(([x, y]) => [x * w, y * h] as [number, number]) as Quad
  const width = (dist(px[0], px[1]) + dist(px[3], px[2])) / 2
  const height = (dist(px[0], px[3]) + dist(px[1], px[2])) / 2
  const s = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * s)), height: Math.max(1, Math.round(height * s)) }
}

/** Solves A·x = b (n×n) by Gaussian elimination with partial pivoting. */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length
  const M = A.map((row, i) => [...row, b[i]!])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r
    ;[M[c], M[p]] = [M[p]!, M[c]!]
    const pivot = M[c]![c]!
    if (Math.abs(pivot) < 1e-12) throw new Error('Singular matrix')
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const f = M[r]![c]! / pivot
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!
    }
  }
  return M.map((row, i) => row[n]! / row[i]!)
}

/**
 * Homography H mapping points of `from` to `to` (4 point pairs).
 * Returns the 8 coefficients [a,b,c,d,e,f,g,h] with
 * x' = (a·x + b·y + c) / (g·x + h·y + 1), y' = (d·x + e·y + f) / (g·x + h·y + 1).
 */
export function homography(from: [number, number][], to: [number, number][]): number[] {
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = from[i]!
    const [u, v] = to[i]!
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y])
    b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y])
    b.push(v)
  }
  return solve(A, b)
}

export function applyH(H: number[], x: number, y: number): [number, number] {
  const d = H[6]! * x + H[7]! * y + 1
  return [(H[0]! * x + H[1]! * y + H[2]!) / d, (H[3]! * x + H[4]! * y + H[5]!) / d]
}

/** Straightens the quad of `src` into a flat outW×outH image (bilinear sampling). */
export function warp(src: Img, q: Quad, outW: number, outH: number): Img {
  const srcPts = q.map(([x, y]) => [x * (src.width - 1), y * (src.height - 1)] as [number, number])
  const dstPts: [number, number][] = [
    [0, 0],
    [outW - 1, 0],
    [outW - 1, outH - 1],
    [0, outH - 1],
  ]
  const H = homography(dstPts, srcPts)
  const out = createImg(outW, outH)
  const sd = src.data
  const sw = src.width
  const maxX = src.width - 1
  const maxY = src.height - 1
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const d = H[6]! * x + H[7]! * y + 1
      let u = (H[0]! * x + H[1]! * y + H[2]!) / d
      let v = (H[3]! * x + H[4]! * y + H[5]!) / d
      u = u < 0 ? 0 : u > maxX ? maxX : u
      v = v < 0 ? 0 : v > maxY ? maxY : v
      const x0 = Math.floor(u)
      const y0 = Math.floor(v)
      const x1 = Math.min(x0 + 1, maxX)
      const y1 = Math.min(y0 + 1, maxY)
      const fx = u - x0
      const fy = v - y0
      const i00 = (y0 * sw + x0) * 4
      const i10 = (y0 * sw + x1) * 4
      const i01 = (y1 * sw + x0) * 4
      const i11 = (y1 * sw + x1) * 4
      const o = (y * outW + x) * 4
      for (let c = 0; c < 3; c++) {
        const top = sd[i00 + c]! + (sd[i10 + c]! - sd[i00 + c]!) * fx
        const bot = sd[i01 + c]! + (sd[i11 + c]! - sd[i01 + c]!) * fx
        out.data[o + c] = top + (bot - top) * fy
      }
      out.data[o + 3] = 255
    }
  }
  return out
}

export function rotate90(img: Img, clockwise = true): Img {
  const { width: w, height: h } = img
  const out = createImg(h, w)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [nx, ny] = clockwise ? [h - 1 - y, x] : [y, w - 1 - x]
      const si = (y * w + x) * 4
      const di = (ny * h + nx) * 4
      out.data[di] = img.data[si]!
      out.data[di + 1] = img.data[si + 1]!
      out.data[di + 2] = img.data[si + 2]!
      out.data[di + 3] = 255
    }
  return out
}

export type Filter = 'color' | 'enhanced' | 'gray' | 'bw'

/** Value at the given percentile of a channel histogram. */
function percentile(hist: number[], total: number, p: number): number {
  let acc = 0
  for (let i = 0; i < 256; i++) {
    acc += hist[i]!
    if (acc >= total * p) return i
  }
  return 255
}

/**
 * Estimates the paper brightness at every pixel: on a small copy, a max filter
 * removes the ink, a box blur smooths, and the result is sampled back up.
 */
export function paperLevel(img: Img): (x: number, y: number) => number {
  const small = downscale(img, 96)
  const { width: w, height: h } = small
  let g = toGray(small)
  const at = (a: Uint8Array, x: number, y: number) => a[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!
  for (let pass = 0; pass < 2; pass++) {
    const m = new Uint8Array(w * h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v = Math.max(v, at(g, x + dx, y + dy))
        m[y * w + x] = v
      }
    g = m
  }
  const b = new Float32Array(w * h)
  const r = 2
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let sum = 0
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) sum += at(g, x + dx, y + dy)
      b[y * w + x] = sum / ((2 * r + 1) * (2 * r + 1))
    }
  const sx = (w - 1) / Math.max(1, img.width - 1)
  const sy = (h - 1) / Math.max(1, img.height - 1)
  return (x, y) => {
    const fx = x * sx
    const fy = y * sy
    const x0 = Math.floor(fx)
    const y0 = Math.floor(fy)
    const x1 = Math.min(w - 1, x0 + 1)
    const y1 = Math.min(h - 1, y0 + 1)
    const tx = fx - x0
    const ty = fy - y0
    const top = b[y0 * w + x0]! + (b[y0 * w + x1]! - b[y0 * w + x0]!) * tx
    const bot = b[y1 * w + x0]! + (b[y1 * w + x1]! - b[y1 * w + x0]!) * tx
    return Math.max(16, top + (bot - top) * ty)
  }
}

/**
 * "Enhanced": evens out shadows and uneven light (paper becomes white),
 * then stretches contrast so ink is dark. Colours are kept.
 */
export function enhance(img: Img): Img {
  const level = paperLevel(img)
  const flat = createImg(img.width, img.height)
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) {
      const k = 248 / level(x, y)
      const i = (y * img.width + x) * 4
      flat.data[i] = img.data[i]! * k
      flat.data[i + 1] = img.data[i + 1]! * k
      flat.data[i + 2] = img.data[i + 2]! * k
      flat.data[i + 3] = 255
    }
  const n = img.width * img.height
  const out = createImg(img.width, img.height)
  const lut: Uint8Array[] = []
  for (let c = 0; c < 3; c++) {
    const hist = new Array<number>(256).fill(0)
    for (let i = c; i < flat.data.length; i += 4) hist[flat.data[i]!]!++
    const lo = Math.min(percentile(hist, n, 0.005), 90)
    const hi = Math.max(lo + 1, Math.min(250, percentile(hist, n, 0.9)))
    const t = new Uint8Array(256)
    for (let v = 0; v < 256; v++) t[v] = Math.max(0, Math.min(255, Math.round(((v - lo) * 255) / (hi - lo))))
    lut.push(t)
  }
  for (let i = 0; i < flat.data.length; i += 4) {
    out.data[i] = lut[0]![flat.data[i]!]!
    out.data[i + 1] = lut[1]![flat.data[i + 1]!]!
    out.data[i + 2] = lut[2]![flat.data[i + 2]!]!
    out.data[i + 3] = 255
  }
  return out
}

export function grayscale(img: Img): Img {
  const g = toGray(enhance(img))
  const out = createImg(img.width, img.height)
  for (let p = 0, i = 0; p < g.length; p++, i += 4) {
    out.data[i] = out.data[i + 1] = out.data[i + 2] = g[p]!
    out.data[i + 3] = 255
  }
  return out
}

/** Black & white with a local (Bradley) threshold: handles shadows and uneven light. */
export function blackWhite(img: Img): Img {
  const { width: w, height: h } = img
  const g = toGray(img)
  const integral = new Float64Array((w + 1) * (h + 1))
  for (let y = 1; y <= h; y++) {
    let row = 0
    for (let x = 1; x <= w; x++) {
      row += g[(y - 1) * w + (x - 1)]!
      integral[y * (w + 1) + x] = integral[(y - 1) * (w + 1) + x]! + row
    }
  }
  const r = Math.max(4, Math.round(Math.max(w, h) / 32))
  const out = createImg(w, h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r)
    const y1 = Math.min(h, y + r + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r)
      const x1 = Math.min(w, x + r + 1)
      const count = (x1 - x0) * (y1 - y0)
      const sum =
        integral[y1 * (w + 1) + x1]! - integral[y0 * (w + 1) + x1]! - integral[y1 * (w + 1) + x0]! + integral[y0 * (w + 1) + x0]!
      const v = g[y * w + x]! * count < sum * 0.88 ? 0 : 255
      const i = (y * w + x) * 4
      out.data[i] = out.data[i + 1] = out.data[i + 2] = v
      out.data[i + 3] = 255
    }
  }
  return out
}

export function applyFilter(img: Img, f: Filter): Img {
  return f === 'enhanced' ? enhance(img) : f === 'gray' ? grayscale(img) : f === 'bw' ? blackWhite(img) : img
}

/** Full pipeline for one page: straighten, rotate (quarter turns), filter. */
export function processPage(src: Img, q: Quad, rotation: number, filter: Filter, max = 2200): Img {
  const { width, height } = outputSize(q, src.width, src.height, max)
  let img = warp(src, q, width, height)
  for (let i = 0; i < ((rotation / 90) % 4 + 4) % 4; i++) img = rotate90(img)
  return applyFilter(img, filter)
}
