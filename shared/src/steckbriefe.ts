/**
 * Steckbriefe (#2331, `inhalt.steckbriefe`): Ein Paket beschreibt verbreitete Standardbriefe wie den Rentenbescheid –
 * Titel, Aussteller und typische Formulierungen, dazu Werte (Art = Rente) und die Wörter, hinter denen Datum, Betrag und
 * Aktenzeichen stehen. Passt ein Steckbrief ganz, gilt sein Mappentyp als sicher, auch wenn es noch keine Mappe dieses Typs
 * gibt. Alles sind Angaben, kein Code; geprüft wird beim Installieren und in der Registry.
 *
 * Streng, damit „sicher“ nie falsch ist: Ein Titel muss als Überschrift auf der ersten Seite stehen, ein Aussteller muss
 * genannt sein, genug Merkmale müssen im Text stehen und kein Ausschluss. Passen Steckbriefe verschiedener Mappentypen,
 * zählt keiner – dann fragt Ablago nach.
 */
import { ueberschriftFund } from './erkennung';
import type { Steckbrief } from './steckbrief';
import { t } from './texte';

/** Ab dieser Version kennt Ablago `inhalt.steckbriefe`; ältere übergehen die Angabe still. */
export const DMS_STECKBRIEFE_AB = '0.357.0';
/** Gewicht eines passenden Steckbriefs: allein „sicher“ (SICHER_AB). */
export const STECKBRIEF_SICHERHEIT = 0.9;

const STECKBRIEFE_MAX = 60;
const WOERTER_MAX = 30;
const FELDER_MAX = 20;
const WORT_MIN = 3;
const WORT_MAX = 100;
const NAME_MAX = 80;
/** So viele Merkmale müssen mindestens stehen: mit Aussteller zwei, ohne drei. */
const MERKMALE_MIT_AUSSTELLER = 2;
const MERKMALE_OHNE_AUSSTELLER = 3;

/** Was die Prüfung von einem Feld des eigenen Mappentyps wissen muss. */
export interface SteckbriefFeld {
  key: string;
  typ: string;
  optionen?: readonly string[];
}

const SCHLUESSEL = /^[a-z][a-z0-9_]{0,59}$/;
const ANGABEN = ['schluessel', 'name', 'typ', 'titel', 'aussteller', 'merkmale', 'mindestens', 'ohne', 'werte', 'woerter', 'offen'];
const istObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Für den Vergleich im Text: klein, nur Buchstaben und Ziffern, dazwischen je ein Leerzeichen; Trennung am Zeilenende weg. */
const woertlich = (s: string) =>
  s
    .replace(/(\p{Ll})-\s*\n\s*(\p{Ll})/gu, '$1$2')
    .toLocaleLowerCase('de-DE')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** Liste von Wörtern oder Wendungen, jede 3 bis 100 Zeichen, keine doppelt. */
function wortliste(v: unknown, wo: string, f: string[]): string[] {
  const l = Array.isArray(v) ? v : null;
  const ok =
    l &&
    l.length &&
    l.length <= WOERTER_MAX &&
    l.every((x) => typeof x === 'string' && x.trim().length >= WORT_MIN && x.length <= WORT_MAX);
  if (!ok) {
    f.push(t('gemeinsam.steckbriefe.wortliste', { wo, max: WOERTER_MAX, min: WORT_MIN, laenge: WORT_MAX }));
    return [];
  }
  const erg = (l as string[]).map((x) => x.trim());
  // Verglichen wird ohne Satzzeichen: „Kfz-Steuer“ und „Kfz Steuer“ sind dasselbe Merkmal und zählen nicht zweimal.
  if (new Set(erg.map(woertlich)).size !== erg.length || erg.some((x) => !woertlich(x))) f.push(t('gemeinsam.steckbriefe.doppelt', { wo }));
  return erg;
}

function pruefeWerte(v: unknown, felder: readonly SteckbriefFeld[] | null, wo: string, f: string[]): Record<string, string> {
  if (!istObj(v) || Object.keys(v).length > FELDER_MAX) {
    f.push(t('gemeinsam.steckbriefe.objekt', { wo, max: FELDER_MAX }));
    return {};
  }
  const erg: Record<string, string> = {};
  for (const [k, wert] of Object.entries(v)) {
    const feld = felder ? felder.find((x) => x.key === k) : { key: k, typ: 'auswahl', optionen: [String(wert)] };
    if (feld?.typ !== 'auswahl') f.push(t('gemeinsam.steckbriefe.kein-auswahlfeld', { wo, wert: k }));
    else if (typeof wert !== 'string' || !feld.optionen?.includes(wert))
      f.push(t('gemeinsam.steckbriefe.option', { wo, feld: k, wert: String(wert) }));
    else erg[k] = wert;
  }
  return erg;
}

