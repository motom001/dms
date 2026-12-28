/**
 * Was Ablago sich vom Kennenlernen einer Person merkt (#2520): Antworten, für wen sie noch gelten, die Stelle im
 * Gespräch und ob es erst beginnt, ruht oder fertig ist. Server und Oberfläche teilen diese Form.
 */
import {
  alleSeiten,
  grundschluessel,
  WEISS_NICHT,
  type Antwort,
  type FrageAngabe,
  type Kennenlernen,
  type Kontoname,
  type Mensch,
  type SeiteAngabe,
  type WeiterAngabe,
  type Wohin,
  type Zeile,
} from './kennenlernen';
import { haushalt } from './kennenlernen-ablauf';
import { istLand } from './laender';
import type { Folgen } from './kennenlernen-folgen';

/** neu: noch nie gezeigt. pause: „Später“ oder geschlossen. allein: möchte sich selbst umsehen. fertig: bis zum Dank gekommen. */
type KennenlernenZustand = 'neu' | 'pause' | 'allein' | 'fertig';
const ZUSTAENDE: readonly KennenlernenZustand[] = ['neu', 'pause', 'allein', 'fertig'];

export interface KennenlernenStand {
  zustand: KennenlernenZustand;
  antworten: Record<string, Antwort>;
  andere: Record<string, string[]>;
  /** Je Seite, wie oft es sie noch einmal gibt („Es gibt noch ein weiteres …“). */
  mehr?: Record<string, number>;
  /** Themen, die schon einmal offen waren (#2522). */
  themen?: string[];
  /** Das Angebot, noch etwas zu erzählen, ist ausgeblendet. */
  still?: boolean;
  /** Seite, an der es weitergeht: Schlüssel, dahinter `#2` beim zweiten Mal und `@Name` für jemand anderen. */
  seite?: string;
  am?: string;
  /** Abgewählte Vorschläge ({@link Vorschlag.schluessel}): entstehen nicht und kommen nicht wieder. */
  ohne?: string[];
  /** Mappen aus einem anderen Land als dem der Ablage (#2641): Schlüssel des Vorschlags → Land. */
  laender?: Record<string, string>;
  /** Weitergegebene Seiten (#2523): Seite wie in {@link seite} → Name der Person, die mehr weiß. */
  weiter?: Record<string, string>;
  /** Name aus dem Gespräch → Id des Benutzers, von der Verwaltung bestätigt; leer: hat keinen Zugang. */
  konten?: Record<string, string>;
  /** Was eingerichtet ist (#2521); schreibt nur der Server. */
  ergebnis?: KennenlernenErgebnis;
}

/** Nach dem Einrichten: angelegte Mappen je Vorschlag und die Merkliste für die Startseite. */
export interface KennenlernenErgebnis {
  mappen: Record<string, string>;
  /** Was Ablago je Mappe eingetragen hat: Nur das darf eine spätere Antwort ändern, nie eine Änderung von Hand. */
  werte?: Record<string, Record<string, unknown>>;
  liste: Vorschlag[];
  /** Je Mappe (Id), was schon als „Bitte vervollständigen“ gemeldet ist (#2657): Es kommt kein zweites Mal. */
  gemeldet?: Record<string, string[]>;
  /** Weitergegebenes, das bestätigt ist: Erst dann wird jemand gefragt (#2523). */
  weiter?: Record<string, string>;
}

type VorschlagArt = 'mappe' | 'fehlt' | 'naechstes' | 'notiz';
const VORSCHLAG_ARTEN: readonly VorschlagArt[] = ['mappe', 'fehlt', 'naechstes', 'notiz'];
/** Ein Punkt, den Ablago vorbereiten kann. Bei einer Mappe ist der Text ihr Name. */
export interface Vorschlag {
  schluessel: string;
  art: VorschlagArt;
  text: string;
}

/** Was aus den Antworten folgt als Liste zum Abwählen, in der Reihenfolge des Gesprächs. */
export function vorschlaege(f: Folgen): Vorschlag[] {
  const texte = (art: VorschlagArt, l: string[]) => l.map((text) => ({ schluessel: `${art}:${text}`, art, text }));
  const mappen = f.mappen.map((m) => ({ schluessel: m.schluessel, art: 'mappe' as const, text: m.name }));
  return [...mappen, ...texte('fehlt', f.fehlt), ...texte('naechstes', f.naechstes), ...texte('notiz', f.notizen)];
}

