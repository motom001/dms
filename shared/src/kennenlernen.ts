/**
 * Kennenlernen (#2518, #2519): Ablago fragt beim Einstieg ein paar Dinge und richtet danach passend ein. Die Fragen
 * bringt ein Paket als reine Daten mit (`inhalt.kennenlernen`, meist `inhalt/kennenlernen.yaml`) – je Land und Nutzung
 * eines, z. B. zu Hause in Deutschland. Das Gespräch führt Ablago.
 *
 * Diese Datei kennt die Form der Angaben. Welche Seiten gerade dran sind, steht in kennenlernen-ablauf.ts, was aus den
 * Antworten folgt, in kennenlernen-folgen.ts, die Prüfung beim Installieren in kennenlernen-pruefen.ts. Server und
 * Oberfläche teilen alles.
 */

/** Ab dieser Version kennt Ablago `inhalt.kennenlernen`; ältere übergehen die Angabe still. */
export const DMS_KENNENLERNEN_AB = '0.357.0';

/** Texte in weiteren Sprachen, je Sprache dieselben Namen wie am Eintrag selbst. */
export type Uebersetzung = Record<string, Record<string, string>>;

/** Gilt nur, wenn eine frühere Antwort dazu passt. Mehrere Bedingungen gelten zusammen (und). */
export type Bedingung = { frage: string } & (
  | { eine_von: string[] }
  | { keine_von: string[] }
  /** Zahl mindestens so groß; bei „haushalt“ zählen die genannten Menschen, mit `art` nur Kinder oder Erwachsene, bei „liste“ und „personen“ die Einträge. */
  | { ab: number; art?: MenschArt }
  /** Etwas eingetragen. */
  | { gefuellt: true }
  /** „personen“: Kümmert sich jemand anderes? `false` gilt auch, solange nichts gewählt ist. */
  | { andere: boolean }
);

/**
 * Wert eines Felds: fest oder mit Platzhaltern – oder ein Verweis: auf eine weitere Mappe, die dabei entsteht, auf einen
 * Menschen (`person`: wen die Seite betrifft, sonst der Schlüssel einer Frage), auf alle Gewählten einer Frage
 * (`personen`, für Felder mit mehreren Verweisen) oder auf eine Vorgabe (`paket:schluessel`). `konto` (#2629) trägt statt
 * der Mappe des Menschen seinen Benutzer ein, für Felder wie „Verantwortlich“; ohne Benutzer bleibt das Feld leer.
 */
export type WertAngabe =
  string | number | boolean | { mappe: MappenAngabe } | { person: string } | { personen: string } | { konto: string } | { vorgabe: string };

/** Eine Mappe, die Ablago anlegen kann. */
export interface MappenAngabe {
  typ: string;
  /** Wie sie im Vorschlag heißt (die Reihenfolge der Werte geht beim Speichern verloren). */
  name: string;
  /** Angaben mit derselben Kennung ergänzen eine Mappe: erst „Auto“, im Thema dann Name und Kennzeichen. */
  kennung?: string;
  /** Diese Felder entscheiden, ob es die Mappe schon gibt; sonst alle Werte. */
  gleich?: string[];
  werte: Record<string, WertAngabe>;
}

/** Wohin ein nächster Schritt führt: Bereiche der Werkbank, die ein Paket mit `wohin` nennen darf (#2589). */
export const WOHIN = ['postfaecher'] as const;
export type Wohin = (typeof WOHIN)[number];

/** Was aus einer Antwort folgt. In Texten und Werten stehen `{wert}`, `{person}` und `{schluessel}` einer Frage. */
export type Folge = { wenn?: Bedingung[]; beschriftungen?: Uebersetzung } & (
  | { paket: string }
  | { mappe: MappenAngabe }
  /** Papier, das noch fehlt („Fehlt noch“). `zu` (#2657): Kennung der Mappe, zu der es gehört; sonst die daneben. */
  | { fehlt: string; zu?: string }
  /** Nächster Schritt („Als Nächstes“), mit `wohin` samt Knopf dorthin. */
  | { naechstes: string; wohin?: Wohin }
  | { notiz: string }
);