function pruefeWoerter(v: unknown, felder: readonly SteckbriefFeld[] | null, wo: string, f: string[]): Record<string, string[]> {
  if (!istObj(v) || Object.keys(v).length > FELDER_MAX) {
    f.push(t('gemeinsam.steckbriefe.objekt', { wo, max: FELDER_MAX }));
    return {};
  }
  const erg: Record<string, string[]> = {};
  for (const [k, liste] of Object.entries(v)) {
    const feld = felder ? felder.find((x) => x.key === k) : { key: k, typ: 'text' };
    if (!feld || feld.typ === 'referenz' || feld.typ === 'passwort' || feld.typ === 'tabelle')
      f.push(t('gemeinsam.steckbriefe.feld', { wo, wert: k }));
    else erg[k] = wortliste(liste, `${wo}.${k}`, f);
  }
  return erg;
}

/** Felder, die leer bleiben: eigene Felder des Mappentyps, ohne Vorgabe unter `werte` oder `woerter`. */
function pruefeOffen(a: Record<string, unknown>, felder: readonly SteckbriefFeld[] | null, wo: string, f: string[]): string[] {
  const l = Array.isArray(a.offen) && a.offen.length <= FELDER_MAX ? (a.offen as unknown[]) : [null];
  const belegt = [a.werte, a.woerter].flatMap((x) => (istObj(x) ? Object.keys(x) : []));
  for (const k of l)
    if (typeof k !== 'string' || belegt.includes(k) || (felder && !felder.some((x) => x.key === k)))
      f.push(t('gemeinsam.steckbriefe.offen', { wo, wert: String(k) }));
  return l.filter((k): k is string => typeof k === 'string');
}

function pruefeMindestens(v: unknown, merkmale: number, mitAussteller: boolean, wo: string, f: string[]): number {
  const min = mitAussteller ? MERKMALE_MIT_AUSSTELLER : MERKMALE_OHNE_AUSSTELLER;
  const n = v === undefined ? min : v;
  if (!Number.isInteger(n) || (n as number) < min || (n as number) > merkmale) {
    f.push(t('gemeinsam.steckbriefe.mindestens', { wo, min, max: merkmale }));
    return min;
  }
  return n as number;
}

/**
 * Felder des Mappentyps. `null`: Er gehört dem ergänzten Paket (#2441), seine Felder kennt erst die Installation – dort
 * steht ein Hinweis, wenn etwas fehlt. `undefined`: Es gibt ihn nicht.
 */
function felderVon(typ: string, typen: ReadonlyMap<string, readonly SteckbriefFeld[]>, fremd: string | undefined) {
  if (fremd && typ.startsWith(`${fremd}:`) && SCHLUESSEL.test(typ.slice(fremd.length + 1))) return null;
  return typen.get(typ);
}

function pruefeEinen(
  a: Record<string, unknown>,
  typen: ReadonlyMap<string, readonly SteckbriefFeld[]>,
  wo: string,
  f: string[],
  fremd: string | undefined,
): Steckbrief {
  for (const k of Object.keys(a)) if (!ANGABEN.includes(k)) f.push(t('gemeinsam.steckbriefe.unbekannt', { wo, wert: k }));
  const schluessel = typeof a.schluessel === 'string' ? a.schluessel : '';
  if (!SCHLUESSEL.test(schluessel)) f.push(t('gemeinsam.steckbriefe.schluessel', { wo }));
  const name = typeof a.name === 'string' ? a.name.trim() : '';
  if (!name || name.length > NAME_MAX) f.push(t('gemeinsam.steckbriefe.name', { wo, max: NAME_MAX }));
  const typ = typeof a.typ === 'string' ? a.typ : '';
  const felder = felderVon(typ, typen, fremd);
  if (felder === undefined) f.push(t('gemeinsam.steckbriefe.typ', { wo, wert: typ }));
  const merkmale = wortliste(a.merkmale, `${wo}.merkmale`, f);
  const aussteller = a.aussteller === undefined ? undefined : wortliste(a.aussteller, `${wo}.aussteller`, f);
  return {
    schluessel,
    name,
    typ,
    titel: wortliste(a.titel, `${wo}.titel`, f),
    ...(aussteller ? { aussteller } : {}),
    merkmale,
    mindestens: pruefeMindestens(a.mindestens, merkmale.length, !!aussteller, wo, f),
    ...(a.ohne === undefined ? {} : { ohne: wortliste(a.ohne, `${wo}.ohne`, f) }),
    ...(a.werte === undefined ? {} : { werte: pruefeWerte(a.werte, felder ?? null, `${wo}.werte`, f) }),
    ...(a.woerter === undefined ? {} : { woerter: pruefeWoerter(a.woerter, felder ?? null, `${wo}.woerter`, f) }),
    ...(a.offen === undefined ? {} : { offen: pruefeOffen(a, felder ?? null, `${wo}.offen`, f) }),
  };
}

