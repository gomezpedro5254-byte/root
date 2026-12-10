import { createImg, downscale, type Img } from './image'

/** Browser-only helpers: decode photos and encode results. Nothing leaves the page. */

const MAX_SOURCE = 2000

export async function fileToImg(file: Blob): Promise<Img> {
  // imageOrientation applies the phone's EXIF rotation.
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const s = Math.min(1, MAX_SOURCE / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * s))
    const h = Math.max(1, Math.round(bmp.height * s))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('No canvas')
    ctx.drawImage(bmp, 0, 0, w, h)
    const id = ctx.getImageData(0, 0, w, h)
    return { data: id.data, width: w, height: h }
  } finally {
    bmp.close()
  }
}

export function imgToCanvas(img: Img): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  canvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0)
  return canvas
}

export async function imgToJpeg(img: Img, quality = 0.85): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((res) => imgToCanvas(img).toBlob(res, 'image/jpeg', quality))
  if (!blob) throw new Error('Encoding failed')
  return new Uint8Array(await blob.arrayBuffer())
}

export function imgToDataUrl(img: Img, max = 220): string {
  return imgToCanvas(downscale(img, max)).toDataURL('image/jpeg', 0.8)
}

export { createImg }
