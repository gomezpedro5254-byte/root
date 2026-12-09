import { useEffect, useState } from 'react'
import { ROOT_STRINGS, type UiLang } from '../i18n'
import { Button, Modal } from './ui'

/**
 * "Install app" button for every root/ app.
 * - Chrome / Edge / Android: uses the browser's own install prompt.
 * - iPhone / iPad and Safari on macOS: no prompt exists, so we show the steps.
 * - Hidden when already running as an installed app, or when the browser
 *   can't install web apps (e.g. Firefox desktop).
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Mode = 'prompt' | 'ios' | 'mac-safari' | null

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function manualMode(): Mode {
  const ua = navigator.userAgent
  const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
  if (isIos) return 'ios'
  const isSafari = /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Firefox/.test(ua)
  if (isSafari && ua.includes('Macintosh')) return 'mac-safari'
  return null
}

export function InstallButton({ lang }: { lang: UiLang }) {
  const s = ROOT_STRINGS[lang]
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [mode, setMode] = useState<Mode>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (isStandalone()) return
    setMode(manualMode())
    const onPrompt = (e: Event) => {
      e.preventDefault() // keep it for our own button
      setDeferred(e as BeforeInstallPromptEvent)
      setMode('prompt')
    }
    const onInstalled = () => {
      setDeferred(null)
      setMode(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (!mode) return null

  const steps = mode === 'ios' ? s.installIos : mode === 'mac-safari' ? s.installMacSafari : []

  return (
    <>
      <Button
        variant="secondary"
        onClick={async () => {
          if (mode === 'prompt' && deferred) {
            await deferred.prompt()
            const { outcome } = await deferred.userChoice
            if (outcome === 'accepted') setMode(null)
            setDeferred(null)
          } else setOpen(true)
        }}
      >
        <span aria-hidden="true" className="root-mono text-accent">↓</span>
        {s.install}
      </Button>
      {steps.length > 0 && (
        <Modal open={open} onClose={() => setOpen(false)} title={s.installTitle} closeLabel={s.close}>
          <p className="text-sm">{s.installIntro}</p>
          <ol className="mt-4 space-y-2 text-sm">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="root-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-grid pt-3 text-xs text-muted">{s.installPrivacy}</p>
        </Modal>
      )}
    </>
  )
}
