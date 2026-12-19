/**
 * Notfall-Übersicht an der Person (#2279, dms-registry #372): eine Seite „Im Notfall“ an der Mappe einer Person – wo
 * Patientenverfügung, Vorsorgevollmacht und andere Originale liegen und wen man anruft. Nicht das Notfallblatt der
 * Werkbank (Schlüssel und Sicherung für die Wiederherstellung).
 *
 * Was auf die Seite kommt, sagen die Pakete mit `inhalt.notfall` (meist `inhalt/notfall.yaml`): je eigenem Mappentyp,
 * über welche Verweisfelder eine Mappe zu einer Person gehört, welche Felder die Übersicht zeigt, wessen Kontakt
 * darunter steht, was nicht mehr gilt, und ein kurzer Hinweis. Ablago prüft die Angaben beim Installieren und speichert
 * sie am installierten Paket (`InstalliertesPaket.notfall`); die Seite sammelt über alle Pakete. Server und Oberfläche
 * teilen diese Datei.
 */
import type { MappenBezug, Werte } from './model';
import { t } from './texte';

/** Ab dieser Version kennt Ablago `inhalt.notfall`; ältere übergehen die Angabe still. */
export const DMS_NOTFALL_AB = '0.355.0';
/** Höchstens so viele Angaben (Mappentypen) je Paket. */
const NOTFALL_ANGABEN_MAX = 10;
/** Höchstens so viele Felder je Angabe – die Seite soll auf ein Blatt passen. */
const NOTFALL_FELDER_MAX = 12;
/** Höchstlänge des Hinweises je Sprache. */
const NOTFALL_HINWEIS_MAX = 400;
/** Höchstens so viele Werte unter `nur.werte`. */
const NOTFALL_NUR_MAX = 20;
/** Höchstens so viele Mappen je Angabe und Person auf der Seite. */
export const NOTFALL_MAPPEN_MAX = 30;
/** Höchstens so viele Kontakte auf der Seite. */
export const NOTFALL_KONTAKTE_MAX = 20;

/** Eine Angabe aus `inhalt.notfall`, wie Ablago sie am installierten Paket speichert. */
export interface NotfallAngabe {
  /** Mappentyp: in der Datei der Schlüssel eines eigenen Typs, am installierten Paket die Kennung `paket:schluessel`. */
  typ: string;
  /** Verweisfelder auf die Person, um die es geht (z. B. „Für“, „Vollmachtgeber“). */
  person: string[];
  /** Felder, die die Übersicht zeigt, in dieser Reihenfolge. */
  felder: string[];
  /** Verweisfelder auf Personen, deren Telefon und E-Mail unten unter „Wen anrufen“ stehen (z. B. „Bevollmächtigt“). */
  kontakte?: string[];
  /** Ist eines dieser Felder ausgefüllt, gilt die Mappe nicht mehr (z. B. „Aufgehoben am“) und fehlt auf der Seite. */
  ohne?: string[];
  /** Nur Mappen, deren Auswahlfeld einen dieser Werte hat (z. B. Organspende- und Notfallausweis). */
  nur?: { feld: string; werte: string[] };
  /** Kurzer Hinweis über der Gruppe, Links als Markdown (nur https). Nicht auf dem Ausdruck. */
  hinweis?: string;
  /** Hinweis in weiteren Sprachen. */
  beschriftungen?: Record<string, { hinweis?: string }>;
}

/** Was die Prüfung von einem Feld des eigenen Mappentyps wissen muss. */
export interface NotfallFeldInfo {
  key: string;
  typ: string;
  optionen?: readonly string[];
}

const SPRACHE = /^[a-z]{2}(-[A-Za-z]{2,4})?$/;
const SCHLUESSEL = /^[a-z][a-z0-9_]{0,59}$/;
/** Markdown-Links im Hinweis: nur https. */
const LINK = /\]\(([^)\s]*)\)/g;
const ANGABEN = ['typ', 'person', 'felder', 'kontakte', 'ohne', 'nur', 'hinweis', 'beschriftungen'];
/** Feldtypen, die die Seite nicht zeigt: Passwörter nie, Tabellen haben keinen eigenen Wert. */
const NICHT_ZEIGEN = new Set(['passwort', 'tabelle']);

const istObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function hinweisFehler(v: unknown, wo: string, f: string[]): string | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== 'string' || !v.trim() || v.length > NOTFALL_HINWEIS_MAX) {
    f.push(t('gemeinsam.notfalluebersicht.hinweis', { wo, max: NOTFALL_HINWEIS_MAX }));
    return undefined;
  }
  for (const m of v.matchAll(LINK)) if (!/^https:\/\/[^\s]+$/.test(m[1])) f.push(t('gemeinsam.notfalluebersicht.link', { wo, wert: m[1] }));
  return v.trim();
}