/** Seiten ohne Frage: der Dank nach der letzten kurzen Frage, die Wahl der Themen und der Vorschlag. */
export const SEITE_DANK = 'dank';
export const SEITE_THEMEN = 'themen';
export const SEITE_VORSCHLAG = 'vorschlag';
const OHNE_FRAGE = [SEITE_DANK, SEITE_THEMEN, SEITE_VORSCHLAG];

/** Antwort von `GET /api/kennenlernen`. */
export interface KennenlernenAntwort {
  /** Wie das Konto der Person heißt; fehlt in Vertretung. */
  konto?: Kontoname;
  gespraech: { paket: string; fragen: Kennenlernen; stand: KennenlernenStand } | null;
  /** „Fehlt noch“ und „Als Nächstes“ für die Startseite, über alle Pakete. */
  liste: Merkpunkt[];
  /** Benutzer, denen sich etwas weitergeben lässt (#2523); nur für die Verwaltung. */
  nutzer?: Nutzer[];
  /** Was andere besser wissen und wie weit es ist. */
  weiter?: Weitergabe[];
  /** Antworten, die auf eine Bestätigung warten. */
  vorschlaege?: FremderVorschlag[];
  /** Fragen, die jemand an diese Person weitergegeben hat. */
  gefragt?: Gefragt | null;
}

/** `von`: Der Punkt stammt aus einer Frage, die diese Person weitergegeben hat. */
export interface Merkpunkt extends Vorschlag {
  paket: string;
  von?: string;
  /** Bereich der Werkbank, in dem sich der Punkt erledigen lässt (#2589). */
  wohin?: Wohin;
}

export interface Nutzer {
  id: string;
  name: string;
}

export interface Weitergabe {
  paket: string;
  ort: string;
  angabe: WeiterAngabe;
  /** Wie die Person im Gespräch heißt. */
  name: string;
  /** Eine Ablehnung heißt hier auch „offen“. */
  zustand: 'zugang' | 'offen' | 'vorschlag' | 'erzaehlt';
  /** Daraus entstandene Mappen, die der Leser sehen darf. */
  mappen: Array<{ id: string; text: string }>;
}

export interface FremderVorschlag {
  paket: string;
  wer: Nutzer;
  angaben: WeiterAngabe[];
  liste: Vorschlag[];
}

/** Was sich Ablago von den Antworten auf weitergegebene Fragen merkt; die Listen nennen Seiten. */
export interface GefragtStand extends KennenlernenStand {
  erzaehlt: string[];
  /** Wartet auf die Bestätigung der Person, die gefragt hat. */
  abgegeben: string[];
  abgelehnt: string[];
}

export interface Gefragt {
  paket: string;
  von: Nutzer;
  /** Nur die Seiten, die noch offen sind. */
  fragen: Kennenlernen;
  stand: GefragtStand;
  leute: Mensch[];
  /** Wer die Mappe außerdem sehen kann; fehlt, solange es den Mappentyp noch nicht gibt. */
  sehen?: string[];
  /** Darf sie selbst anlegen? Sonst geht die Antwort als Vorschlag zurück. */
  selbst: boolean;
}

/** Eine Mappe, die es nach dem Einrichten gibt. */
export interface EingerichteteMappe {
  id: string;
  text: string;
  /** Kennung ihres Mappentyps (`paket:schluessel`) und seine Id in dieser Ablage. */
  typ: string;
  typId: string;
  /** Bei wem ein Vertrag läuft ({@link beiWem}). */
  bei?: string;
  /** Paket, aus dem ihr Mappentyp kommt: Name und Symbol, wenn der Katalog sie nennt. */
  aus?: { name: string; symbol?: string; kuerzel?: string };
}

/** Antwort von `POST /api/kennenlernen/:paket/einrichten`. */
export interface KennenlernenEingerichtet {
  mappen: EingerichteteMappe[];
  /**
   * Mappen, die nicht entstehen konnten, mit Grund (Pflichtfeld offen, Paket fehlt, kein Recht). `paket`: Es fehlt nur
   * dieses Paket; `bei` wie an {@link EingerichteteMappe}.
   */
  offen: Array<{ text: string; grund: string; paket?: string; bei?: string }>;
  ergebnis: KennenlernenErgebnis;
}

