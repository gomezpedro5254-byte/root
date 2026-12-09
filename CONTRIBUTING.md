# Contribuire a root/

Grazie! root/ è un collettivo aperto: ogni contributo conta, anche piccolo.
*Deutsch, français, English, español: issues e PR sono benvenute in tutte le lingue dell'interfaccia.*

## Tre modi per partecipare

- **Suggerisci un'idea** — [modulo "Suggerimento"](../../issues/new?template=suggerimento.yml)
- **Chiedi uno strumento** — [modulo "Richiesta di uno strumento"](../../issues/new?template=richiesta-strumento.yml)
- **Candidati per entrare nel gruppo** — [modulo "Candidatura"](../../issues/new?template=candidatura.yml). Non serve programmare: cerchiamo anche design, traduzioni, test e diffusione.

## Le tre regole non negoziabili

Ogni strumento `root / …` deve rispettarle. Una PR che ne viola una non viene accettata.

1. **100% client-side.** Nessun backend, nessuna chiamata di rete con i dati dell'utente, nessun analytics, nessun CDN o font esterno. La CSP di produzione (`connect-src 'none'`) e la CI lo verificano.
2. **I dati sono dell'utente.** Solo `localStorage` (o IndexedDB) con chiavi `root/<app>/…`, sempre con *Esporta*, *Importa* e *Cancella tutto*. Tutto ciò che viene importato si valida campo per campo.
3. **Gratis, senza account, open source.**

## Come iniziare

```bash
git clone <url-del-repo>
cd root
npm ci
npm run dev
```

Prima di aprire una PR:

```bash
npm run typecheck
npm test
npm run build
```

## Tipi di contributo

- **Bug e correzioni** — apri una issue con passi per riprodurre. Per il QR-Bill indica la banca/app che non scansiona.
- **Traduzioni** — i testi sono in `src/root/i18n.ts`, `src/apps/*/uiText.ts` e `docText.ts`. TypeScript segnala le chiavi mancanti.
- **Design** — proponi modifiche al Design System in `src/root/`. Rispettiamo lo *Swiss International Typographic Style*: griglia, contrasto alto, un solo accento rosso `#D52B1E`, niente gradienti, niente ombre pesanti, niente emoji nell'interfaccia.
- **Nuovi strumenti** — vedi sotto.

## Proporre un nuovo strumento `root / [nome-app]`

1. **Apri una issue** "Proposta: root / nome-app" con: problema reale che risolve, chi lo usa, quali abbonamenti o servizi cloud sostituisce, quali dati tratta.
2. Una volta discussa, aggiungi la voce in [`src/root/apps.ts`](src/root/apps.ts) con `status: 'planned'` (comparirà nella roadmap della modale root/).
3. Crea la cartella `src/apps/<nome-app>/` seguendo la struttura di `qr-bill` o `lettere-ch`, poi:
   - una pagina `<cartella>/index.html` (copia `lettere/index.html`) e il suo `public/<cartella>/manifest.webmanifest`;
   - la pagina in `PAGES` dentro `vite.config.ts`;
   - `path: '<cartella>/'` e `status: 'available'` in `src/root/apps.ts` (comparirà nella home).

   Struttura dell'app:
   ```
   src/apps/<nome-app>/
   ├── main.tsx           boot(<NomeApp />, '../')
   ├── <NomeApp>App.tsx   avvolto in <RootShell app="nome-app" …>
   ├── uiText.ts          defineStrings({ it, de, fr, en, es })
   ├── store.ts           storageKey('<nome-app>', …) + parse* per i dati importati
   ├── lib/               logica pura, testabile, senza React
   └── lib/*.test.ts
   ```
4. Usa **solo** i componenti, i token e il motore A4 di `src/root/`. Se ti serve un nuovo componente generico, aggiungilo lì, non dentro l'app.
5. Logica pura in `lib/` con test Vitest. Formati ufficiali (fatture, lettere, moduli) devono citare la specifica nei commenti.

## Stile del codice

- TypeScript `strict`, niente `any`.
- Niente `dangerouslySetInnerHTML`, `eval`, `new Function`, `innerHTML`.
- Nuove dipendenze runtime solo se indispensabili, discusse in una issue, con versione esatta. Preferisci 50 righe tue a una libreria.
- Commenti brevi che spiegano il *perché*.
- Commit chiari: `qr-bill: corregge l'arrotondamento IVA`.

## Sicurezza

Non aprire issue pubbliche per vulnerabilità: segui [SECURITY.md](SECURITY.md).

## Codice di condotta

Rispetto, pazienza, gentilezza. Critica le idee, non le persone. Chi non rispetta queste regole può essere escluso dal progetto.