/** Eine Liste von Feldschlüsseln einer Angabe (`person`, `felder` …): Form, vorhanden, passende Feldart. */
function feldListe(
  a: Record<string, unknown>,
  name: string,
  o: {
    wo: string;
    typ: string;
    felder: readonly NotfallFeldInfo[];
    pflicht: boolean;
    max: number;
    passt(x: NotfallFeldInfo): boolean;
    falsch: string;
  },
  f: string[],
): string[] {
  const v = a[name];
  if (v === undefined && !o.pflicht) return [];
  if (!Array.isArray(v) || !v.length || v.length > o.max || !v.every((x) => typeof x === 'string' && SCHLUESSEL.test(x))) {
    f.push(t('gemeinsam.notfalluebersicht.feldliste', { wo: o.wo, name, max: o.max }));
    return [];
  }
  const keys = [...new Set(v as string[])];
  for (const k of keys) {
    const x = o.felder.find((y) => y.key === k);
    if (!x) f.push(t('gemeinsam.notfalluebersicht.feld', { wo: o.wo, name, wert: k, typ: o.typ }));
    else if (!o.passt(x)) f.push(o.falsch.replace('{wert}', k));
  }
  return keys;
}

/** `nur`: ein Auswahlfeld des Typs und Werte aus seinen Optionen. */
function nurAngabe(n: unknown, wo: string, felder: readonly NotfallFeldInfo[], f: string[]): NotfallAngabe['nur'] {
  if (n === undefined) return undefined;
  const x = istObj(n) && typeof n.feld === 'string' ? felder.find((y) => y.key === n.feld) : undefined;
  if (!istObj(n) || Object.keys(n).some((k) => k !== 'feld' && k !== 'werte') || !x || x.typ !== 'auswahl') {
    f.push(t('gemeinsam.notfalluebersicht.nur', { wo }));
    return undefined;
  }
  const werte = Array.isArray(n.werte) ? n.werte : [];
  if (!werte.length || werte.length > NOTFALL_NUR_MAX || !werte.every((w) => typeof w === 'string')) {
    f.push(t('gemeinsam.notfalluebersicht.nur-werte', { wo, max: NOTFALL_NUR_MAX }));
    return undefined;
  }
  const unbekannt = (werte as string[]).filter((w) => !(x.optionen ?? []).includes(w));
  if (unbekannt.length) {
    f.push(t('gemeinsam.notfalluebersicht.nur-option', { wo, wert: unbekannt.join(', ') }));
    return undefined;
  }
  return { feld: x.key, werte: werte as string[] };
}

/** `beschriftungen`: je weiterer Sprache nur `hinweis`. */
function hinweisSprachen(v: unknown, wo: string, f: string[]): NonNullable<NotfallAngabe['beschriftungen']> {
  const aus: NonNullable<NotfallAngabe['beschriftungen']> = {};
  if (v === undefined) return aus;
  if (!istObj(v)) {
    f.push(t('gemeinsam.notfalluebersicht.beschriftungen', { wo }));
    return aus;
  }
  for (const [s, b] of Object.entries(v)) {
    if (!SPRACHE.test(s) || s === 'de' || !istObj(b) || Object.keys(b).some((k) => k !== 'hinweis')) {
      f.push(t('gemeinsam.notfalluebersicht.beschriftungen', { wo }));
      continue;
    }
    const h = hinweisFehler(b.hinweis, `${wo} beschriftungen.${s}`, f);
    if (h) aus[s] = { hinweis: h };
  }
  return aus;
}

/** Eine Angabe; `null`, wenn es den Typ im Paket nicht gibt. */
function pruefeAngabe(
  a: Record<string, unknown>,
  wo: string,
  typen: ReadonlyMap<string, readonly NotfallFeldInfo[]>,
  f: string[],
): NotfallAngabe | null {
  const fremd = Object.keys(a).filter((k) => !ANGABEN.includes(k));
  if (fremd.length) f.push(t('gemeinsam.notfalluebersicht.unbekannt', { wo, wert: fremd.join(', ') }));
  const typ = typeof a.typ === 'string' ? a.typ : '';
  const felder = typen.get(typ);
  if (!felder) {
    f.push(t('gemeinsam.notfalluebersicht.typ', { wo, wert: typ }));
    return null;
  }
  const verweis = (x: NotfallFeldInfo) => x.typ === 'referenz';
  const keinVerweis = (name: string) => t('gemeinsam.notfalluebersicht.kein-verweis', { wo, name, wert: '{wert}' });
  const o = { wo, typ, felder };
  const person = feldListe(a, 'person', { ...o, pflicht: true, max: 5, passt: verweis, falsch: keinVerweis('person') }, f);
  const zeigen = feldListe(
    a,
    'felder',
    {
      ...o,
      pflicht: true,
      max: NOTFALL_FELDER_MAX,
      passt: (x) => !NICHT_ZEIGEN.has(x.typ),
      falsch: t('gemeinsam.notfalluebersicht.nicht-zeigen', { wo, wert: '{wert}' }),
    },
    f,
  );
  const kontakte = feldListe(a, 'kontakte', { ...o, pflicht: false, max: 5, passt: verweis, falsch: keinVerweis('kontakte') }, f);
  const ohne = feldListe(a, 'ohne', { ...o, pflicht: false, max: 5, passt: () => true, falsch: '' }, f);
  const nur = nurAngabe(a.nur, wo, felder, f);
  const hinweis = hinweisFehler(a.hinweis, wo, f);
  const beschriftungen = hinweisSprachen(a.beschriftungen, wo, f);
  return {
    typ,
    person,
    felder: zeigen,
    ...(kontakte.length ? { kontakte } : {}),
    ...(ohne.length ? { ohne } : {}),
    ...(nur ? { nur } : {}),
    ...(hinweis ? { hinweis } : {}),
    ...(Object.keys(beschriftungen).length ? { beschriftungen } : {}),
  };
}

