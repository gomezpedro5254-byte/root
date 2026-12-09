import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@root/styles.css'
import { QrBillApp } from './apps/qr-bill/QrBillApp'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QrBillApp />
  </StrictMode>,
)
