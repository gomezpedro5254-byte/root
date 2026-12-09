# Sicurezza — root/

## Modello di sicurezza

Le app root/ sono **siti statici senza backend**. Non esistono server, database o account da attaccare: il rischio principale è che codice malevolo arrivi nel browser dell'utente e legga i suoi dati locali. Le difese sono:

| Difesa | Dove |
|---|---|
| CSP `default-src 'none'`, `script-src 'self'`, `connect-src 'none'`, `form-action 'none'`, `base-uri 'none'`, `object-src 'none'` | `<meta>` iniettato in build (`vite.config.ts`) + `public/_headers` |
| `frame-ancestors 'none'`, `X-Frame-Options: DENY` (anti-clickjacking), HSTS, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` | `public/_headers` (Cloudflare Pages / Netlify) |
| Service worker proprio (`worker-src 'self'`), generato in build da `src/root/sw-template.js`: gestisce solo richieste GET alla stessa origine per l'uso offline; non vede né salva i dati dell'utente | `vite.config.ts` |
| Nessuna risorsa di terzi a runtime (CDN, font, analytics, iframe) | revisione del codice |
| Testo sempre reso da React (escaping), mai `innerHTML` / `dangerouslySetInnerHTML` | revisione del codice |
| JSON importati: limite 2 MB, `JSON.parse`, validazione e taglio di ogni campo | `src/root/storage.ts`, `src/apps/*/store.ts` |
| Dipendenze esatte, `ignore-scripts=true`, `npm audit`, Dependabot | `.npmrc`, CI |
| GitHub Actions bloccate per SHA, permessi minimi, `persist-credentials: false` | `.github/workflows/` |
| La CI fallisce se il bundle contiene `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon` | `.github/workflows/ci.yml` |

**Limite noto:** GitHub Pages non permette header personalizzati, quindi lì `frame-ancestors` non si applica (la CSP via `<meta>` sì). Per la massima protezione usa Cloudflare Pages.

**Dati nel dispositivo:** `localStorage` non è cifrato. Chi ha accesso al tuo account del computer può leggerlo. Su computer condivisi usa *Cancella tutti i dati locali* al termine.

## Segnalare una vulnerabilità

Non aprire una issue pubblica. Usa **GitHub → Security → Report a vulnerability** (segnalazione privata) nel repository. Rispondiamo entro 7 giorni.