/**
 * Prüft `inhalt.notfall` eines Pakets gegen seine eigenen Mappentypen. Streng wie Ablago beim Installieren: unbekannte
 * Angaben, fremde Typen, Felder, die es nicht gibt, und Verweise, die nicht auf eine Mappe zeigen, sind Fehler.
 * `typen`: Schlüssel des eigenen Typs → seine Felder. Die Angaben kommen mit dem Schlüssel zurück (ohne Paket).
 */
export function pruefeNotfall(
  roh: unknown,
  typen: ReadonlyMap<string, readonly NotfallFeldInfo[]>,
): { angaben: NotfallAngabe[]; fehler: string[] } {
  const f: string[] = [];
  if (!Array.isArray(roh) || !roh.every(istObj)) return { angaben: [], fehler: [t('gemeinsam.notfalluebersicht.liste')] };
  if (roh.length > NOTFALL_ANGABEN_MAX) f.push(t('gemeinsam.notfalluebersicht.zu-viele', { max: NOTFALL_ANGABEN_MAX }));
  const angaben: NotfallAngabe[] = [];
  for (const [i, a] of roh.slice(0, NOTFALL_ANGABEN_MAX).entries()) {
    const x = pruefeAngabe(a, `[${i}]`, typen, f);
    if (!x) continue;
    if (angaben.some((y) => y.typ === x.typ)) f.push(t('gemeinsam.notfalluebersicht.typ-doppelt', { wo: `[${i}]`, wert: x.typ }));
    angaben.push(x);
  }
  return f.length ? { angaben: [], fehler: f } : { angaben, fehler: [] };
}

/** Gilt die Mappe noch und gehört sie auf die Seite? `ohne`: kein Feld ausgefüllt; `nur`: Auswahl passt. */
export function zeigtNotfall(a: Pick<NotfallAngabe, 'ohne' | 'nur'>, werte: Werte): boolean {
  const gefuellt = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== false && !(Array.isArray(v) && !v.length);
  if ((a.ohne ?? []).some((k) => gefuellt(werte[k]))) return false;
  if (a.nur) {
    const v = werte[a.nur.feld];
    const liste = Array.isArray(v) ? v : [v];
    if (!liste.some((x) => typeof x === 'string' && a.nur!.werte.includes(x))) return false;
  }
  return true;
}

/** Hinweis in der Sprache der Seite, sonst der deutsche. */
export function notfallHinweis(a: Pick<NotfallAngabe, 'hinweis' | 'beschriftungen'>, sprache: string): string | undefined {
  return a.beschriftungen?.[sprache]?.hinweis ?? a.beschriftungen?.[sprache.split('-')[0]]?.hinweis ?? a.hinweis;
}

/** Eine Gruppe der Seite: ein Mappentyp mit den Mappen dieser Person, die noch gelten. */
export interface NotfallGruppe {
  typId: string;
  /** Felder in der Reihenfolge der Angabe – nur solche, die der Mappentyp (noch) hat. */
  felder: string[];
  hinweis?: string;
  /** Paket, aus dem die Angabe stammt. */
  paket: string;
  mappen: Array<{ id: string; titel: string; werte: Werte }>;
}

/** Ein Kontakt unter „Wen anrufen“: Telefon- und E-Mail-Felder der Mappe, und wofür er auf der Seite steht. */
export interface NotfallKontakt {
  id: string;
  titel: string;
  typId: string;
  /** Nur Felder mit dem Format Telefon oder E-Mail. */
  werte: Werte;
  /** Wo er vorkommt: Mappe und Verweisfeld (z. B. Vorsorgevollmacht → Bevollmächtigt). */
  wegen: Array<{ mappeId: string; typId: string; feld: string }>;
}

/** Antwort von `GET /api/mappen/:id/notfall`. Nur, was die lesende Person sehen darf. */
export interface NotfallUebersicht {
  person: { id: string; titel: string; typId: string };
  gruppen: NotfallGruppe[];
  kontakte: NotfallKontakt[];
  /** Titel der Mappen, auf die die gezeigten Felder verweisen (nicht lesbare ohne Titel). */
  bezuege: Record<string, MappenBezug>;
  /** Mappen, die die Person nicht lesen darf: nur ihre Anzahl. */
  verborgen: number;
}
