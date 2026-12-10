/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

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
  "worker-src 'self'", // only our own service worker (offline support)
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
]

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
        ...Object.keys(bundle),
        ...publicFiles().filter((f) => !f.startsWith('_')), // skip _headers etc.
      ]
        .filter((f) => !f.endsWith('.map'))
        .sort()
      const hash = createHash('sha256')
      for (const f of Object.keys(bundle).sort()) {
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
  plugins: [react(), tailwindcss(), rootSecurityHeaders(), rootServiceWorker()],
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
        advancedChunks: { groups: [{ name: 'vendor-pdfjs', test: /node_modules[\/]pdfjs-dist/ }] },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
