import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@root/styles.css'
import { QrBillApp } from './apps/qr-bill/QrBillApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QrBillApp />
  </StrictMode>,
)

// Offline support for the installed app (production only; see src/root/sw-template.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})
  })
}