export const NAME_MAX = 60;
const SCHLUESSEL_MAX = 2000;
const OHNE_MAX = 200;
const WEITER_MAX = 50;
const TEXT_MAX = 300;
const MENSCHEN_MAX = 20;
const ZAHL_MAX = 9999;
/** So viele Zeilen hat eine Liste, so oft gibt es eine Seite oder Zeile noch einmal. */
export const LISTE_MAX = 30;
export const MEHR_MAX = 20;

const istObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function menschen(v: unknown): Mensch[] {
  const aus: Mensch[] = [];
  for (const m of Array.isArray(v) ? v.slice(0, MENSCHEN_MAX) : []) {
    const name = istObj(m) && typeof m.name === 'string' ? m.name.trim().slice(0, NAME_MAX) : '';
    if (!name || aus.some((x) => x.name.toLowerCase() === name.toLowerCase())) continue;
    const { art, nachname } = m as Mensch;
    aus.push({
      name,
      art: art === 'kind' ? 'kind' : 'erwachsen',
      ...(typeof nachname === 'string' ? { nachname: nachname.trim().slice(0, NAME_MAX) } : {}),
    });
  }
  return aus;
}

const kurzerText = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, TEXT_MAX) : undefined);

function zeilen(v: unknown): Zeile[] {
  const aus: Zeile[] = [];
  for (const z of Array.isArray(v) ? v.slice(0, LISTE_MAX * 2) : []) {
    const zeile = istObj(z) ? kurzerText(z.zeile) : undefined;
    if (!istObj(z) || !zeile) continue;
    const nr = Number.isInteger(z.nr) && (z.nr as number) > 1 && (z.nr as number) <= MEHR_MAX ? (z.nr as number) : undefined;
    const x: Zeile = { zeile, ...(nr ? { nr } : {}) };
    for (const feld of ['wer', 'anbieter', 'nummer'] as const) {
      const text = kurzerText(z[feld]);
      if (text) x[feld] = text;
    }
    aus.push(x);
  }
  return aus;
}

/** Freie Texte: Zeilen einer Liste, Namen, Antworten aus einer Liste. Leere Zeilen bleiben, damit das Tippen nicht springt. */
const freieTexte = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [])
    .filter((x): x is string => typeof x === 'string')
    .slice(0, LISTE_MAX)
    .map((x) => x.slice(0, TEXT_MAX));

const belegt = <T extends Antwort>(l: T & unknown[]): T | undefined => (l.length ? l : undefined);

const FORMEN: Partial<Record<FrageAngabe['art'], (v: unknown) => Antwort | undefined>> = {
  eingabe: kurzerText,
  // Auch was kein Datum ist, bleibt gemerkt (#2620): Die Person sieht es beim Weitermachen wieder, in eine Mappe kommt es nie.
  datum: kurzerText,
  zahl: (v) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= ZAHL_MAX ? v : undefined),
  haushalt: (v) => belegt(menschen(v)),
  liste: (v) => (freieTexte(v).some((x) => x.trim()) ? freieTexte(v) : undefined),
  personen: (v) => belegt(freieTexte(v)),
  zeilen: (v) => belegt(zeilen(v)),
};

/** Eine Antwort in der Form ihrer Frage; undefined, wenn nichts davon übrig bleibt. */
function antwort(f: FrageAngabe, v: unknown): Antwort | undefined {
  if (v === WEISS_NICHT && f.nachsehen) return v;
  const form = FORMEN[f.art];
  if (form) return form(v);
  // Antworten aus einer Liste ändern sich mit ihr; was nicht mehr dasteht, zählt beim Rechnen nicht.
  if (f.aus) return belegt(freieTexte(v));
  const da = (f.antworten ?? []).filter((x) => Array.isArray(v) && v.includes(x.schluessel));
  const allein = da.find((x) => x.allein);
  const l = (allein ? [allein] : f.mehrere ? da : da.slice(0, 1)).map((x) => x.schluessel);
  return l.length ? l : undefined;
}

