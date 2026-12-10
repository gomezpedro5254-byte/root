import QRCode from 'qrcode'
import { isRecord } from '@root/storage'
import { toB64, fromB64 } from '@root/backup'
import type { Data } from '../types'
import { parseData } from '../store'
import { addDays } from './time'

/**
 * The app's own copy (a .json file with data and note images) and the QR
 * transfer between devices (data only, compressed). Both validated on the way in.
 */

export const FORMAT = 'root/agenda backup'
export const MAX_FILE_BYTES = 60 * 1024 * 1024
const IMG_TYPE = /^image\/(jpeg|png|webp)$/
const ID_RE = /^[\w-]{1,40}$/

export interface BackupImages {
  id: string
  type: string
  data: string // base64
}

export function backupText(d: Data, images: [string, Blob, Uint8Array][]): string {
  const ids = new Set(d.notes.map((n) => n.id))
  const imgs: BackupImages[] = images.filter(([id]) => ids.has(id)).map(([id, b, bytes]) => ({ id, type: b.type, data: toB64(bytes) }))
  return JSON.stringify({ format: FORMAT, version: 1, createdAt: new Date().toISOString(), data: d, images: imgs })
}

/** Throws 'bad-file'. */
export function parseBackup(v: unknown): { data: Data; images: { id: string; blob: Blob }[] } {
  if (!isRecord(v) || v.format !== FORMAT || !isRecord(v.data)) throw new Error('bad-file')
  const data = parseData(v.data)
  const ids = new Set(data.notes.map((n) => n.id))
  const images: { id: string; blob: Blob }[] = []
  for (const x of Array.isArray(v.images) ? v.images.slice(0, 5000) : []) {
    if (!isRecord(x) || typeof x.id !== 'string' || !ID_RE.test(x.id) || !ids.has(x.id)) continue
    if (typeof x.type !== 'string' || !IMG_TYPE.test(x.type) || typeof x.data !== 'string') continue
    try {
      images.push({ id: x.id, blob: new Blob([fromB64(x.data) as BlobPart], { type: x.type }) })
    } catch {
      /* skip broken image */
    }
  }
  return { data, images }
}

/* ---- QR ---- */

const QR_PREFIX = 'RA1:'
/** Largest byte payload of a QR code (version 40, error correction L). */
export const QR_MAX = 2953

/** What travels in a QR: everything but notes, in a full and a shorter version. */
export function qrVariants(d: Data, today: string): { mode: 'full' | 'short'; data: Partial<Data> }[] {
  const cut = addDays(today, -14)
  const days = Object.fromEntries(Object.entries(d.days).filter(([k]) => k >= cut))
  return [
    { mode: 'full', data: { kids: d.kids, days, hours: d.hours, payments: d.payments } },
    { mode: 'short', data: { kids: d.kids, days: Object.fromEntries(Object.entries(days).filter(([k]) => k >= today)), hours: d.hours.filter((h) => !h.paid), payments: d.payments.slice(-5) } },
  ]
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function packQr(data: Partial<Data>): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ app: 'agenda', v: 1, data }))
  return QR_PREFIX + toB64(await pipe(json, new CompressionStream('deflate-raw')))
}

/** Throws 'bad-file'. Returns the validated data (notes are never part of it). */
export async function unpackQr(text: string): Promise<Data> {
  const s = text.trim().replace(/\s+/g, '')
  if (!s.startsWith(QR_PREFIX) || s.length > 20_000) throw new Error('bad-file')
  let v: unknown
  try {
    const bytes = await pipe(fromB64(s.slice(QR_PREFIX.length)), new DecompressionStream('deflate-raw'))
    v = JSON.parse(new TextDecoder().decode(bytes)) as unknown
  } catch {
    throw new Error('bad-file')
  }
  if (!isRecord(v) || v.app !== 'agenda' || !isRecord(v.data)) throw new Error('bad-file')
  return parseData({ ...v.data, notes: [] })
}

export interface QrMatrix {
  size: number
  data: Uint8Array
}

/** null when the text does not fit in one QR code. */
export function qrMatrix(text: string): QrMatrix | null {
  try {
    const qr = QRCode.create([{ data: new TextEncoder().encode(text), mode: 'byte' }], { errorCorrectionLevel: 'L' })
    return { size: qr.modules.size, data: qr.modules.data }
  } catch {
    return null
  }
}
