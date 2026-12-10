import { useState, type ReactNode } from 'react'
import { PARTICIPATE, REPO_URL, ROOT_APPS } from '../apps'
import { LangContext, ROOT_STRINGS, UI_LANGS, type UiLang } from '../i18n'
import { Button, Modal, Segmented } from './ui'
import { SupportModal } from './SupportModal'
import { InstallButton } from './InstallButton'
import { KitButton } from './KitButton'
import { BackupModal, SecurityNote } from './BackupModal'
import { supportLinks } from '../support'

/** Donations are shown only once at least one platform link is configured. */
const HAS_SUPPORT = supportLinks().length > 0

/**
 * Shared chrome for every root/ page: header "root / <app>", language switch,
 * "root/" about modal and the privacy footer.
 * `app` is omitted on the home page; `rootPath` points back to the home page.
 */
export function RootShell({
  app,
  rootPath = '../',
  lang,
  onLangChange,
  actions,
  children,
}: {
  app?: string
  rootPath?: './' | '../'
  lang: UiLang
  onLangChange: (l: UiLang) => void
  actions?: ReactNode
  children: ReactNode
}) {
  const s = ROOT_STRINGS[lang]
  const [aboutOpen, setAboutOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [backupOpen, setBackupOpen] = useState(false)
  const inRegistry = !!app && ROOT_APPS.some((a) => a.slug === app && a.status === 'available')

  return (
    <LangContext.Provider value={lang}>
      <div className="flex min-h-dvh flex-col">
        <header className="root-no-print sticky top-0 z-20 border-b border-ink bg-paper/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 lg:px-6">
            <h1 className="flex items-baseline gap-1.5 text-lg leading-none font-bold tracking-tight">
              <a href={rootPath} className="text-ink hover:text-accent" title={s.home}>
                root
              </a>
              <span className="text-accent">/</span>
              {app && <span>{app}</span>}
            </h1>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {actions}
              {inRegistry && <KitButton slug={app!} rootPath={rootPath} lang={lang} />}
              <InstallButton lang={lang} />
              <Button variant="ghost" onClick={() => setAboutOpen(true)} className="root-mono">
                root/
              </Button>
              <Segmented
                size="sm"
                label={s.language}
                value={lang}
                onChange={onLangChange}
                options={UI_LANGS.map((l) => ({ value: l, label: l.toUpperCase() }))}
              />
            </div>
          </div>
        </header>

        <main className="flex-1">{children}</main>

        <footer className="root-no-print border-t border-ink">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3 text-xs lg:px-6">
            <p>
              <span className="mr-2 inline-block size-2 bg-accent align-middle" aria-hidden="true" />
              {s.footer}
            </p>
            <div className="ml-auto flex flex-wrap items-center gap-x-6 gap-y-1">
            {HAS_SUPPORT && (
              <button
                type="button"
                className="cursor-pointer font-bold text-accent underline-offset-2 hover:underline"
                onClick={() => setSupportOpen(true)}
              >
                {s.support}
              </button>
            )}
            <button type="button" className="cursor-pointer text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => setBackupOpen(true)}>
              {s.backup}
            </button>
            <button type="button" className="cursor-pointer text-muted underline-offset-2 hover:text-ink hover:underline" onClick={() => setAboutOpen(true)}>
              {s.about} · {s.contribute}
            </button>
            </div>
          </div>
        </footer>
      </div>

      <Modal open={aboutOpen} onClose={() => setAboutOpen(false)} title={s.aboutTitle} closeLabel={s.close}>
        <ol className="space-y-2 text-sm">
          {s.manifesto.map((line, i) => (
            <li key={i} className="flex gap-3">
              <span className="root-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        <h3 className="root-label mt-6 mb-2">{s.roadmap}</h3>
        <ul className="border-t border-grid">
          {ROOT_APPS.map((a) => (
            <li key={a.slug} className="flex items-baseline gap-3 border-b border-grid py-2 text-sm">
              {a.path ? (
                <a href={rootPath + a.path} className="root-mono w-40 shrink-0 hover:text-accent">
                  {a.name ? <span className="font-bold underline underline-offset-2">{a.name}</span> : <>root / <span className="font-bold underline underline-offset-2">{a.slug}</span></>}
                </a>
              ) : (
                <span className="root-mono w-40 shrink-0">
                  root / <span className="font-bold">{a.slug}</span>
                </span>
              )}
              <span className="flex-1 text-muted">{a.description[lang]}</span>
              <span className={`text-[11px] font-bold uppercase ${a.status === 'available' ? 'text-accent' : 'text-muted'}`}>
                {a.status === 'available' ? s.available : s.planned}
              </span>
            </li>
          ))}
        </ul>

        <h3 className="root-label mt-6 mb-2">{s.contribute}</h3>
        <p className="text-sm">{s.contributeText}</p>
        <ul className="mt-3 border-t border-grid">
          {(
            [
              ['01', s.suggest, PARTICIPATE.suggest],
              ['02', s.requestTool, PARTICIPATE.requestTool],
              ['03', s.join, PARTICIPATE.join],
            ] as const
          ).map(([n, label, href]) => (
            <li key={n} className="border-b border-grid">
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-baseline gap-3 py-2 text-sm hover:text-accent"
              >
                <span className="root-mono text-xs text-accent">{n}</span>
                <span className="flex-1 font-bold">{label}</span>
                <span aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">{s.participateNote}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="root-btn root-btn-secondary">
            {s.repo} ↗
          </a>
          {HAS_SUPPORT && (
            <Button
              variant="secondary"
              className="border-accent text-accent"
              onClick={() => {
                setAboutOpen(false)
                setSupportOpen(true)
              }}
            >
              {s.support}
            </Button>
          )}
        </div>
        <p className="mt-5 border-t border-grid pt-3 text-xs text-muted">{s.privacyNote}</p>
        <SecurityNote lang={lang} className="mt-3" />
      </Modal>

      <BackupModal open={backupOpen} onClose={() => setBackupOpen(false)} lang={lang} />

      {HAS_SUPPORT && <SupportModal open={supportOpen} onClose={() => setSupportOpen(false)} lang={lang} />}
    </LangContext.Provider>
  )
}