/** Was die Szene auf den Tisch stellt, wenn von etwas die Rede ist (`bild` an einer Antwort). */
export const BILDER = [
  'auto',
  'becher',
  'blume',
  'hammer',
  'haus',
  'helme',
  'karten',
  'karton',
  'koffer',
  'lupe',
  'rad',
  'rechner',
  'schild',
  'schluessel',
  'stapel',
  'tasse',
  'uhr',
] as const;
export type BildName = (typeof BILDER)[number];

/**
 * liste: freie Zeilen, eine je Sache. personen: Menschen aus dem Haushalt. zeilen: je Eintrag aus anderen Fragen, wer sich
 * kümmert, dazu Anbieter und Nummer.
 */
export type FrageArt = 'auswahl' | 'eingabe' | 'zahl' | 'haushalt' | 'datum' | 'liste' | 'personen' | 'zeilen';

export interface AntwortAngabe {
  schluessel: string;
  text: string;
  /** Kurze Erwiderung der Figur. */
  sagt?: string;
  /** Gegenstand, der in der Szene auf den Tisch kommt. */
  bild?: BildName;
  /** Schließt alle anderen Antworten aus („Nichts davon“). */
  allein?: boolean;
  wenn?: Bedingung[];
  folgt?: Folge[];
  beschriftungen?: Uebersetzung;
}

export interface FrageAngabe {
  schluessel: string;
  art: FrageArt;
  /** Zwischenfrage bzw. Name des Felds; bei der ersten Frage einer Seite genügt der Titel der Seite. */
  text?: string;
  beispiel?: string;
  hinweis?: string;
  /** Wort vor der Antwort auf dem Spickzettel („Kindergeld: Ja“). */
  kurz?: string;
  /** Steht nicht auf dem Spickzettel, weil es ohne die anderen Antworten nichts sagt (Ort, Telefon). */
  still?: boolean;
  /** Eingabe, Datum: Dafür muss man oft nachsehen, deshalb steht „Weiß ich gerade nicht“ am Feld (#2620). */
  nachsehen?: boolean;
  /** Eingabe: Hier bestätigt die Person ihren Vor- bzw. Nachnamen (#2625); vorbelegt mit dem Namen ihres Kontos. */
  ich?: 'vorname' | 'nachname';
  /** Eingabe: steht neben dem vorigen Feld bzw. ist nur so breit wie eine Hausnummer. */
  neben?: boolean;
  schmal?: boolean;
  /** Auswahl, Personen: mehrere Antworten möglich. */
  mehrere?: boolean;
  /** Auswahl: Antworten eng nebeneinander, für lange Listen. */
  dicht?: boolean;
  antworten?: AntwortAngabe[];
  /** Auswahl: Antworten sind die Zeilen dieser Listen. Zeilen: je gewählter Antwort oder Listenzeile eine. */
  aus?: string[];
  /** Datum: nur Monat und Jahr; gespeichert wird der letzte bzw. mit `monatsanfang` der erste Tag. */
  genau?: 'monat' | 'monatsanfang';
  /** Liste: Beschriftung von „Noch eine Zeile“. */
  plus?: string;
  /** Personen, Zeilen: auch Kinder oder nur Erwachsene (Vorgabe). */
  wen?: 'alle' | 'erwachsene';
  /** Zeilen: Name des Felds für die Nummer und eine weitere Wahl statt eines Menschen („Läuft über die Miete“). */
  nummer?: string;
  extra?: string;
  /** Zeilen: Beschriftung von „Weiteren Vertrag hinzufügen“. */
  weitere?: string;
  /** Zeile in der Mappe, die auf der Seite entsteht ({@link SeiteAngabe.mappe}): solange nichts dasteht und danach mit `{wert}`. */
  leer?: string;
  voll?: string;
  wenn?: Bedingung[];
  /** Eingabe, Zahl: sobald etwas dasteht. Haushalt: für jeden Menschen. */
  folgt?: Folge[];
  beschriftungen?: Uebersetzung;
}