/**
 * Prüft den Inhalt von `inhalt.steckbriefe` gegen die eigenen Mappentypen des Pakets. Streng: unbekannte Angaben sind Fehler.
 * `ergaenzt`: Paket, dessen Mappentypen (`paket:schluessel`) ebenfalls erlaubt sind (#2441).
 */
export function pruefeSteckbriefe(
  roh: readonly Record<string, unknown>[],
  typen: ReadonlyMap<string, readonly SteckbriefFeld[]>,
  ergaenzt?: string,
): { steckbriefe: Steckbrief[]; fehler: string[] } {
  const fehler: string[] = [];
  if (roh.length > STECKBRIEFE_MAX) fehler.push(t('gemeinsam.steckbriefe.zu-viele', { max: STECKBRIEFE_MAX }));
  const steckbriefe = roh.slice(0, STECKBRIEFE_MAX).map((a, i) => pruefeEinen(a, typen, `[${i + 1}]`, fehler, ergaenzt));
  const gesehen = new Set<string>();
  for (const s of steckbriefe) {
    if (gesehen.has(s.schluessel)) fehler.push(t('gemeinsam.steckbriefe.schluessel-doppelt', { wert: s.schluessel }));
    gesehen.add(s.schluessel);
  }
  return fehler.length ? { steckbriefe: [], fehler } : { steckbriefe, fehler };
}

/** Ein passender Steckbrief: Mappentyp in Ablago, gefundener Titel und wie viele Merkmale im Dokument stehen. */
export interface SteckbriefFund {
  steckbrief: Steckbrief;
  typId: string;
  wort: string;
  fundstelle: string;
  gefunden: number;
}

/** Passt der Steckbrief zum Text? `t` ist der ganze Text nach `woertlich`, mit Leerzeichen am Rand. */
function passt(s: Steckbrief, text: string, t: string): Omit<SteckbriefFund, 'typId'> | null {
  const hat = (w: string) => t.includes(` ${woertlich(w)} `);
  if (s.aussteller && !s.aussteller.some(hat)) return null;
  if (s.ohne?.some(hat)) return null;
  const gefunden = s.merkmale.filter(hat).length;
  if (gefunden < s.mindestens) return null;
  const f = ueberschriftFund(text, s.titel);
  return f ? { steckbrief: s, wort: f.wort, fundstelle: f.fundstelle, gefunden } : null;
}

/**
 * Der Steckbrief, der zum Dokument passt – aus allen installierten Paketen, nur für Mappentypen, die es gibt. Mehrere für
 * denselben Typ: der mit den meisten Merkmalen; mehrere für verschiedene Typen: keiner.
 */
export function steckbriefFund(
  text: string,
  pakete: ReadonlyArray<{ id?: string; typen: Record<string, string>; steckbriefe?: Steckbrief[] }>,
): SteckbriefFund | null {
  if (!pakete.some((p) => p.steckbriefe?.length)) return null;
  const t = ` ${woertlich(text)} `;
  // Ein Länderteil nennt Mappentypen des Pakets, das er ergänzt, als `paket:schluessel` (#2441).
  const typVon = (p: (typeof pakete)[number], typ: string) => {
    const [paket, schluessel] = typ.split(':');
    return schluessel === undefined ? p.typen[typ] : pakete.find((x) => x.id === paket)?.typen[schluessel];
  };
  const funde = pakete.flatMap((p) =>
    (p.steckbriefe ?? []).flatMap((s) => {
      const typId = typVon(p, s.typ);
      const f = typId ? passt(s, text, t) : null;
      return f && typId ? [{ ...f, typId }] : [];
    }),
  );
  if (new Set(funde.map((f) => f.typId)).size !== 1) return null;
  return funde.reduce((a, b) => (b.gefunden > a.gefunden ? b : a));
}

/** Felder eines Typs mit den Wörtern des Steckbriefs vor dem Wert – vor den eigenen des Felds. */
export function mitSteckbrief<F extends { key: string; erkennung?: { woerter?: { vor?: string[] } } | null }, T extends { felder: F[] }>(
  typ: T,
  s: Pick<Steckbrief, 'woerter'>,
): T {
  if (!s.woerter) return typ;
  const felder = typ.felder.map((f) => {
    const vor = s.woerter?.[f.key];
    if (!vor) return f;
    const w = f.erkennung?.woerter;
    return { ...f, erkennung: { ...f.erkennung, woerter: { ...w, vor: [...new Set([...vor, ...(w?.vor ?? [])])] } } };
  });
  return { ...typ, felder };
}