const texte = (v: unknown, max: number): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length <= max).slice(0, OHNE_MAX) : [];

/** Kurze Texte je Schlüssel; undefined ohne Eintrag. */
function kurzeTexte(v: unknown, gilt: (schluessel: string, text: string) => boolean = () => true): Record<string, string> | undefined {
  const da = Object.entries(istObj(v) ? v : {}).filter(
    (x): x is [string, string] =>
      typeof x[1] === 'string' && x[1].length <= NAME_MAX && x[0].length <= NAME_MAX * 2 + 4 && gilt(x[0], x[1]),
  );
  return da.length ? Object.fromEntries(da.slice(0, WEITER_MAX)) : undefined;
}

function ergebnis(v: unknown): KennenlernenErgebnis | undefined {
  if (!istObj(v)) return undefined;
  const mappen = Object.entries(istObj(v.mappen) ? v.mappen : {}).filter((x): x is [string, string] => typeof x[1] === 'string');
  const liste = (Array.isArray(v.liste) ? v.liste : []).filter(
    (x): x is Vorschlag =>
      istObj(x) && typeof x.schluessel === 'string' && typeof x.text === 'string' && VORSCHLAG_ARTEN.includes(x.art as VorschlagArt),
  );
  const werte = Object.entries(istObj(v.werte) ? v.werte : {}).filter((x): x is [string, Record<string, unknown>] => istObj(x[1]));
  const weiter = kurzeTexte(v.weiter);
  const gemeldet = Object.entries(istObj(v.gemeldet) ? v.gemeldet : {}).map(([id, l]) => [id, texte(l, SCHLUESSEL_MAX)] as const);
  return {
    mappen: Object.fromEntries(mappen),
    liste,
    ...(werte.length ? { werte: Object.fromEntries(werte) } : {}),
    ...(weiter ? { weiter } : {}),
    ...(gemeldet.length ? { gemeldet: Object.fromEntries(gemeldet) } : {}),
  };
}

function laenderAus(v: unknown): Pick<KennenlernenStand, 'laender'> {
  const da = Object.entries(istObj(v) ? v : {}).filter((x): x is [string, string] => istLand(x[1]) && x[0].length <= SCHLUESSEL_MAX);
  return da.length ? { laender: Object.fromEntries(da.slice(0, OHNE_MAX)) } : {};
}

/** Wie oft es eine Seite noch einmal gibt: nur Seiten, die das vorsehen. */
function mehrfach(v: unknown, seiten: SeiteAngabe[]): Record<string, number> {
  const da = Object.entries(istObj(v) ? v : {}).filter(
    (x): x is [string, number] =>
      Number.isInteger(x[1]) && (x[1] as number) > 0 && seiten.some((s) => s.mehr && s.schluessel === grundschluessel(x[0])),
  );
  return Object.fromEntries(da.map(([k, n]) => [k, Math.min(n, MEHR_MAX)]));
}

/** Weitergeben (#2523) lässt sich nur, was das Paket freigibt – im Haushalt an die Menschen, die dazugehören. */
function weitergegeben(x: Record<string, unknown>, k: Kennenlernen, leute: Mensch[]): Pick<KennenlernenStand, 'weiter' | 'konten'> {
  const weiter = kurzeTexte(
    x.weiter,
    (ort, name) =>
      alleSeiten(k).some((s) => s.weiter && s.schluessel === grundschluessel(ort)) &&
      (k.fuer === 'beruflich' ? !!name.trim() : leute.some((m) => m.name === name)),
  );
  const konten = kurzeTexte(x.konten);
  return { ...(weiter ? { weiter } : {}), ...(konten ? { konten } : {}) };
}

