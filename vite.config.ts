/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Connect } from 'vite'

/**
 * Content-Security-Policy estricta, inyectada solo en el build de producción
 * (el servidor de desarrollo necesita websockets para HMR).
 * connect-src 'none' garantiza que la app NO puede enviar datos a ningún servidor.
 */
const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "manifest-src 'self'",
  "worker-src 'self'", // our own service worker (offline) and cuaderno's photo-reading worker
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

function rootSecurityHeaders(): Plugin {
  return {
    name: 'root-security-meta',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<!-- root:csp -->',
        `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      )
    },
  }
}

/**
 * Every page of the site. Each root/ app lives in its own folder with its own
 * manifest, so people install only the tools they want.
 */
const PAGES = [
  { name: 'home', html: 'index.html', url: './' },
  { name: 'qr-bill', html: 'qr-bill/index.html', url: 'qr-bill/' },
  { name: 'lettere', html: 'lettere/index.html', url: 'lettere/' },
  { name: 'scanner', html: 'scanner/index.html', url: 'scanner/' },
  { name: 'pdf', html: 'pdf/index.html', url: 'pdf/' },
  { name: 'filigrana', html: 'filigrana/index.html', url: 'filigrana/' },
  { name: 'cv', html: 'cv/index.html', url: 'cv/' },
  { name: 'fatture-mediche', html: 'fatture-mediche/index.html', url: 'fatture-mediche/' },
  { name: 'cuaderno', html: 'cuaderno/index.html', url: 'cuaderno/' },
  { name: 'agenda', html: 'agenda/index.html', url: 'agenda/' },
  { name: 'scadenze', html: 'scadenze/index.html', url: 'scadenze/' },
  { name: 'spese', html: 'spese/index.html', url: 'spese/' },
]

/**
 * Text recognition for root / cuaderno (Tesseract.js, Apache-2.0): the worker,
 * the WebAssembly cores and the it/de/fr language data are served from our own
 * site under cuaderno/tess/. They are loaded only when someone reads a photo,
 * and are left out of the offline precache (≈ 15 MB).
 */
const TESS_DIR = 'cuaderno/tess/'
const TESS_FILES: Record<string, string> = {
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'LICENSE-tesseract.js.txt': 'node_modules/tesseract.js/LICENSE.md',
  'LICENSE-tesseract.js-core.txt': 'node_modules/tesseract.js-core/LICENSE',
  ...Object.fromEntries(
    ['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((c) => [
      `core/${c}.wasm.js`,
      `node_modules/tesseract.js-core/${c}.wasm.js`,
    ]),
  ),
  ...Object.fromEntries(
    ['ita', 'deu', 'fra'].map((l) => [`lang/${l}.traineddata.gz`, `node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`]),
  ),
}

function tesseractFiles(): Plugin {
  return {
    name: 'root-tesseract-files',
    configureServer(server) {
      const serve: Connect.NextHandleFunction = (req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]!)
        const i = path.indexOf('/' + TESS_DIR)
        const src = i >= 0 ? TESS_FILES[path.slice(i + TESS_DIR.length + 1)] : undefined
        if (!src) return next()
        res.setHeader('Content-Type', src.endsWith('.gz') ? 'application/octet-stream' : 'text/javascript')
        res.end(readFileSync(src))
      }
      server.middlewares.use(serve)
    },
    generateBundle() {
      for (const [name, src] of Object.entries(TESS_FILES)) this.emitFile({ type: 'asset', fileName: TESS_DIR + name, source: readFileSync(src) })
    },
  }
}

/** Lists every file under public/ (copied as-is to dist/). */
function publicFiles(dir = 'public'): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? publicFiles(full) : [relative('public', full).split('\\').join('/')]
  })
}

/**
 * Generates dist/sw.js: a tiny, dependency-free service worker that precaches
 * the app so it opens offline once installed. It only ever touches requests
 * to its own origin; it never talks to any other server.
 */
function rootServiceWorker(): Plugin {
  return {
    name: 'root-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = [
        ...Object.keys(bundle).filter((f) => !f.startsWith(TESS_DIR)),
        ...publicFiles().filter((f) => !f.startsWith('_')), // skip _headers etc.
      ]
        .filter((f) => !f.endsWith('.map'))
        .sort()
      const hash = createHash('sha256')
      for (const f of Object.keys(bundle).filter((k) => !k.startsWith(TESS_DIR)).sort()) {
        const item = bundle[f]!
        hash.update(f).update(item.type === 'chunk' ? item.code : String(item.source))
      }
      for (const f of publicFiles()) hash.update(f).update(readFileSync(join('public', f)))
      const version = hash.digest('hex').slice(0, 12)
      const template = readFileSync('src/root/sw-template.js', 'utf-8')
      const source = template
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify([...PAGES.map((p) => p.url), ...files.filter((f) => f !== 'sw.js' && !f.endsWith('.html'))]))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  // Rutas relativas: funciona igual en GitHub Pages (/repo/) y Cloudflare Pages (/).
  base: './',
  plugins: [react(), tailwindcss(), rootSecurityHeaders(), tesseractFiles(), rootServiceWorker()],
  resolve: {
    alias: { '@root': fileURLToPath(new URL('./src/root', import.meta.url)) },
  },
  build: {
    sourcemap: false,
    // Sin data: URIs inline para scripts; todo como archivo propio bajo 'self'.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: Object.fromEntries(PAGES.map((p) => [p.name, fileURLToPath(new URL(p.html, import.meta.url))])),
      output: {
        // Mozilla pdf.js gets its own clearly named chunk: the CI network guard
        // skips only this vendor file (see SECURITY.md); the CSP still applies.
        // Tesseract.js (main-thread part) likewise: it can load images from URLs,
        // which root / cuaderno never does (it passes canvases).
        advancedChunks: {
          groups: [
            { name: 'vendor-pdfjs', test: /node_modules[\/]pdfjs-dist/ },
            { name: 'vendor-tesseract', test: /node_modules[\/](tesseract\.js|wasm-feature-detect|bmp-js|idb-keyval|is-url|zlibjs|regenerator-runtime)/ },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
