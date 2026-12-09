# root / qr-bill

**Preventivi e fatture con Swiss QR-Bill, 100% nel browser.**

**→ Usala ora: [root-local.github.io](https://root-local.github.io)**
Nessun cloud, nessun abbonamento, nessun account. I tuoi dati non escono mai dal tuo dispositivo.

`root / qr-bill` è il primo strumento di **root/**, un collettivo aperto che libera gli strumenti di tutti i giorni da abbonamenti, account obbligatori e raccolta di dati nel cloud.

> **ES —** Presupuestos y facturas con Swiss QR-Bill, 100 % en el navegador. Sin nube, sin suscripciones, sin cuentas. Interfaz en IT / DE / FR / EN / ES.
> **EN —** Quotes and invoices with Swiss QR-Bill, 100% in the browser. No cloud, no subscriptions, no accounts. UI in IT / DE / FR / EN / ES.

---

## Il manifesto di root/

1. **Locale.** Tutto il calcolo avviene nel browser. Nessun backend, nessuna API, nessun tracciamento.
2. **Gratuito e libero.** Codice aperto (MIT). Chiunque può usarlo, copiarlo e migliorarlo.
3. **Tuo.** I dati restano nel tuo dispositivo. Esporti, importi e cancelli quando vuoi.

## Cosa fa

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
src/
├── root/                    ← Design System di root/ (condiviso da tutte le app)
│   ├── styles.css           token (colori, font, griglia), classi base, regole di stampa A4
│   ├── i18n.ts              lingue IT/DE/FR/EN/ES e testi comuni (manifesto, footer)
│   ├── storage.ts           localStorage namespaced, backup, validatori per JSON non fidato
│   ├── apps.ts              registro degli strumenti e roadmap
│   └── components/
│       ├── ui.tsx           Button, TextInput, Select, Segmented, Section, Modal…
│       └── RootShell.tsx    header "root / app", modale root/, footer privacy
└── apps/
    └── qr-bill/
        ├── QrBillApp.tsx    schermata split: modulo + anteprima A4
        ├── store.ts         stato, autosalvataggio, backup/import
        ├── docText.ts       testi del documento (IT/DE/FR/EN, terminologia ufficiale)
        ├── uiText.ts        testi dell'interfaccia (IT/DE/FR/EN/ES)
        ├── sample.ts        dati fittizi Ticino
        ├── components/      ItemsEditor, Preview, PageSvg, DataPanel
        └── lib/
            ├── iban.ts      IBAN, QR-IBAN
            ├── reference.ts QRR (mod 10) e SCOR (ISO 11649)
            ├── payload.ts   payload Swiss QR Code SPC 0200
            ├── validate.ts  regole del QR-Bill
            ├── qr.ts        matrice QR (byte UTF-8, livello M)
            ├── slip.ts      sezione pagamento + ricevuta (mm)
            ├── document.ts  impaginazione A4 multi-pagina
            ├── draw.ts      lista di disegno comune (SVG ⇄ PDF)
            ├── pdf.ts       esportazione PDF vettoriale (pdf-lib)
            └── qrbill.test.ts
```

## Contribuire

root/ è aperto a sviluppatori, designer, traduttori e a chiunque abbia un'idea. Leggi [CONTRIBUTING.md](CONTRIBUTING.md) per iniziare o per proporre un nuovo strumento `root / [nome-app]`.

## Riferimenti

- [Swiss Payment Standards — Implementation Guidelines QR-bill](https://www.six-group.com/en/products-services/banking-services/payment-standardization/standards/qr-bill.html)
- [Style Guide QR-bill](https://www.six-group.com/en/products-services/banking-services/payment-standardization/standards/qr-bill.html)

## Licenza

[MIT](LICENSE) — liberi di usare, modificare e ridistribuire.
