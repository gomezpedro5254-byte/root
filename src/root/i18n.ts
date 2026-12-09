import { createContext, useContext } from 'react'

/** Interface languages supported by every root/ app. Default: Italian (Ticino). */
export type UiLang = 'it' | 'de' | 'fr' | 'en' | 'es'
export const UI_LANGS: readonly UiLang[] = ['it', 'de', 'fr', 'en', 'es']

/** A dictionary per language; apps declare their own with `defineStrings`. */
export type Dict<T> = Record<UiLang, T>

export function defineStrings<T>(dict: Dict<T>): Dict<T> {
  return dict
}

export const LangContext = createContext<UiLang>('it')

export function useLang(): UiLang {
  return useContext(LangContext)
}

export function useStrings<T>(dict: Dict<T>): T {
  return dict[useLang()]
}

/** Strings shared by the root/ shell (header, footer, about modal). */
export const ROOT_STRINGS = defineStrings({
  it: {
    support: 'Sostieni root/',
    supportTitle: 'Sostieni root/',
    supportText: 'root/ non ha pubblicità, abbonamenti né investitori. Se questi strumenti ti sono utili, una donazione volontaria ci aiuta a pagare dominio, tempo e nuovi strumenti.',
    supportFree: 'Gli strumenti restano gratuiti per tutti, che tu doni o no.',
    supportLinks: 'Donazioni online',
    supportSoon: 'Stiamo preparando i canali per le donazioni. Nel frattempo puoi aiutarci contribuendo o facendo conoscere root/.',
    supportExternal: 'I link si aprono sul sito della piattaforma: root/ non incorpora né traccia nulla.',
    footer: 'Strumenti locali e gratuiti. Nessun cloud, nessun abbonamento. I tuoi dati non escono mai dal tuo dispositivo.',
    about: 'Cos’è root/',
    aboutTitle: 'root/ — software libero e locale',
    manifesto: [
      'root/ è un collettivo aperto che crea strumenti quotidiani gratuiti e open source.',
      'Tutto funziona nel tuo browser: niente account, niente abbonamenti, niente server che leggono i tuoi dati.',
      'Chiunque può usare, copiare, migliorare o proporre un nuovo strumento.',
    ],
    roadmap: 'Prossimi strumenti',
    available: 'Disponibile',
    planned: 'In programma',
    contribute: 'Partecipa',
    contributeText: 'Siamo aperti a suggerimenti, richieste di nuovi strumenti e a chi vuole entrare nel gruppo: sviluppo, design, traduzioni, test o semplicemente far conoscere root/.',
    repo: 'Codice sorgente',
    suggest: 'Suggerisci un’idea',
    requestTool: 'Chiedi uno strumento',
    join: 'Candidati per entrare',
    participateNote: 'Le proposte si inviano tramite GitHub (serve un account gratuito).',
    close: 'Chiudi',
    language: 'Lingua',
    privacyNote: 'Questa pagina non effettua richieste di rete: puoi verificarlo dagli strumenti per sviluppatori del browser.',
  },
  de: {
    support: 'root/ unterstützen',
    supportTitle: 'root/ unterstützen',
    supportText: 'root/ hat keine Werbung, keine Abos und keine Investoren. Wenn dir diese Werkzeuge helfen, unterstützt uns eine freiwillige Spende bei Domain, Zeit und neuen Werkzeugen.',
    supportFree: 'Die Werkzeuge bleiben für alle kostenlos, ob du spendest oder nicht.',
    supportLinks: 'Online spenden',
    supportSoon: 'Wir richten die Spendenkanäle gerade ein. Bis dahin hilfst du uns, indem du mitmachst oder root/ weiterempfiehlst.',
    supportExternal: 'Die Links öffnen die Seite der Plattform: root/ bettet nichts ein und trackt nichts.',
    footer: 'Lokale, kostenlose Werkzeuge. Keine Cloud, kein Abo. Deine Daten verlassen nie dein Gerät.',
    about: 'Was ist root/',
    aboutTitle: 'root/ — freie, lokale Software',
    manifesto: [
      'root/ ist ein offenes Kollektiv, das kostenlose Open-Source-Werkzeuge für den Alltag baut.',
      'Alles läuft in deinem Browser: keine Konten, keine Abos, keine Server, die deine Daten lesen.',
      'Alle dürfen die Werkzeuge nutzen, kopieren, verbessern oder ein neues vorschlagen.',
    ],
    roadmap: 'Kommende Werkzeuge',
    available: 'Verfügbar',
    planned: 'Geplant',
    contribute: 'Mitmachen',
    contributeText: 'Wir sind offen für Vorschläge, Wünsche nach neuen Werkzeugen und für alle, die Teil der Gruppe werden wollen: Entwicklung, Design, Übersetzung, Testen oder einfach root/ bekannt machen.',
    repo: 'Quellcode',
    suggest: 'Idee vorschlagen',
    requestTool: 'Werkzeug wünschen',
    join: 'Mitglied werden',
    participateNote: 'Vorschläge laufen über GitHub (kostenloses Konto nötig).',
    close: 'Schliessen',
    language: 'Sprache',
    privacyNote: 'Diese Seite stellt keine Netzwerkanfragen: Du kannst es in den Entwicklertools deines Browsers prüfen.',
  },
  fr: {
    support: 'Soutenir root/',
    supportTitle: 'Soutenir root/',
    supportText: 'root/ n’a ni publicité, ni abonnement, ni investisseurs. Si ces outils te sont utiles, un don volontaire nous aide à payer le domaine, le temps et de nouveaux outils.',
    supportFree: 'Les outils restent gratuits pour tous, que tu donnes ou non.',
    supportLinks: 'Dons en ligne',
    supportSoon: 'Nous préparons les canaux de dons. En attendant, tu peux nous aider en contribuant ou en faisant connaître root/.',
    supportExternal: 'Les liens ouvrent le site de la plateforme : root/ n’intègre ni ne traque rien.',
    footer: 'Outils locaux et gratuits. Pas de cloud, pas d’abonnement. Tes données ne quittent jamais ton appareil.',
    about: 'Qu’est-ce que root/',
    aboutTitle: 'root/ — logiciel libre et local',
    manifesto: [
      'root/ est un collectif ouvert qui crée des outils du quotidien gratuits et open source.',
      'Tout fonctionne dans ton navigateur : pas de compte, pas d’abonnement, aucun serveur qui lit tes données.',
      'Chacun peut utiliser, copier, améliorer ou proposer un nouvel outil.',
    ],
    roadmap: 'Prochains outils',
    available: 'Disponible',
    planned: 'Prévu',
    contribute: 'Participer',
    contributeText: 'Nous sommes ouverts aux suggestions, aux demandes de nouveaux outils et à celles et ceux qui veulent rejoindre le groupe : développement, design, traductions, tests ou simplement faire connaître root/.',
    repo: 'Code source',
    suggest: 'Proposer une idée',
    requestTool: 'Demander un outil',
    join: 'Rejoindre le groupe',
    participateNote: 'Les propositions passent par GitHub (compte gratuit requis).',
    close: 'Fermer',
    language: 'Langue',
    privacyNote: 'Cette page n’effectue aucune requête réseau : tu peux le vérifier dans les outils de développement du navigateur.',
  },
  es: {
    support: 'Apoya a root/',
    supportTitle: 'Apoya a root/',
    supportText: 'root/ no tiene publicidad, suscripciones ni inversores. Si estas herramientas te sirven, una donación voluntaria nos ayuda a pagar el dominio, el tiempo y nuevas herramientas.',
    supportFree: 'Las herramientas siguen siendo gratis para todos, dones o no.',
    supportLinks: 'Donar online',
    supportSoon: 'Estamos preparando los canales de donación. Mientras tanto puedes ayudar contribuyendo o difundiendo root/.',
    supportExternal: 'Los enlaces abren la web de la plataforma: root/ no incrusta ni rastrea nada.',
    footer: 'Herramientas locales y gratuitas. Sin nube, sin suscripciones. Tus datos nunca salen de tu dispositivo.',
    about: 'Qué es root/',
    aboutTitle: 'root/ — software libre y local',
    manifesto: [
      'root/ es un colectivo abierto que crea herramientas cotidianas gratuitas y de código abierto.',
      'Todo funciona en tu navegador: sin cuentas, sin suscripciones, sin servidores que lean tus datos.',
      'Cualquiera puede usar, copiar, mejorar o proponer una nueva herramienta.',
    ],
    roadmap: 'Próximas herramientas',
    available: 'Disponible',
    planned: 'Planificada',
    contribute: 'Participa',
    contributeText: 'Estamos abiertos a sugerencias, pedidos de nuevas herramientas y a quien quiera sumarse al grupo: desarrollo, diseño, traducciones, pruebas o simplemente difundir root/.',
    repo: 'Código fuente',
    suggest: 'Sugerir una idea',
    requestTool: 'Pedir una herramienta',
    join: 'Postularse para el grupo',
    participateNote: 'Las propuestas se envían por GitHub (hace falta una cuenta gratuita).',
    close: 'Cerrar',
    language: 'Idioma',
    privacyNote: 'Esta página no hace peticiones de red: puedes comprobarlo en las herramientas de desarrollo del navegador.',
  },
  en: {
    support: 'Support root/',
    supportTitle: 'Support root/',
    supportText: 'root/ has no ads, no subscriptions and no investors. If these tools help you, a voluntary donation helps us pay for the domain, our time and new tools.',
    supportFree: 'The tools stay free for everyone, whether you donate or not.',
    supportLinks: 'Donate online',
    supportSoon: 'We are setting up donation channels. Meanwhile you can help by contributing or spreading the word about root/.',
    supportExternal: 'Links open the platform’s own site: root/ embeds and tracks nothing.',
    footer: 'Local, free tools. No cloud, no subscriptions. Your data never leaves your device.',
    about: 'What is root/',
    aboutTitle: 'root/ — free, local software',
    manifesto: [
      'root/ is an open collective building free, open-source everyday tools.',
      'Everything runs in your browser: no accounts, no subscriptions, no servers reading your data.',
      'Anyone can use, copy, improve or propose a new tool.',
    ],
    roadmap: 'Upcoming tools',
    available: 'Available',
    planned: 'Planned',
    contribute: 'Get involved',
    contributeText: 'We welcome suggestions, requests for new tools and anyone who wants to join the group: development, design, translation, testing or simply spreading the word about root/.',
    repo: 'Source code',
    suggest: 'Suggest an idea',
    requestTool: 'Request a tool',
    join: 'Apply to join',
    participateNote: 'Proposals go through GitHub (free account required).',
    close: 'Close',
    language: 'Language',
    privacyNote: 'This page makes no network requests: you can verify it in your browser’s developer tools.',
  },
})
