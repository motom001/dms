/**
 * Symbole in der Leiste der Werkbank und von Mein Konto (#2198, wie basis-app#415): je Bereich ein Lucide-Symbol aus der
 * Auswahl der Ansichtssymbole (`ansichtsymbol-formen.ts`). Der Name bleibt die Beschriftung; das Symbol hilft beim
 * Wiederfinden. Ein neuer Bereich bekommt hier sein Symbol – ein Test meldet fehlende.
 */
export const WERKBANK_SYMBOLE: Readonly<Record<string, string>> = {
  uebersicht: 'house',
  // Benutzer und Sicherheit
  benutzer: 'users',
  verschluesselung: 'key-round',
  aufbewahrung: 'hourglass',
  stempel: 'stamp',
  // Ablage aufbauen
  typen: 'folder',
  sichten: 'files',
  nummernkreise: 'tags',
  automatisierungen: 'zap',
  ablaufvorlagen: 'clipboard-list',
  rundgaenge: 'map',
  tipps: 'sticky-note',
  pakete: 'boxes',
  demodaten: 'presentation',
  // Datenschutz
  auskuenfte: 'file-user',
  loeschkonzept: 'shredder',
  loeschprotokoll: 'file-clock',
  // Post und Eingänge
  postfaecher: 'mailbox',
  eingangsordner: 'inbox',
  webdav: 'hard-drive',
  texterkennung: 'scan-text',
  woerter: 'book-text',
  // Sichern
  sicherung: 'archive',
  vollexport: 'folder-archive',
  papierkorb: 'recycle',
  // Einstellungen
  betrieb: 'gauge',
  grenzen: 'ruler',
  region: 'globe',
  sprachen: 'languages',
  organisation: 'building-2',
  benutzerregeln: 'user-check',
  benutzerprofile: 'contact',
  anmeldeschutz: 'shield-check',
  designs: 'palette',
  anbindung: 'server',
  // Wartung
  systemzustand: 'activity',
  protokoll: 'scroll-text',
  fehlermeldungen: 'message-circle-question-mark',
  wartung: 'wrench',
  aufgaben: 'list-checks',
};

/** Mein Konto: je Gruppe der linken Leiste. */
export const KONTO_SYMBOLE: Readonly<Record<string, string>> = {
  konto: 'user',
  sicherheit: 'shield-user',
  darstellung: 'palette',
  benachrichtigungen: 'bell',
  abwesenheit: 'luggage',
  'meine-geraete': 'tablet-smartphone',
  schnittstellen: 'plug',
  'meine-daten': 'folder-archive',
  'fehler-melden': 'message-circle-question-mark',
};