/** Freigabe zum Weitergeben (#2523): `kurz` für Spickzettel und Listen, `ueber` für „Erzählst du mir etwas über …?“. */
export interface WeiterAngabe {
  kurz: string;
  ueber: string;
  beschriftungen?: Uebersetzung;
}

export interface SeiteAngabe {
  schluessel: string;
  titel: string;
  /** Warum Ablago fragt. */
  wozu: string;
  /** Titel und Grund, sobald noch jemand im Haushalt lebt (ihr statt du). */
  titel_mehrere?: string;
  wozu_mehrere?: string;
  /** `alle`: betrifft den ganzen Haushalt oder Betrieb. `ich`: nur die Person, die antwortet. */
  teil: 'alle' | 'ich';
  /** Die Seite lässt sich auch für andere Erwachsene im Haushalt beantworten; Titel mit `{person}`. */
  andere?: { titel: string; wozu?: string; beschriftungen?: Uebersetzung };
  /** Eine Seite je Kind bzw. je weiterem Erwachsenen im Haushalt; Texte mit `{person}`. */
  je?: MenschArt;
  /** „Es gibt noch ein weiteres …“: dieselbe Seite noch einmal, Titel mit `{nr}`. */
  mehr?: { text: string; titel: string; beschriftungen?: Uebersetzung };
  /** Auf dieser Seite entsteht eine Mappe: `reiter` nennt den Mappentyp, `leer` steht da, solange der Name fehlt. */
  mappe?: MappenAngabe & { reiter: string; leer: string; beschriftungen?: Uebersetzung };
  /** „Mehr weiß …“: Diese Seite darf jemand anderes beantworten. Sie kommt dann ohne die anderen Seiten aus. */
  weiter?: WeiterAngabe;
  /** Unter dem Grund steht ein Verweis auf die Hilfe, wie man festlegt, wer was sehen darf (#2592). */
  rechte?: boolean;
  wenn?: Bedingung[];
  fragen: FrageAngabe[];
  beschriftungen?: Uebersetzung;
}

/** Ein Thema zum Vertiefen (#2522): nach den kurzen Fragen, in beliebiger Reihenfolge und jederzeit. */
export interface ThemaAngabe {
  schluessel: string;
  titel: string;
  /** Worum es geht, in Stichworten; steht da, solange nichts notiert ist. */
  kurz: string;
  teil: 'alle' | 'ich';
  /** Ungefähre Dauer; sonst aus der Zahl der Seiten geschätzt. */
  minuten?: number;
  /** Auf Spickzettel und Übersicht steht nur, dass etwas notiert ist. */
  vertraulich?: boolean;
  /** Frage aus dem kurzen Teil, deren Antwort hier schon als notiert steht. */
  kennt?: string;
  wenn?: Bedingung[];
  seiten: SeiteAngabe[];
  beschriftungen?: Uebersetzung;
}

/** Ein Gespräch, wie Ablago es am installierten Paket speichert. */
export interface Kennenlernen {
  fuer: 'privat' | 'beruflich';
  vorstellung: { titel: string; text: string; bitte: string; beschriftungen?: Uebersetzung };
  dank: { titel: string; text: string; beschriftungen?: Uebersetzung };
  seiten: SeiteAngabe[];
  themen?: ThemaAngabe[];
}

