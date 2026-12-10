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
| La CI (e il deploy) falliscono se il bundle contiene `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, o se una pagina non ha la CSP con `connect-src 'none'` | `scripts/check-no-network.mjs` |
| **Unica eccezione al controllo:** Mozilla pdf.js (`vendor-pdfjs-*.js`, `pdf.worker.min-*.mjs`), usato da root / pdf per le anteprime. Contiene codice per scaricare PDF da URL che root/ non usa mai (i documenti gli arrivano sempre come byte, con WebAssembly disattivato); la CSP `connect-src 'none'` lo blocca comunque | `src/root/pdfjs.ts` |
| **Seconda eccezione:** Tesseract.js (`vendor-tesseract-*.js`), usato da root / cuaderno per leggere il testo di foto e PDF. Worker, motore WebAssembly e lingue (it/de/fr) sono serviti **dallo stesso sito** (`/cuaderno/tess/`), caricati solo quando si legge una foto e tenuti nella cache del service worker; il worker gira con `workerBlobURL: false` (niente blob) e `cacheMethod: 'none'`. La pagina resta con `connect-src 'none'`. Le foto non vengono salvate: si conserva solo il testo letto | `src/apps/cuaderno/lib/ocr.ts`, `vite.config.ts` |
| root / cuaderno salva cassa, spese, scorte, fornitori e prodotti solo in `localStorage`; i link WhatsApp/email per gli ordini si aprono solo quando li tocchi tu. Niente dettatura vocale (la Web Speech API dei browser invia l’audio a servizi esterni) | `src/apps/cuaderno/` |
| root / scanner e root / filigrana usano la fotocamera del telefono tramite il selettore di file del sistema (`capture`): la pagina non riceve mai accesso diretto alla fotocamera (`Permissions-Policy: camera=()` resta attivo) | `src/apps/scanner/`, `src/apps/filigrana/` |
| Scansioni, PDF e documenti d’identità aperti restano solo in memoria (mai salvati in `localStorage`) e spariscono chiudendo la scheda | `src/apps/scanner/`, `src/apps/pdf/`, `src/apps/filigrana/` |
| root / filigrana esporta sempre un’immagine nuova: le zone coperte non sono livelli rimovibili e i metadati EXIF (GPS) dell’originale non vengono copiati | `src/apps/filigrana/FiligranaApp.tsx` |
| root / fatture-mediche salva fatture e persone in `localStorage` e gli allegati (foto/PDF, max 15 MB) in IndexedDB di questo browser; il CSV esportato neutralizza le formule (`=`, `+`, `-`, `@`) | `src/apps/fatture-mediche/` |
| Backup di tutto root/: cifrato di default con password (AES-GCM 256, chiave PBKDF2-SHA256 con 600 000 iterazioni e sale casuale, Web Crypto del browser); in ripristino si accettano solo chiavi `root/` con JSON valido e allegati PDF/immagine con id sicuri, poi ogni strumento rivalida i suoi dati. Senza la password il file non si può aprire né recuperare | `src/root/backup.ts` |
| Valigetta: solo l’elenco degli strumenti scelti, in `localStorage` (`root/settings/kit`) | `src/root/kit.ts` |
| Limite onesto: root/ non può proteggere i dati da un dispositivo compromesso (malware, spyware) o usato da altri; lo diciamo nell’interfaccia | `src/root/components/BackupModal.tsx` |
| root / cv salva il CV (foto inclusa, max 400 KB, solo JPEG validato) solo in `localStorage` di questo browser | `src/apps/cv/store.ts` |

**Cloudflare / Netlify:** `public/_headers` dà a `/cuaderno/tess/*` una CSP propria (`script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'`) perché il worker possa caricare i suoi file dallo stesso sito; su Netlify, che non toglie gli header, va verificato.

**Limite noto:** GitHub Pages non permette header personalizzati, quindi lì `frame-ancestors` non si applica (la CSP via `<meta>` sì). Per la massima protezione usa Cloudflare Pages.

**Dati nel dispositivo:** `localStorage` non è cifrato. Chi ha accesso al tuo account del computer può leggerlo. Su computer condivisi usa *Cancella tutti i dati locali* al termine.

## Segnalare una vulnerabilità

Non aprire una issue pubblica. Usa **GitHub → Security → Report a vulnerability** (segnalazione privata) nel repository. Rispondiamo entro 7 giorni.
