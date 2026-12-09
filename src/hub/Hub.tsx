import { RootShell } from '@root/components/RootShell'
import { ROOT_APPS } from '@root/apps'
import { ROOT_STRINGS } from '@root/i18n'
import { useUiLang } from '@root/useUiLang'

/** root/ home page: the catalogue of tools. Each one is installed on its own. */
export function Hub() {
  const [lang, setLang] = useUiLang()
  const s = ROOT_STRINGS[lang]
  const available = ROOT_APPS.filter((a) => a.status === 'available' && a.kind !== 'game')
  const games = ROOT_APPS.filter((a) => a.status === 'available' && a.kind === 'game')
  const planned = ROOT_APPS.filter((a) => a.status === 'planned')

  return (
    <RootShell rootPath="./" lang={lang} onLangChange={setLang}>
      <div className="mx-auto max-w-[1600px] px-4 lg:px-6">
        {/* Title */}
        <section className="grid gap-6 border-b border-ink py-8 lg:grid-cols-12 lg:py-12">
          <h2 className="text-[clamp(3.5rem,9vw,7rem)] leading-[0.85] font-bold tracking-tighter lg:col-span-7">
            root<span className="text-accent">/</span>
          </h2>
          <div className="self-end lg:col-span-5">
            <p className="text-xl leading-tight font-bold">{s.hubTitle}</p>
            <p className="mt-2 max-w-prose text-sm">{s.hubIntro}</p>
          </div>
        </section>

        {/* Manifesto */}
        <ol className="grid border-b border-ink md:grid-cols-3">
          {s.manifesto.map((line, i) => (
            <li key={i} className="flex gap-3 border-grid py-3 text-xs md:border-l md:px-5 md:first:border-l-0 md:first:pl-0">
              <span className="root-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        {/* Available tools */}
        <section className="py-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="root-label">{s.available}</h3>
            <p className="text-xs text-muted">{s.hubInstallHint}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((a) => (
              <li key={a.slug} className="border border-ink bg-surface">
                <a href={a.path} className="group flex h-full flex-col gap-2 p-4 hover:bg-paper">
                  <span className="root-mono text-lg">
                    root <span className="text-accent">/</span> <span className="font-bold">{a.slug}</span>
                  </span>
                  <span className="text-sm text-muted">{a.description[lang]}</span>
                  <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-bold group-hover:text-accent">
                    {s.open} <span aria-hidden="true">→</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Kids' games */}
        {games.length > 0 && (
          <section className="border-t border-ink py-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="root-label">{s.games}</h3>
              <p className="text-xs text-muted">{s.gamesIntro}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {games.map((a) => (
                <li key={a.slug} className="border border-ink bg-surface">
                  <a href={a.path} className="group flex h-full flex-col gap-2 p-4 hover:bg-paper">
                    <span className="text-lg font-bold">{a.name ?? a.slug}</span>
                    <span className="text-sm text-muted">{a.description[lang]}</span>
                    <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-bold group-hover:text-accent">
                      {s.play} <span aria-hidden="true">→</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Roadmap */}
        {planned.length > 0 && (
          <section className="border-t border-ink pt-5 pb-10">
            <h3 className="root-label mb-3">{s.roadmap}</h3>
            <ul className="grid gap-x-8 md:grid-cols-2">
              {planned.map((a) => (
                <li key={a.slug} className="flex items-baseline gap-3 border-b border-grid py-2 text-sm text-muted">
                  <span className="root-mono w-56 shrink-0 whitespace-nowrap">root / {a.slug}</span>
                  <span className="flex-1">{a.description[lang]}</span>
                  <span className="text-[11px] font-bold uppercase">{s.planned}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </RootShell>
  )
}
