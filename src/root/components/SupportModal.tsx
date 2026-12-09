import { ROOT_STRINGS, type UiLang } from '../i18n'
import { supportLinks } from '../support'
import { Modal } from './ui'

/** "Support root/": links to donation platforms configured in support.ts. */
export function SupportModal({ open, onClose, lang }: { open: boolean; onClose: () => void; lang: UiLang }) {
  const s = ROOT_STRINGS[lang]
  const links = supportLinks()

  return (
    <Modal open={open} onClose={onClose} title={s.supportTitle} closeLabel={s.close}>
      <p className="text-sm">{s.supportText}</p>
      <p className="mt-2 text-sm font-bold">{s.supportFree}</p>

      {links.length === 0 ? (
        <p className="mt-5 border-l-2 border-accent pl-3 text-sm text-muted">{s.supportSoon}</p>
      ) : (
        <section className="mt-6">
          <h3 className="root-label mb-2">{s.supportLinks}</h3>
          <ul className="border-t border-grid">
            {links.map((l) => (
              <li key={l.href} className="border-b border-grid">
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-baseline justify-between py-2 text-sm hover:text-accent"
                >
                  <span className="font-bold">{l.label}</span>
                  <span className="root-mono text-xs text-muted">{new URL(l.href).host} ↗</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">{s.supportExternal}</p>
        </section>
      )}
    </Modal>
  )
}
