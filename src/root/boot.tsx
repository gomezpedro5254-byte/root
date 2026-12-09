import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

/**
 * Starts a root/ page. `rootPath` is the relative path from this page to the
 * site root ('./' for the home page, '../' for an app in a sub-folder); the
 * shared service worker lives there and provides offline support.
 */
export function boot(app: ReactNode, rootPath: './' | '../') {
  createRoot(document.getElementById('root')!).render(<StrictMode>{app}</StrictMode>)

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${rootPath}sw.js`, { scope: rootPath }).catch(() => {})
    })
  }
}
