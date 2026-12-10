import { enhance, rotate90, type Img } from '../../scanner/lib/image'

/** Browser helpers for note images: resize, "readable sheet", rotate, encode. */

export function loadFile(file: File, max = 1400): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(img.width * s))
      c.height = Math.max(1, Math.round(img.height * s))
      const x = c.getContext('2d')!
      x.fillStyle = '#fff'
      x.fillRect(0, 0, c.width, c.height)
      x.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('bad-image'))
    }
    img.src = url
  })
}

const toImg = (c: HTMLCanvasElement): Img => {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
  return { data: d.data, width: d.width, height: d.height }
}

const toCanvas = (img: Img): HTMLCanvasElement => {
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0)
  return c
}

/** Sheet of paper made readable: shadows removed (root / scanner's filter), grey, darker ink. */
export function readableSheet(c: HTMLCanvasElement): HTMLCanvasElement {
  const out = enhance(toImg(c))
  const d = out.data
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i]! * 77 + d[i + 1]! * 150 + d[i + 2]! * 29) >> 8
    const v = Math.round(255 * Math.pow(g / 255, 1.8))
    d[i] = d[i + 1] = d[i + 2] = v
  }
  return toCanvas(out)
}

export const rotate = (c: HTMLCanvasElement) => toCanvas(rotate90(toImg(c), true))

export function toBlob(c: HTMLCanvasElement, quality = 0.72, max = 1400): Promise<Blob> {
  let src = c
  if (Math.max(c.width, c.height) > max) {
    const s = max / Math.max(c.width, c.height)
    src = document.createElement('canvas')
    src.width = Math.round(c.width * s)
    src.height = Math.round(c.height * s)
    src.getContext('2d')!.drawImage(c, 0, 0, src.width, src.height)
  }
  return new Promise((resolve, reject) => src.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', quality))
}

/** Opens the system picker; with `camera`, phones open the camera directly (the page never accesses it). */
export function pickImage(camera: boolean, onFile: (f: File) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  if (camera) input.setAttribute('capture', 'environment')
  input.onchange = () => {
    const f = input.files?.[0]
    if (f) onFile(f)
  }
  input.click()
}
