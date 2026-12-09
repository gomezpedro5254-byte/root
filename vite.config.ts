/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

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
  "worker-src 'none'",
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

export default defineConfig({
  // Rutas relativas: funciona igual en GitHub Pages (/repo/) y Cloudflare Pages (/).
  base: './',
  plugins: [react(), tailwindcss(), rootSecurityHeaders()],
  resolve: {
    alias: { '@root': fileURLToPath(new URL('./src/root', import.meta.url)) },
  },
  build: {
    sourcemap: false,
    // Sin data: URIs inline para scripts; todo como archivo propio bajo 'self'.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
