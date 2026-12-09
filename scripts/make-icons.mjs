// Generates the root/ app icons as PNG with no dependencies (node:zlib only).
// Design: black square, red slash — the "/" of root/.
// Run: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'

const INK = [0x11, 0x11, 0x11]
const RED = [0xd5, 0x2b, 0x1e]

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

/** Slash as a parallelogram in a 32×32 design grid (same as favicon.svg), scaled by `inset`. */
function inSlash(x, y, size, inset) {
  const s = size * inset
  const o = (size - s) / 2
  const u = ((x - o) / s) * 32
  const v = ((y - o) / s) * 32
  if (v < 6 || v > 26) return false
  // edges: from (19,6)-(9,26) on the left and (23,6)-(13,26) on the right
  const t = (v - 6) / 20
  const left = 19 - 10 * t
  const right = 23 - 10 * t
  return u >= left && u <= right
}

function png(size, inset) {
  const ss = 4 // supersampling for smooth edges
  const raw = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let hits = 0
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) if (inSlash(x + (sx + 0.5) / ss, y + (sy + 0.5) / ss, size, inset)) hits++
      const a = hits / (ss * ss)
      const i = y * (size * 3 + 1) + 1 + x * 3
      for (let c = 0; c < 3; c++) raw[i + c] = Math.round(INK[c] * (1 - a) + RED[c] * a)
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

mkdirSync('public/icons', { recursive: true })
const out = [
  ['public/icons/icon-192.png', 192, 1],
  ['public/icons/icon-512.png', 512, 1],
  // Maskable: keep the slash inside the 80% safe zone.
  ['public/icons/icon-maskable-512.png', 512, 0.7],
  ['public/icons/apple-touch-icon.png', 180, 0.85],
]
for (const [file, size, inset] of out) {
  writeFileSync(file, png(size, inset))
  console.log('wrote', file)
}
