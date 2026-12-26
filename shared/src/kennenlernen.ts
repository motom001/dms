/**
 * Kennenlernen (#2518, #2519): Ablago fragt beim Einstieg ein paar Dinge und richtet danach passend ein. Die Fragen
 * bringt ein Paket als reine Daten mit (`inhalt.kennenlernen`, meist `inhalt/kennenlernen.yaml`) – je Land und Nutzung
 * eines, z. B. zu Hause in Deutschland. Das Gespräch führt Ablago.
 *
 * Diese Datei kennt die Form der Angaben und rechnet ohne Oberfläche und Datenbank: welche Seiten gerade dran sind und
 * was aus den Antworten folgt. Server und Oberfläche teilen sie. Die Prüfung beim Installieren steht in
 * kennenlernen-pruefen.ts.
 */

/** Ab dieser Version kennt Ablago `inhalt.kennenlernen`; ältere übergehen die Angabe still. */
export const DMS_KENNENLERNEN_AB = '0.357.0';

/** Texte in weiteren Sprachen, je Sprache dieselben Namen wie am Eintrag selbst. */
export type Uebersetzung = Record<string, Record<string, string>>;

/** Gilt nur, wenn eine frühere Antwort dazu passt. Mehrere Bedingungen gelten zusammen (und). */
export type Bedingung = { frage: string } & (
  | { eine_von: string[] }
  | { keine_von: string[] }
  /** Zahl mindestens so groß; bei „haushalt“ zählen die genannten Menschen, mit `art` nur Kinder oder Erwachsene. */
  | { ab: number; art?: MenschArt }
  /** Etwas eingetragen. */
  | { gefuellt: true }
);

