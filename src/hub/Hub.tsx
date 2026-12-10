import { RootShell } from '@root/components/RootShell'
import { ROOT_APPS } from '@root/apps'
import { ROOT_STRINGS } from '@root/i18n'
import { useUiLang } from '@root/useUiLang'
import { useKit } from '@root/kit'
import { SecurityNote } from '@root/components/BackupModal'
import type { RootApp } from '@root/apps'

/** root/ home page: "my toolkit" on top, then the catalogue of tools. */
export function Hub() {
  const [lang, setLang] = useUiLang()
  const s = ROOT_STRINGS[lang]
  const available = ROOT_APPS.filter((a) => a.status === 'available' && a.kind !== 'game')
  const games = ROOT_APPS.filter((a) => a.status === 'available' && a.kind === 'game')
  const planned = ROOT_APPS.filter((a) => a.status === 'planned')
  const kit = useKit()
  const kitApps = kit.kit.map((slug) => ROOT_APPS.find((a) => a.slug === slug)).filter((a): a is RootApp => !!a)
  const label = (a: RootApp) => a.name ?? a.slug

  /** "+ Toolkit" / "In your toolkit · Remove" under each catalogue card. */
  const kitToggle = (a: RootApp) => (
    <div className="flex items-center justify-between gap-2 border-t border-grid px-4 py-2 text-xs">
      {kit.has(a.slug) ? (
        <>
          <span className="text-muted">✓ {s.kitIn}</span>
          <button type="button" className="cursor-pointer text-muted hover:text-accent" onClick={() => kit.remove(a.slug)}>
            {s.kitRemove}
          </button>
        </>
      ) : (
        <button type="button" className="cursor-pointer font-bold hover:text-accent" onClick={() => kit.add(a.slug)}>
          {s.kitAdd}
        </button>
      )}
    </div>
  )

  return (
    <RootShell rootPath="./" lang={lang} onLangChange={setLang}>
      <div className="mx-auto max-w-[1600px] px-4 lg:px-6">
        {/* My toolkit */}
        <section id="kit" className="scroll-mt-16 border-b border-ink py-5">
          <h2 className="root-label mb-3">
            <span aria-hidden="true" className="root-mono mr-2 text-accent">▣</span>
            {s.kitTitle}
          </h2>
          {kitApps.length === 0 ? (
            <p className="max-w-prose text-sm text-muted">{s.kitEmpty}</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {kitApps.map((a, i) => (
                <li key={a.slug} className="flex border border-ink bg-surface">
                  <a href={a.path} className="flex min-w-0 flex-1 flex-col justify-center px-4 py-3 hover:bg-paper hover:text-accent">
                    <span className="root-mono truncate text-base">
                      {a.name ? <span className="font-bold">{a.name}</span> : <>root <span className="text-accent">/</span> <span className="font-bold">{a.slug}</span></>}
                    </span>
                  </a>
                  <div className="flex shrink-0 flex-col border-l border-grid text-xs">
                    <button type="button" className="flex-1 cursor-pointer px-2 hover:text-accent disabled:opacity-25" disabled={i === 0} onClick={() => kit.move(a.slug, -1)} aria-label={`${s.moveEarlier}: ${label(a)}`} title={s.moveEarlier}>
                      ←
                    </button>
                    <button type="button" className="flex-1 cursor-pointer px-2 hover:text-accent disabled:opacity-25" disabled={i === kitApps.length - 1} onClick={() => kit.move(a.slug, 1)} aria-label={`${s.moveLater}: ${label(a)}`} title={s.moveLater}>
                      →
                    </button>
                  </div>
                  <button type="button" className="shrink-0 cursor-pointer border-l border-grid px-3 text-xs text-muted hover:text-accent" onClick={() => kit.remove(a.slug)} aria-label={`${s.kitRemove}: ${label(a)}`} title={s.kitRemove}>
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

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
        <SecurityNote lang={lang} className="max-w-3xl border-b border-ink py-3" />

        {/* Available tools */}
        <section className="py-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="root-label">{s.available}</h3>
            <p className="text-xs text-muted">{s.hubInstallHint}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((a) => (
              <li key={a.slug} className="flex flex-col border border-ink bg-surface">
                <a href={a.path} className="group flex flex-1 flex-col gap-2 p-4 hover:bg-paper">
                  <span className="root-mono text-lg">
                    root <span className="text-accent">/</span> <span className="font-bold">{a.slug}</span>
                  </span>
                  <span className="text-sm text-muted">{a.description[lang]}</span>
                  <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-bold group-hover:text-accent">
                    {s.open} <span aria-hidden="true">→</span>
                  </span>
                </a>
                {kitToggle(a)}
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
                <li key={a.slug} className="flex flex-col border border-ink bg-surface">
                  <a href={a.path} className="group flex flex-1 flex-col gap-2 p-4 hover:bg-paper">
                    <span className="text-lg font-bold">{a.name ?? a.slug}</span>
                    <span className="text-sm text-muted">{a.description[lang]}</span>
                    <span className="mt-auto inline-flex items-center gap-2 pt-2 text-sm font-bold group-hover:text-accent">
                      {s.play} <span aria-hidden="true">→</span>
                    </span>
                  </a>
                  {kitToggle(a)}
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