export type MenschArt = 'erwachsen' | 'kind';
export interface Mensch {
  /** Vorname; so heißt die Person im Gespräch. */
  name: string;
  art: MenschArt;
  /** Bestätigter Nachname (#2625), leer = noch offen. Fehlt er bei älteren Antworten, gilt der eigene. */
  nachname?: string;
}
/** Der Name des Kontos. `offen`: Es heißt noch wie bei der Einrichtung („Mein Konto“) oder wie die E-Mail-Adresse. */
export interface Kontoname {
  vorname: string;
  nachname?: string;
  offen?: boolean;
}
/** Eine Zeile einer Frage „zeilen“. `wer`: Name, {@link JEMAND} oder {@link EXTRA}; `nr` ab 2, wenn es sie noch einmal gibt. */
export interface Zeile {
  zeile: string;
  nr?: number;
  wer?: string;
  anbieter?: string;
  nummer?: string;
}
/** „Jemand anders“, der nicht zum Haushalt gehört. */
export const JEMAND = 'jemand';
/** Die weitere Wahl der Frage ({@link FrageAngabe.extra}). */
export const EXTRA = 'extra';
/** „Weiß ich gerade nicht“ (#2620): zählt nicht als Antwort, die Angabe steht unter „Fehlt noch“. */
export const WEISS_NICHT = false;

/**
 * Auswahl: Schlüssel der Antworten. Eingabe, Datum (JJJJ-MM-TT): Text. Liste: Zeilen. Personen: Namen, auch der eigene.
 * Haushalt: die Menschen außer der antwortenden Person.
 */
export type Antwort = string[] | string | number | Mensch[] | Zeile[] | typeof WEISS_NICHT;

/** Was die Person bisher gesagt hat. */
export interface GespraechStand {
  /** Vorname der Person, die antwortet. */
  ich: string;
  /** Nachname dazu. */
  nachname?: string;
  /** Je Frage eine Antwort; für andere unter {@link antwortSchluessel}. */
  antworten: Record<string, Antwort>;
  /** Je Seite die Namen, für die sie ebenfalls beantwortet wird. */
  andere?: Record<string, string[]>;
  /** Je Seite, wie oft es sie noch einmal gibt. */
  mehr?: Record<string, number>;
  /** Weitergegebene Seiten (#2523): {@link antwortSchluessel} der Seite → wer mehr weiß. Eigene Antworten zählen dort nicht. */
  weiter?: Record<string, string>;
  /** Wer zum Haushalt gehört, wenn danach nicht gefragt wird – bei weitergegebenen Fragen. */
  leute?: Mensch[];
}

/** Für wen eine Seite gilt (sonst für die Person, die antwortet) und zum wievielten Mal sie dran ist (ab 2). */
export interface Stelle {
  person?: string;
  nr?: number;
}

/** Eine Seite, die gerade dran ist, mit den Fragen und Antworten, die dabei gelten. */
export interface GespraechSeite extends Stelle {
  seite: SeiteAngabe;
  fragen: FrageAngabe[];
}

/** Wo die Antwort auf eine Frage steht: `frage#2@Tom`. Der Schlüssel einer Frage enthält nie „#“ oder „@“. */
export const antwortSchluessel = (frage: string, { person, nr }: Stelle = {}): string =>
  `${frage}${nr && nr > 1 ? `#${nr}` : ''}${person ? `@${person}` : ''}`;
/** Schlüssel der Frage bzw. Seite ohne Zahl und Person dahinter. */
export const grundschluessel = (k: string): string => k.split(/[#@]/, 1)[0];

/** Text eines Eintrags in der Sprache der Person, sonst der deutsche. */
export function kennenlernText<T extends { beschriftungen?: Uebersetzung }>(x: T, name: keyof T & string, sprache: string): string {
  const b = x.beschriftungen;
  const deutsch = x[name];
  return b?.[sprache]?.[name] ?? b?.[sprache.split('-')[0]]?.[name] ?? (typeof deutsch === 'string' ? deutsch : '');
}

/** Alle Seiten, erst die kurzen Fragen, dann die Themen. */
export const alleSeiten = (k: Kennenlernen): SeiteAngabe[] => [...k.seiten, ...(k.themen ?? []).flatMap((x) => x.seiten)];

/** Platzhalter in Texten: `{wert}`, `{person}`, `{name}`, `{jahr}` (das laufende) oder der Schlüssel einer Frage. */
export const KENNENLERN_PLATZHALTER = /\{([a-z][a-z0-9_]*)\}/g;