/** Was aus einer Antwort folgt. In Texten und Werten stehen `{wert}`, `{person}` und `{schluessel}` einer Frage. */
export type Folge = { wenn?: Bedingung[]; beschriftungen?: Uebersetzung } & (
  | { paket: string }
  /** `name`: wie die Mappe im Vorschlag heißt (die Reihenfolge der Werte geht beim Speichern verloren). */
  | { mappe: { typ: string; name: string; werte: Record<string, string | number | boolean> } }
  /** Papier, das noch fehlt („Fehlt noch“). */
  | { fehlt: string }
  /** Nächster Schritt („Als Nächstes“). */
  | { naechstes: string }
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

export type FrageArt = 'auswahl' | 'eingabe' | 'zahl' | 'haushalt';

export interface AntwortAngabe {
  schluessel: string;
  text: string;
  /** Kurze Erwiderung der Figur. */
  sagt?: string;
  /** Gegenstand, der in der Szene auf den Tisch kommt. */
  bild?: BildName;
  /** Schließt alle anderen Antworten aus („Nichts davon“). */
  allein?: boolean;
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
  /** Auswahl: mehrere Antworten möglich. */
  mehrere?: boolean;
  antworten?: AntwortAngabe[];
  wenn?: Bedingung[];
  /** Eingabe, Zahl: sobald etwas dasteht. Haushalt: für jeden Menschen. */
  folgt?: Folge[];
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
  wenn?: Bedingung[];
  fragen: FrageAngabe[];
  beschriftungen?: Uebersetzung;
}

/** Ein Gespräch, wie Ablago es am installierten Paket speichert. */
export interface Kennenlernen {
  fuer: 'privat' | 'beruflich';
  vorstellung: { titel: string; text: string; bitte: string; beschriftungen?: Uebersetzung };
  dank: { titel: string; text: string; beschriftungen?: Uebersetzung };
  seiten: SeiteAngabe[];
}

export type MenschArt = 'erwachsen' | 'kind';
export interface Mensch {
  name: string;
  art: MenschArt;
}
/** Auswahl: Schlüssel der Antworten. Eingabe: Text. Haushalt: die Menschen außer der antwortenden Person. */
export type Antwort = string[] | string | number | Mensch[];

/** Was die Person bisher gesagt hat. */
export interface GespraechStand {
  /** Vorname der Person, die antwortet. */
  ich: string;
  /** Je Frage eine Antwort; für andere unter {@link antwortSchluessel}. */
  antworten: Record<string, Antwort>;
  /** Je Seite die Namen, für die sie ebenfalls beantwortet wird. */
  andere?: Record<string, string[]>;
}

/** Eine Seite, die gerade dran ist; `person`, wenn sie für jemand anderen gilt. */
export interface GespraechSeite {
  seite: SeiteAngabe;
  person?: string;
  fragen: FrageAngabe[];
}

/** Wo die Antwort auf eine Frage steht. Der Schlüssel einer Frage enthält nie ein „@“. */
export const antwortSchluessel = (frage: string, person?: string): string => (person ? `${frage}@${person}` : frage);
/** Schlüssel der Frage bzw. Seite ohne die Person dahinter. */
export const grundschluessel = (k: string): string => k.split('@', 1)[0];

const istMensch = (x: unknown): x is Mensch => !!x && typeof x === 'object' && 'name' in x;
const menschen = (a: Antwort | undefined): Mensch[] => (Array.isArray(a) ? (a as unknown[]).filter(istMensch) : []);
const auswahl = (a: Antwort | undefined): string[] => (Array.isArray(a) ? (a as unknown[]).filter((x) => typeof x === 'string') : []);

function istGefuellt(a: Antwort | undefined): boolean {
  if (typeof a === 'string') return !!a.trim();
  return Array.isArray(a) ? a.length > 0 : a !== undefined;
}

function trifftZu(b: Bedingung, a: Antwort | undefined): boolean {
  if ('eine_von' in b) return auswahl(a).some((x) => b.eine_von.includes(x));
  if ('keine_von' in b) return !auswahl(a).some((x) => b.keine_von.includes(x));
  if ('ab' in b) return (typeof a === 'number' ? a : menschen(a).filter((m) => !b.art || m.art === b.art).length) >= b.ab;
  return istGefuellt(a);
}

/** Alle Menschen, die unter „haushalt“ genannt sind. */
export const haushalt = (k: Kennenlernen, stand: GespraechStand): Mensch[] =>
  k.seiten.flatMap((s) => s.fragen.filter((f) => f.art === 'haushalt').flatMap((f) => menschen(stand.antworten[f.schluessel])));

type Lesen = (frage: string, person?: string) => Antwort | undefined;

/**
 * Geht das Gespräch durch. Antworten auf Fragen, die nicht (mehr) dran sind, zählen dabei nicht – wer „Zur Miete“ in
 * „Im eigenen Haus“ ändert, bekommt nichts aus den alten Folgefragen.
 */
function durchgehen(k: Kennenlernen, stand: GespraechStand): { seiten: GespraechSeite[]; lies: Lesen } {
  const gueltig = new Set<string>();
  const lies: Lesen = (frage, person) => {
    const eigen = antwortSchluessel(frage, person);
    if (gueltig.has(eigen)) return stand.antworten[eigen];
    return gueltig.has(frage) ? stand.antworten[frage] : undefined;
  };
  const passt = (wenn: Bedingung[] | undefined, person?: string) => (wenn ?? []).every((b) => trifftZu(b, lies(b.frage, person)));
  const erwachsene = haushalt(k, stand).filter((m) => m.art === 'erwachsen');
  const seiten: GespraechSeite[] = [];
  for (const seite of k.seiten) {
    if (!passt(seite.wenn)) continue;
    const gewaehlt = seite.andere ? (stand.andere?.[seite.schluessel] ?? []) : [];
    const wen = [undefined, ...erwachsene.map((m) => m.name).filter((n) => gewaehlt.includes(n))];
    for (const person of wen) {
      const fragen = seite.fragen.filter((f) => {
        const an = passt(f.wenn, person);
        if (an) gueltig.add(antwortSchluessel(f.schluessel, person));
        return an;
      });
      if (fragen.length) seiten.push({ seite, fragen, ...(person ? { person } : {}) });
    }
  }
  return { seiten, lies };
}

/** Welche Seiten nach den bisherigen Antworten dran sind, in Reihenfolge. */
export const seitenJetzt = (k: Kennenlernen, stand: GespraechStand): GespraechSeite[] => durchgehen(k, stand).seiten;

/** Was aus den Antworten folgt, ohne Doppelte und in der Reihenfolge des Gesprächs. */
export interface Folgen {
  pakete: string[];
  mappen: Array<{ typ: string; name: string; werte: Record<string, string | number | boolean> }>;
  fehlt: string[];
  naechstes: string[];
  notizen: string[];
}

/** Text eines Eintrags in der Sprache der Person, sonst der deutsche. */
export function kennenlernText<T extends { beschriftungen?: Uebersetzung }>(x: T, name: keyof T & string, sprache: string): string {
  const b = x.beschriftungen;
  const deutsch = x[name];
  return b?.[sprache]?.[name] ?? b?.[sprache.split('-')[0]]?.[name] ?? (typeof deutsch === 'string' ? deutsch : '');
}

/** Eine Antwort als Text für einen Platzhalter; bei einer Auswahl die Texte der Antworten. */
function alsText(f: FrageAngabe | undefined, a: Antwort | undefined, sprache: string): string {
  if (typeof a === 'string') return a.trim();
  if (typeof a === 'number') return String(a);
  if (f?.art === 'haushalt') {
    return menschen(a)
      .map((m) => m.name)
      .join(', ');
  }
  return (f?.antworten ?? [])
    .filter((x) => auswahl(a).includes(x.schluessel))
    .map((x) => kennenlernText(x, 'text', sprache))
    .join(', ');
}

/** Platzhalter in Texten: `{wert}`, `{person}`, `{name}` oder der Schlüssel einer Frage. */
export const KENNENLERN_PLATZHALTER = /\{([a-z][a-z0-9_]*)\}/g;

/** Setzt Platzhalter ein; `null`, wenn einer davon leer ist – dann fehlt der Satz lieber ganz. */
function einsetzen(text: string, wert: (name: string) => string): string | null {
  let leer = false;
  const aus = text.replace(KENNENLERN_PLATZHALTER, (_, name: string) => {
    const w = wert(name);
    if (!w) leer = true;
    return w;
  });
  return leer ? null : aus;
}

/** Sammelt Folgen ohne Doppelte. */
class Sammler {
  readonly folgen: Folgen = { pakete: [], mappen: [], fehlt: [], naechstes: [], notizen: [] };

  private dazu(liste: string[], text: string | null) {
    if (text && !liste.includes(text)) liste.push(text);
  }

  nimm(f: Folge, sprache: string, wert: (name: string) => string) {
    const x = this.folgen;
    if ('paket' in f) this.dazu(x.pakete, f.paket);
    else if ('mappe' in f) this.mappe(f.mappe, wert);
    else if ('fehlt' in f) this.dazu(x.fehlt, einsetzen(kennenlernText(f, 'fehlt', sprache), wert));
    else if ('naechstes' in f) this.dazu(x.naechstes, einsetzen(kennenlernText(f, 'naechstes', sprache), wert));
    else this.dazu(x.notizen, einsetzen(kennenlernText(f, 'notiz', sprache), wert));
  }

  /** Eine Mappe braucht das Paket ihres Mappentyps. Werte mit leerem Platzhalter fehlen; ohne Werte oder Namen keine Mappe. */
  private mappe(m: { typ: string; name: string; werte: Record<string, string | number | boolean> }, wert: (name: string) => string) {
    const werte: typeof m.werte = {};
    for (const [feld, w] of Object.entries(m.werte)) {
      const v = typeof w === 'string' ? einsetzen(w, wert) : w;
      if (v !== null) werte[feld] = v;
    }
    const name = einsetzen(m.name, wert);
    if (!name || !Object.keys(werte).length) return;
    this.dazu(this.folgen.pakete, m.typ.slice(0, m.typ.indexOf(':')));
    const gleich = JSON.stringify([m.typ, werte]);
    if (!this.folgen.mappen.some((y) => JSON.stringify([y.typ, y.werte]) === gleich)) this.folgen.mappen.push({ typ: m.typ, name, werte });
  }
}

/** Rechnet aus, was Ablago nach diesen Antworten vorbereiten kann. Angelegt wird hier nichts. */
export function folgenAus(k: Kennenlernen, stand: GespraechStand, sprache = 'de'): Folgen {
  const { seiten, lies } = durchgehen(k, stand);
  const alleFragen = new Map(k.seiten.flatMap((s) => s.fragen.map((f) => [f.schluessel, f] as const)));
  const sammler = new Sammler();
  for (const { fragen, person } of seiten) {
    const nimm = (liste: Folge[] | undefined, eigenerWert: string) => {
      for (const f of liste ?? []) {
        if (!(f.wenn ?? []).every((b) => trifftZu(b, lies(b.frage, person)))) continue;
        sammler.nimm(f, sprache, (name) => {
          if (name === 'wert') return eigenerWert;
          if (name === 'person') return person ?? stand.ich;
          return alsText(alleFragen.get(name), lies(name, person), sprache);
        });
      }
    };
    for (const f of fragen) {
      const a = lies(f.schluessel, person);
      if (!istGefuellt(a)) continue;
      if (f.art === 'haushalt') for (const m of menschen(a)) nimm(f.folgt, m.name);
      else nimm(f.folgt, alsText(f, a, sprache));
      for (const x of f.antworten ?? []) if (auswahl(a).includes(x.schluessel)) nimm(x.folgt, kennenlernText(x, 'text', sprache));
    }
  }
  return sammler.folgen;
}
