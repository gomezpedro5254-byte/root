import { useRef, useState } from 'react'
import { ROOT_STRINGS, type UiLang } from '../i18n'
import { createBackup, MAX_BACKUP_BYTES, openBackup, readEnvelope, restoreBackup } from '../backup'
import { downloadBlob } from '../storage'
import { Button, Checkbox, Modal } from './ui'

/** One file with all root/ data, encrypted with a password by default. */
export function BackupModal({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: UiLang }) {
  const s = ROOT_STRINGS[lang]
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [plain, setPlain] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Record<string, unknown> | null>(null)
  const [restorePw, setRestorePw] = useState('')

  const close = () => {
    setPw('')
    setPw2('')
    setRestorePw('')
    setPending(null)
    setMsg(null)
    onClose()
  }

  const doExport = async () => {
    if (!plain) {
      if (pw.length < 8) return setMsg({ text: s.passwordShort, error: true })
      if (pw !== pw2) return setMsg({ text: s.passwordMismatch, error: true })
    }
    setBusy(true)
    setMsg({ text: s.working, error: false })
    try {
      const text = await createBackup(plain ? null : pw)
      const d = new Date()
      const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      downloadBlob(text, `root-backup-${stamp}.json`, 'application/json')
      setMsg(null)
      setPw('')
      setPw2('')
    } catch {
      setMsg({ text: s.badFile, error: true })
    } finally {
      setBusy(false)
    }
  }

  const finishRestore = async (env: Record<string, unknown>, password: string) => {
    setBusy(true)
    setMsg({ text: s.working, error: false })
    try {
      const payload = await openBackup(env, password)
      if (!window.confirm(s.restoreConfirm)) return setMsg(null)
      await restoreBackup(payload)
      setMsg({ text: s.restoreOk, error: false })
      setTimeout(() => window.location.reload(), 900)
    } catch (e) {
      setMsg({ text: e instanceof Error && e.message === 'wrong-password' ? s.wrongPassword : s.badFile, error: true })
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setMsg(null)
    setPending(null)
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('bad-file')
      const env = readEnvelope(await file.text())
      if (env.encrypted === true) setPending(env)
      else await finishRestore(env, '')
    } catch {
      setMsg({ text: s.badFile, error: true })
    }
  }

  return (
    <Modal open={open} onClose={close} title={s.backupTitle} closeLabel={s.close}>
      <p className="text-sm">{s.backupIntro}</p>

      <div className="mt-4 space-y-3 border-t border-grid pt-4">
        {!plain && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="root-label mb-1">{s.password}</span>
              <input type="password" className="root-input w-full" value={pw} autoComplete="new-password" onChange={(e) => setPw(e.target.value)} />
            </label>
            <label className="block">
              <span className="root-label mb-1">{s.passwordRepeat}</span>
              <input type="password" className="root-input w-full" value={pw2} autoComplete="new-password" onChange={(e) => setPw2(e.target.value)} />
            </label>
            <p className="text-xs text-muted sm:col-span-2">{s.passwordHint}</p>
          </div>
        )}
        <div>
          <Checkbox label={s.noPassword} checked={plain} onChange={setPlain} />
          {plain && <p className="mt-1 text-xs text-accent">{s.noPasswordWarn}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" disabled={busy} onClick={() => void doExport()}>
            {s.backupExport}
          </Button>
          <Button disabled={busy} onClick={() => fileRef.current?.click()}>
            {s.backupImport}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              void onFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>

        {pending && (
          <form
            className="flex flex-wrap items-end gap-2 border border-ink p-3"
            onSubmit={(e) => {
              e.preventDefault()
              void finishRestore(pending, restorePw)
            }}
          >
            <label className="block flex-1">
              <span className="root-label mb-1">{s.restorePassword}</span>
              <input type="password" className="root-input w-full" value={restorePw} autoComplete="current-password" autoFocus onChange={(e) => setRestorePw(e.target.value)} />
            </label>
            <Button type="submit" variant="primary" disabled={busy || !restorePw}>
              {s.backupImport}
            </Button>
          </form>
        )}

        {msg && <p className={`text-sm ${msg.error ? 'text-accent' : ''}`} role="status">{msg.text}</p>}
      </div>

      <SecurityNote lang={lang} />
    </Modal>
  )
}

export function SecurityNote({ lang, className = 'mt-5 border-t border-grid pt-3' }: { lang: UiLang; className?: string }) {
  const s = ROOT_STRINGS[lang]
  return (
    <div className={`text-xs ${className}`}>
      <p className="font-bold">{s.securityTitle}</p>
      <p className="mt-1 text-muted">{s.securityNote}</p>
    </div>
  )
}
