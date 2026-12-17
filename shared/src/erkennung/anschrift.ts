/**
 * Absender über die Anschrift (#1897): Steht in der Absenderzeile über dem Anschriftfeld oder im Briefkopf eine Anschrift,
 * ist das die des Ausstellers – auch wenn sein Name dort anders lautet („MVZ Nord“ statt „Klinikum Musterstadt“). Ablago
 * vergleicht sie mit den Anschriften angelegter Mappen (Straße, Hausnummer, PLZ nach der Erkennungsart der Felder).
 * Gleich ist eine Anschrift, wenn PLZ und Straße (ohne „Str.“/„Straße“, Groß-/Kleinschreibung, Leerzeichen) gleich sind
 * und die Hausnummer – wenn beide eine haben.
 */
import type { Mappentyp } from '../model';
import type { Briefkopf } from './angaben';
import { artVon } from './arten';
import { wertMuster } from './abgleich';

/** Straße vergleichbar: klein, ohne Leerzeichen, Punkte und Bindestriche, „straße“/„str.“ gleich. */
const strasseNorm = (s: string) =>
  s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/str(\.|asse)?(?=$|\s|\d)/g, 'str')
    .replace(/[\s.-]/g, '');

const hausnummerNorm = (s: string) => s.toLowerCase().replace(/\s/g, '');

/** Erster Text eines Felds der Art `art` (auch aus einer Liste). */
function wertDerArt(typ: Pick<Mappentyp, 'felder'>, werte: Record<string, unknown>, art: string): string | null {
  for (const f of typ.felder) {
    if (artVon(f) !== art) continue;
    const w = [werte[f.key]].flat().find((x) => typeof x === 'string' && x.trim());
    if (typeof w === 'string') return w.trim();
  }
  return null;
}

/** Passt die Anschrift einer Mappe (ihre Felder Straße, Hausnummer, PLZ) zum Briefkopf? */
export function anschriftPasst(b: Briefkopf, typ: Pick<Mappentyp, 'felder'>, werte: Record<string, unknown>): boolean {
  if (!b.plz || !b.strasse) return false;
  const plz = wertDerArt(typ, werte, 'plz');
  const strasse = wertDerArt(typ, werte, 'strasse');
  if (!plz || !strasse || plz.replace(/\s/g, '') !== b.plz) return false;
  // Straße mit Hausnummer in einem Feld („Am Wasserturm 3“): die Hausnummer gehört dann zur Straße.
  const nr = wertDerArt(typ, werte, 'hausnummer');
  const [s, n] = nr ? [strasse, nr] : splitHausnummer(strasse);
  if (strasseNorm(s) !== strasseNorm(b.strasse)) return false;
  return !n || !b.hausnummer || hausnummerNorm(n) === hausnummerNorm(b.hausnummer);
}

function splitHausnummer(s: string): [string, string | null] {
  const m = /^(.*?)\s+(\d+\s*[a-zA-Z]?(?:\s*[-/]\s*\d+\s*[a-zA-Z]?)?)$/.exec(s);
  return m ? [m[1], m[2]] : [s, null];
}

/**
 * Empfänger aus dem Anschriftfeld (#1897): die eine eigene Mappe (Person des Haushalts), deren Name in den ersten Zeilen
 * steht – nicht in der Absenderzeile. Stehen dort zwei („Lena und Jonas Muster“ zählt nicht, „Familie Muster“ auch
 * nicht), ist es keiner.
 */
export function empfaengerAus(
  text: string,
  eigene: ReadonlyArray<{ mappeId: string; namen: string[] }>,
  absenderzeile?: string,
): string | null {
  const kopf = text
    .split(/\r?\n/)
    .slice(0, 25)
    .filter((z) => !absenderzeile || !z.includes(absenderzeile.trim()))
    .join('\n');
  const ids = new Set(eigene.filter((e) => e.namen.some((n) => wertMuster(n, 'name')?.test(kopf))).map((e) => e.mappeId));
  return ids.size === 1 ? [...ids][0] : null;
}

/** Zeilen, die den Patienten bzw. die versicherte Person nennen (#1902): „Patient: …“, „Versicherte Person: …“. */
const PATIENT_ZEILE =
  /^[ \t]*(?:Patient(?:in)?|Patient\/in|Versicherte(?:r)?(?:[ \t]+Person)?|Behandelte[ \t]+Person|Name[ \t]+des[ \t]+Patienten)[ \t]*:[ \t]*(.+)$/gimu;

/**
 * Wo ein Brief die Person nennt, um die es geht (#1902): die Zeilen „Patient: …“ – die Rechnung für ein Kind geht an die
 * Eltern, dann sagt das Anschriftfeld nichts –, sonst die ersten Zeilen ohne die Absenderzeile (das Anschriftfeld).
 */
export function personenZone(text: string, absenderzeile?: string): string {
  const patient = [...text.matchAll(PATIENT_ZEILE)].map((m) => m[1]).join('\n');
  if (patient) return patient;
  return text
    .split(/\r?\n/)
    .slice(0, 25)
    .filter((z) => !absenderzeile || !z.includes(absenderzeile.trim()))
    .join('\n');
}

/** Der Text ohne die Zeilen „Patient: …“ (#1902): Der Patient ist nie der Aussteller. */
export const ohnePatientenzeilen = (text: string): string => text.replace(PATIENT_ZEILE, '');

/** Ob der Name in der Zone steht – wie im Anschriftfeld (#1897). */
export const nameIn = (zone: string, name: string): boolean => !!name.trim() && !!wertMuster(name, 'name')?.test(zone);