/** Bringt Gemerktes in Form: Nach einem Update des Pakets fallen Antworten weg, zu denen es die Frage nicht mehr gibt. */
export function bereinigeStand(roh: unknown, k: Kennenlernen): KennenlernenStand {
  const x = istObj(roh) ? roh : {};
  const seiten = alleSeiten(k);
  const fragen = new Map(seiten.flatMap((s) => s.fragen.map((f) => [f.schluessel, f] as const)));
  const roheAntworten = istObj(x.antworten) ? x.antworten : {};
  const antworten: Record<string, Antwort> = {};
  const lies = (nur: (schluessel: string) => boolean) => {
    for (const [schluessel, v] of Object.entries(roheAntworten)) {
      const f = fragen.get(grundschluessel(schluessel));
      const a = f && nur(schluessel) ? antwort(f, v) : undefined;
      if (a !== undefined) antworten[schluessel] = a;
    }
  };
  // Erst die eigenen Antworten: Aus ihnen folgt, für wen es sonst noch welche geben kann.
  lies((s) => !s.includes('@'));
  const leute = haushalt(k, { antworten });
  const namen = leute.filter((m) => m.art === 'erwachsen').map((m) => m.name);
  const seiteVon = new Map(seiten.flatMap((s) => s.fragen.map((f) => [f.schluessel, s] as const)));
  lies((s) => {
    const art = s.includes('@') && leute.find((m) => m.name === s.slice(s.indexOf('@') + 1))?.art;
    const seite = seiteVon.get(grundschluessel(s));
    return !!art && (seite?.je === art || (!!seite?.andere && art === 'erwachsen'));
  });
  const andere: Record<string, string[]> = {};
  for (const s of seiten) {
    const l = istObj(x.andere) ? x.andere[s.schluessel] : undefined;
    const da = s.andere && Array.isArray(l) ? namen.filter((n) => l.includes(n)) : [];
    if (da.length) andere[s.schluessel] = da;
  }
  const seite =
    typeof x.seite === 'string' && (OHNE_FRAGE.includes(x.seite) || seiten.some((s) => s.schluessel === grundschluessel(x.seite as string)))
      ? x.seite
      : undefined;
  const ohne = texte(x.ohne, SCHLUESSEL_MAX);
  const fertig = ergebnis(x.ergebnis);
  const mehr = mehrfach(x.mehr, seiten);
  const themen = texte(x.themen, NAME_MAX).filter((y) => k.themen?.some((z) => z.schluessel === y));
  return {
    zustand: ZUSTAENDE.find((z) => z === x.zustand) ?? 'neu',
    antworten,
    andere,
    ...(seite ? { seite: seite.slice(0, NAME_MAX * 2 + 4) } : {}),
    ...(Object.keys(mehr).length ? { mehr } : {}),
    ...(themen.length ? { themen } : {}),
    ...weitergegeben(x, k, leute),
    ...(x.still === true ? { still: true } : {}),
    ...(ohne.length ? { ohne } : {}),
    ...laenderAus(x.laender),
    ...(fertig ? { ergebnis: fertig } : {}),
    ...(typeof x.am === 'string' ? { am: x.am.slice(0, 30) } : {}),
  };
}

/** Der Vorname hat sich geändert (#2625): Wo die Person sich selbst gewählt hat, steht danach der neue. */
export function benenneUm(k: Kennenlernen, antworten: Record<string, Antwort>, alt: string, neu: string): Record<string, Antwort> {
  const art = new Map(alleSeiten(k).flatMap((s) => s.fragen.map((f) => [f.schluessel, f.art] as const)));
  const um = (schluessel: string, a: Antwort): Antwort => {
    if (!Array.isArray(a)) return a;
    const frage = art.get(grundschluessel(schluessel));
    if (frage === 'personen') return (a as string[]).map((x) => (x === alt ? neu : x));
    return frage === 'zeilen' ? (a as Zeile[]).map((z) => (z.wer === alt ? { ...z, wer: neu } : z)) : a;
  };
  return Object.fromEntries(Object.entries(antworten).map(([k2, a]) => [k2, um(k2, a)]));
}

/** Auswahl nach einem Tipp auf eine Antwort: „Nichts davon“ schließt die anderen aus, ein zweiter Tipp nimmt sie zurück. */
export function waehle(f: FrageAngabe, bisher: Antwort | undefined, schluessel: string): string[] {
  const alt = (Array.isArray(bisher) ? bisher : []).filter((x): x is string => typeof x === 'string');
  if (alt.includes(schluessel)) return alt.filter((x) => x !== schluessel);
  const allein = (k: string) => !!f.antworten?.find((a) => a.schluessel === k)?.allein;
  if (!f.mehrere || allein(schluessel)) return [schluessel];
  return [...alt.filter((x) => !allein(x)), schluessel];
}
