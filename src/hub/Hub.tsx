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
        <section className="grid gap-8 border-b border-ink py-12 lg:grid-cols-12 lg:py-20">
          <h2 className="text-[clamp(4.5rem,14vw,11rem)] leading-[0.85] font-bold tracking-tighter lg:col-span-7">
            root<span className="text-accent">/</span>
          </h2>
          <div className="self-end lg:col-span-5">
            <p className="text-2xl leading-tight font-bold">{s.hubTitle}</p>
            <p className="mt-3 max-w-prose text-base">{s.hubIntro}</p>
          </div>
        </section>

        {/* Manifesto */}
        <ol className="grid border-b border-ink md:grid-cols-3">
          {s.manifesto.map((line, i) => (
            <li key={i} className="flex gap-3 border-grid py-5 text-sm md:border-l md:px-5 md:first:border-l-0 md:first:pl-0">
              <span className="root-mono text-xs text-accent">{String(i + 1).padStart(2, '0')}</span>
              <span>{line}</span>
            </li>
          ))}
        </ol>

        {/* Available tools */}
        <section className="py-10">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="root-label">{s.available}</h3>
            <p className="text-xs text-muted">{s.hubInstallHint}</p>
          </div>
          <ul className="grid gap-px border border-ink bg-ink md:grid-cols-2">
            {available.map((a) => (
              <li key={a.slug} className="bg-surface md:last:odd:col-span-2">
                <a href={a.path} className="group flex h-full flex-col gap-6 p-6 hover:bg-paper lg:p-8">
                  <span className="root-mono text-2xl lg:text-3xl">
                    root <span className="text-accent">/</span> <span className="font-bold">{a.slug}</span>
                  </span>
                  <span className="text-lg">{a.description[lang]}</span>
                  <span className="mt-auto inline-flex items-center gap-2 text-sm font-bold group-hover:text-accent">
                    {s.open} <span aria-hidden="true">→</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* Kids' games */}
        {games.length > 0 && (
          <section className="border-t border-ink py-10">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="root-label">{s.games}</h3>
              <p className="text-xs text-muted">{s.gamesIntro}</p>
            </div>
            <ul className="grid gap-px border border-ink bg-ink md:grid-cols-2">
              {games.map((a) => (
                <li key={a.slug} className="bg-surface md:last:odd:col-span-2">
                  <a href={a.path} className="group flex h-full flex-col gap-6 p-6 hover:bg-paper lg:p-8">
                    <span className="text-2xl font-bold lg:text-3xl">{a.name ?? a.slug}</span>
                    <span className="text-lg">{a.description[lang]}</span>
                    <span className="mt-auto inline-flex items-center gap-2 text-sm font-bold group-hover:text-accent">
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
          <section className="border-t border-ink pt-6 pb-14">
            <h3 className="root-label mb-3">{s.roadmap}</h3>
            <ul className="grid gap-x-8 md:grid-cols-2">
              {planned.map((a) => (
                <li key={a.slug} className="flex items-baseline gap-3 border-b border-grid py-2 text-sm text-muted">
                  <span className="root-mono w-44 shrink-0">root / {a.slug}</span>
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
