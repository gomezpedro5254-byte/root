import { ROOT_STRINGS, type UiLang } from '../i18n'
import { useKit } from '../kit'

/** In every tool: back to "my toolkit", or add this tool to it. */
export function KitButton({ slug, rootPath, lang }: { slug: string; rootPath: string; lang: UiLang }) {
  const s = ROOT_STRINGS[lang]
  const { has, add } = useKit()
  if (has(slug))
    return (
      <a href={`${rootPath}#kit`} className="root-btn root-btn-secondary" title={s.kitTitle}>
        <span aria-hidden="true" className="root-mono text-accent">▣</span>
        {s.kitBack}
      </a>
    )
  return (
    <button type="button" className="root-btn root-btn-secondary" onClick={() => add(slug)}>
      {s.kitAddHere}
    </button>
  )
}
