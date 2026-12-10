// root/ security guard, run in CI after `npm run build`.
// 1. No network API may appear in our own bundles.
// 2. Every page must carry the CSP that forbids network connections.
// Mozilla pdf.js (vendor-pdfjs-*, pdf.worker.min-*) is the only exception to
// check 1: it contains code to download PDFs from URLs, which root/ never uses
// (documents are always passed as bytes) and which the CSP blocks anyway.
// Tesseract.js (vendor-tesseract-*) is the second one: it can load images from
// URLs, which root / cuaderno never does (it passes canvases). Its worker and
// language files live in dist/cuaderno/tess/ and only load files of this site.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const NETWORK = /fetch\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource\(/
const ALLOWED_VENDOR = /^(vendor-pdfjs-[\w-]+\.js|vendor-tesseract-[\w-]+\.js|pdf\.worker\.min-[\w-]+\.mjs)$/
let failed = false

for (const f of readdirSync('dist/assets')) {
  if (!/\.(m?js)$/.test(f) || ALLOWED_VENDOR.test(f)) continue
  const m = readFileSync(join('dist/assets', f), 'utf8').match(NETWORK)
  if (m) {
    console.error(`::error::Network API "${m[0]}" in dist/assets/${f}. root/ apps must stay 100% local.`)
    failed = true
  }
}

const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]))
const pages = walk('dist').filter((f) => f.endsWith('index.html'))
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  if (!/http-equiv="Content-Security-Policy"[^>]*connect-src 'none'/.test(html)) {
    console.error(`::error::${page} has no CSP with connect-src 'none'.`)
    failed = true
  }
}

if (failed) process.exit(1)
console.log(`OK: no network APIs outside pdf.js and Tesseract.js; CSP present on ${pages.length} pages.`)
