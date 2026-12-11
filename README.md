# root/

**Strumenti locali, gratuiti e open source.** Nessun cloud, nessun abbonamento, nessun account. I tuoi dati non escono mai dal tuo dispositivo.

**→ [root-local.github.io](https://root-local.github.io)**

| Strumento | Cosa fa | Link |
|---|---|---|
| **root / qr-bill** | Preventivi e fatture con Swiss QR-Bill | [/qr-bill/](https://root-local.github.io/qr-bill/) |
| **root / lettere-ch** | Lettere formali svizzere (disdette, affitto, reclami, richieste) in IT / DE / FR / EN | [/lettere/](https://root-local.github.io/lettere/) |
| **root / scanner** | Scanner di documenti con la fotocamera: bordi automatici, raddrizzamento, filtri, PDF | [/scanner/](https://root-local.github.io/scanner/) |
| **root / pdf** | Unire, riordinare, ruotare, separare, firmare e comprimere PDF senza caricarli | [/pdf/](https://root-local.github.io/pdf/) |
| **root / filigrana** | Filigrana sulle copie dei documenti d’identità e copertura dei dati | [/filigrana/](https://root-local.github.io/filigrana/) |
| **root / cv** | Curriculum vitae in PDF e Word, due modelli, 5 lingue | [/cv/](https://root-local.github.io/cv/) |
| **root / fatture-mediche** | Fatture mediche, franchigia, rimborsi della cassa malati e totale per le imposte | [/fatture-mediche/](https://root-local.github.io/fatture-mediche/) |
| **root / cuaderno** | Il quaderno del locale: cassa, spese e fatture (anche da foto o PDF), scorte, fornitori, costi dei prodotti e rapporti | [/cuaderno/](https://root-local.github.io/cuaderno/) |
| **root / agenda** | L’agenda di chi accudisce bambini: giornata, avvisi, note scritte a mano o foto di fogli, ore e incassi in CHF calcolati dall’agenda | [/agenda/](https://root-local.github.io/agenda/) |
| **root / scadenze** | Contratti e termini di disdetta (cassa malati, assicurazioni, affitto, telefono, abbonamenti): avvisi nel calendario e lettera di disdetta pronta in root / lettere-ch | [/scadenze/](https://root-local.github.io/scadenze/) |
| **root / spese** | Le spese di casa: estratto conto della banca (camt.053 o CSV) letto nel browser, categorie automatiche, budget mensile e confronto tra i mesi | [/spese/](https://root-local.github.io/spese/) |

**Giochi per bambini** — senza pubblicità, senza account, senza raccolta di dati:

| Gioco | Cosa fa | Link |
|---|---|---|
| **Mundo Mágico** | Computer giocattolo per bambini dai 4 ai 7 anni: puzzle con le proprie foto, musica, disegno, lettere, orologio e altro; tempo di gioco e PIN per i genitori | [/puzlemagico/](https://root-local.github.io/puzlemagico/) · [repo](https://github.com/root-local/puzlemagico) |

Ogni strumento si installa da solo (pulsante *Installa app*) e funziona anche offline.

**root/** è un collettivo aperto che libera gli strumenti di tutti i giorni da abbonamenti, account obbligatori e raccolta di dati nel cloud.

> **ES —** Herramientas locales, gratuitas y de código abierto. Sin nube, sin suscripciones, sin cuentas. Interfaz en IT / DE / FR / EN / ES.
> **EN —** Local, free, open-source tools. No cloud, no subscriptions, no accounts. UI in IT / DE / FR / EN / ES.

---

## Il manifesto di root/

1. **Locale.** Tutto il calcolo avviene nel browser. Nessun backend, nessuna API, nessun tracciamento.
2. **Gratuito e libero.** Codice aperto (MIT). Chiunque può usarlo, copiarlo e migliorarlo.
3. **Tuo.** I dati restano nel tuo dispositivo. Esporti, importi e cancelli quando vuoi.

## La valigetta e il backup

- **Valigetta:** ognuno sceglie gli strumenti che usa ogni giorno («+ Valigetta» sulla home o dentro ogni strumento) e li ritrova in cima alla home, nell’ordine che vuole.
- **Un’unica app:** installando root/ dalla home si ha una sola icona che apre direttamente la valigetta; i singoli strumenti restano installabili da soli.
- **Backup di tutto:** dal piè di pagina («Backup»), un solo file con valigetta, dati di ogni strumento e allegati, cifrato con password. Si ripristina su un altro dispositivo in pochi secondi.

## root / qr-bill — cosa fa

| | |
|---|---|
| **Preventivo** | Documento A4 con voci, IVA, condizioni e validità. Si converte in fattura QR con un clic. |
| **Fattura + Swiss QR-Bill** | A4 completo con sezione pagamento e ricevuta standard (210 × 105 mm), con o senza scadenza. |
| **Swiss QR Code** | Payload `SPC` / `0200`, 31 elementi, UTF-8, correzione d'errore **M**, croce svizzera 7 × 7 mm, codice 46 × 46 mm. Indirizzi strutturati (tipo `S`). |
| **Validazione** | IBAN CH/LI con checksum, riconoscimento QR-IBAN, riferimento QR (`QRR`, modulo 10 ricorsivo), riferimento creditore ISO 11649 (`SCOR`) o `NON`. |
| **IVA svizzera** | 0 % · 2.6 % · 3.8 % · 8.1 % per voce, riepilogo per aliquota, arrotondamento a 5 centesimi (CHF). |
| **Anteprima esatta** | Anteprima, stampa e PDF usano **lo stesso motore di impaginazione** (in mm, metriche Helvetica): ciò che vedi è ciò che scarichi. |
| **Lingue** | Interfaccia IT / DE / FR / EN / ES (predefinita IT). Documento in IT / DE / FR / EN (le lingue ufficiali del QR-Bill). |
| **Dati locali** | Profilo emittente, bozza e storico in `localStorage`. Backup JSON, importazione validata, cancellazione totale. |
| **Installabile** | Pulsante *Installa app*: si aggiunge alla schermata Home o al Dock e funziona anche offline (service worker senza dipendenze). Su iPhone e Safari mostra i passaggi. |
| **Esempio Ticino** | Una falegnameria fittizia di Caslano con il QR-IBAN di test ufficiale: per provare e scansionare subito. *Non pagare.* |

## root / lettere-ch — cosa fa

- Modelli pronti: disdetta di contratto o abbonamento, disdetta dell'affitto (inquilino), reclamo, richiesta di documenti, lettera libera.
- Lettera in **italiano, tedesco, francese o inglese**: cambiando lingua, il testo non modificato si traduce da solo.
- Impaginazione svizzera: indirizzo nella finestra della busta (C5/C6), luogo e data, oggetto in grassetto, spazio per la firma, allegati, dicitura *Raccomandata*.
- Segnala i campi `[tra parentesi quadre]` ancora da completare.
- Stampa A4, PDF vettoriale e **Word (.docx)** modificabile, generati nel browser senza librerie esterne.

## root / scanner — cosa fa

- Foto dal telefono (fotocamera di sistema, la pagina non accede mai alla fotocamera) o immagini dalla galleria.
- Trova i bordi del foglio, raddrizza la prospettiva, filtri *Migliorato* (toglie le ombre), *Grigi*, *Bianco e nero* (soglia locale).
- Angoli regolabili a mano, rotazione, più pagine, PDF A4 o JPG.
- Le scansioni restano solo in memoria: chiudendo la scheda spariscono.

## root / pdf — cosa fa

- Apre PDF e immagini, mostra le pagine (anteprime con Mozilla pdf.js, senza rete).
- Unire, riordinare (trascinando o con le frecce), ruotare, eliminare, estrarre, una pagina per file (ZIP).
- Firma disegnata, data e testo su qualsiasi pagina, anche ruotata.
- Compressione per scansioni e PDF con foto (se non riduce, non tocca il file).
- I PDF protetti da password vengono segnalati, non aperti.

## root / filigrana — cosa fa

- Foto o PDF di passaporto, carta d’identità o permesso.
- Scritta ripetuta in diagonale «COPIA · solo per … · data», colore, dimensione e intensità regolabili.
- Rettangoli neri per coprire i dati che non servono (numero del documento, firma…).
- Esporta un’immagine nuova (JPG o PDF): le zone nere non si possono togliere e i metadati GPS spariscono.

## root / cv — cosa fa

- Dati personali, foto facoltativa (ritaglio 4:5), profilo, esperienze, formazione, competenze, lingue.
- Due modelli (classico, colonna laterale), titoli in rosso o neri, CV in IT / DE / FR / EN / ES.
- PDF vettoriale, stampa A4 e Word (.docx, foto inclusa), senza filigrane né pagamenti.
- Salvataggio automatico solo in questo browser, backup JSON.

## root / fatture-mediche — cosa fa

- Persone della famiglia, adulti o bambini, con la franchigia scelta per ogni anno.
- Fatture con data, fornitore, importo e chi paga (Tiers garant, Tiers payant, non coperta), foto o PDF allegati.
- Calcolo LAMal: franchigia, poi 10 % fino a 700 CHF (350 per i bambini), in ordine di data; rimborso atteso e ricevuto, quota da pagare alla cassa.
- Promemoria: fatture da pagare, da inviare alla cassa, rimborsi mancanti.
- Totale per la dichiarazione d’imposta; esportazione CSV o ZIP con tutti gli allegati.
- Dati in `localStorage`, allegati in IndexedDB: tutto resta nel browser.

## root / cuaderno — cosa fa

Per pizzerie, bar, take-away e piccoli locali: tutto quello che serve ogni giorno, senza account né abbonamento.

- **Cassa**: chiusura del giorno (tavolo, asporto, contanti), carta/TWINT e contanti attesi in cassa calcolati da soli; giorni mancanti segnalati.
- **Spese e fatture**: da foto o PDF legge fornitore, totale, data, scadenza e numero (Tesseract.js, nel browser); fatture da pagare con le scadenze.
- **Spesa**: scorte (c’è / poco / finito), lista della spesa per fornitore, messaggio d’ordine pronto per WhatsApp, email o telefono.
- **Costi**: costo degli ingredienti di ogni prodotto e peso sul prezzo senza IVA.
- **Rapporti** settimana e mese (IVA 8,1 % / 2,6 %), riassunto da copiare, domande veloci.
- Copia di sicurezza propria (compatibile con le copie dell’app Cuaderno originale) e inclusa nel backup di root/. 5 lingue.
- Le foto non si salvano: si tiene solo il testo letto. Niente dettatura vocale (nei browser manda l’audio a un servizio esterno).

## Avvio rapido

Requisiti: **Node.js 20+** (consigliato 24).

```bash
npm ci            # installa le dipendenze esatte del lockfile (senza script d'installazione)
npm run dev       # http://localhost:5173
npm test          # test del QR-Bill (incluso decodifica del QR generato)
npm run build     # sito statico in dist/
npm run preview   # serve dist/ con la CSP di produzione
```

## Pubblicare gratis

Il risultato di `npm run build` è un sito statico (`dist/`) con percorsi relativi: funziona in qualsiasi sottocartella.

**GitHub Pages** — Il workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) compila, testa e pubblica a ogni push su `main`. Attivalo in *Settings → Pages → Source: GitHub Actions*.

**Cloudflare Pages** — Build command `npm ci --ignore-scripts && npm run build`, output `dist`. Il file [`public/_headers`](public/_headers) aggiunge gli header di sicurezza (CSP, `frame-ancestors`, HSTS…).

Se fai un fork, aggiorna `REPO_URL` in [`src/root/apps.ts`](src/root/apps.ts) con l'indirizzo del tuo repository.

## Sicurezza e privacy

- **Nessuna rete.** La Content-Security-Policy di produzione ha `connect-src 'none'`: il browser stesso impedisce all'app di inviare dati. La CI blocca qualsiasi `fetch`/`XMLHttpRequest`/`WebSocket`/`sendBeacon` nel bundle.
- **Nessun codice di terzi a runtime.** Niente CDN, font esterni, analytics o iframe. Solo file serviti dalla stessa origine.
- **Dipendenze minime e bloccate.** 4 librerie runtime (`react`, `react-dom`, `qrcode`, `pdf-lib` + i suoi font standard), versioni esatte, `ignore-scripts=true`, `npm audit` in CI, Dependabot.
- **GitHub Actions bloccate per SHA**, permessi minimi.
- **Import sicuro.** I backup JSON sono limitati a 2 MB, analizzati come JSON puro e validati campo per campo; nessun HTML viene mai iniettato.

Dettagli e segnalazioni: [SECURITY.md](SECURITY.md).

## Struttura

```
index.html                   home (catalogo degli strumenti)
qr-bill/index.html           pagina di root / qr-bill
lettere/index.html           pagina di root / lettere-ch
public/<app>/manifest.webmanifest   un manifest per app → installazione separata
src/
├── root/                    ← Design System di root/ (condiviso da tutte le app)
│   ├── styles.css           token (colori, font, griglia), classi base, stampa A4
│   ├── i18n.ts              lingue IT/DE/FR/EN/ES e testi comuni
│   ├── apps.ts              registro degli strumenti e roadmap
│   ├── storage.ts           localStorage namespaced, backup, validatori per JSON non fidato
│   ├── boot.tsx             avvio di una pagina + service worker
│   ├── sw-template.js       service worker (offline), generato in build
│   ├── a4/                  motore A4: lista di disegno, metriche, anteprima SVG, PDF, QR
│   └── components/          RootShell, InstallButton, ui (Button, Field, Modal…)
├── hub/                     home page
└── apps/
    ├── qr-bill/             fatture e preventivi (lib/ = logica pura testata)
    ├── lettere-ch/          lettere formali (templates.ts, lib/letter.ts)
    ├── scanner/             scanner (lib/image.ts = visione e filtri, testati)
    ├── pdf/                 strumenti PDF (lib/ops.ts = pdf-lib, lib/raster.ts = pdf.js)
    ├── filigrana/           filigrana (lib/watermark.ts = geometria testata)
    ├── cv/                  curriculum (lib/layout.ts = impaginazione A4, lib/docx.ts = Word)
    ├── fatture-mediche/     fatture mediche (lib/calc.ts = franchigia e 10 %, testati)
    └── cuaderno/            quaderno del locale (lib/calc.ts, lib/parse.ts testati; lib/ocr.ts = Tesseract.js)
```

## Contribuire

root/ è aperto a sviluppatori, designer, traduttori e a chiunque abbia un'idea. Leggi [CONTRIBUTING.md](CONTRIBUTING.md) per iniziare o per proporre un nuovo strumento `root / [nome-app]`.

## Riferimenti

- [Swiss Payment Standards — Implementation Guidelines QR-bill](https://www.six-group.com/en/products-services/banking-services/payment-standardization/standards/qr-bill.html)
- [Style Guide QR-bill](https://www.six-group.com/en/products-services/banking-services/payment-standardization/standards/qr-bill.html)

## Licenza

[MIT](LICENSE) — liberi di usare, modificare e ridistribuire.
