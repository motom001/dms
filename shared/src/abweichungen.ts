/**
 * Felder je nach Mappe anders (#2655): Unter einer Bedingung heißt ein Feld anders, hat einen anderen Hilfetext, steht
 * oben, ist Pflicht oder ist nicht zu sehen – z. B. im Vertrag bei Vertragsart Miete „Vermieter“ statt „Anbieter“.
 *
 * - Dieselben Bedingungen wie „Anzeigen, wenn …“ (anzeige.ts); ohne gültige Bedingung gilt die Abweichung nicht.
 * - Treffen mehrere Abweichungen eines Felds zu, gilt je Angabe die erste.
 * - Kennung und Wert bleiben. Nur Formular und Prüfung der Mappe nutzen den abweichenden Typ (`typBeiWerten`); Listen,
 *   Suche, Export, Titel-Vorlage und Schnittstelle nennen das Feld überall gleich.
 */
import type { Anzeigeregel, Feld, Feldabweichung, MappentypDaten, Register } from './model';

/** Erste Ablago-Version mit Abweichungen (Paket: `abweichungen`); #2655. */
export const DMS_ABWEICHUNGEN_AB = '0.359.0';
/** Höchstens so viele je Feld – und so viele Plätze oben. */
export const ABWEICHUNGEN_MAX = 10;
export const OBEN_MAX = 9;

type MitRegeln<R> = { anzeigen?: R; abweichungen?: Array<{ wenn: R }> };

/** Alle Regeln eines Felds: „Anzeigen, wenn …“ und die Bedingungen seiner Abweichungen. */
export const feldRegeln = <R>(f: MitRegeln<R>): Array<R | undefined> => [
  f.anzeigen,
  ...(Array.isArray(f.abweichungen) ? f.abweichungen.map((a) => a.wenn) : []),
];

/** Dieselben Regeln ersetzt (`fn` gibt dasselbe Objekt zurück, wo nichts zu tun ist); ohne Änderung dasselbe Feld. */
export function mitFeldRegeln<R, F extends MitRegeln<R>>(f: F, fn: (r: R) => R): F {
  const anzeigen = f.anzeigen && fn(f.anzeigen);
  const abweichungen = Array.isArray(f.abweichungen)
    ? f.abweichungen.map((a) => {
        const wenn = fn(a.wenn);
        return wenn === a.wenn ? a : { ...a, wenn };
      })
    : undefined;
  const gleich = anzeigen === f.anzeigen && (abweichungen ?? []).every((a, i) => a === f.abweichungen![i]);
  return gleich ? f : { ...f, ...(anzeigen ? { anzeigen } : {}), ...(abweichungen ? { abweichungen } : {}) };
}

/** Kann das Feld überhaupt Pflicht sein? Wie beim Haken „Pflicht“. */
export const kannPflicht = (f: Pick<Feld, 'typ' | 'berechnetVon' | 'ausgeblendet'>): boolean =>
  f.typ !== 'tabelle' && f.typ !== 'zusammengesetzt' && f.typ !== 'janein' && !f.berechnetVon && !f.ausgeblendet;

/** Beschriftung des Felds in weiteren Sprachen: wo die Abweichung einen Text setzt, gilt nur ihrer – nie der allgemeine. */
function beschriftungenMit(f: Feld, a: Pick<Feldabweichung, 'label' | 'hilfe' | 'beschriftungen'>): Feld['beschriftungen'] {
  const aus: Record<string, Record<string, unknown>> = {};
  for (const sprache of new Set([...Object.keys(f.beschriftungen ?? {}), ...Object.keys(a.beschriftungen ?? {})])) {
    const teile = { ...(f.beschriftungen as Record<string, object> | undefined)?.[sprache] } as Record<string, unknown>;
    const eigene = (a.beschriftungen as Record<string, Record<string, unknown>> | undefined)?.[sprache] ?? {};
    for (const k of ['label', 'hilfe'] as const) {
      if (a[k] === undefined) continue;
      delete teile[k];
      if (eigene[k]) teile[k] = eigene[k];
    }
    if (Object.keys(teile).length) aus[sprache] = teile;
  }
  return Object.keys(aus).length ? (aus as Feld['beschriftungen']) : undefined;
}

/** Die Umkehrung einer Regel: aus „A und B“ wird „nicht A oder nicht B“. */
const umgekehrt = (r: Anzeigeregel): Anzeigeregel => ({
  modus: r.modus === 'eine' ? 'alle' : 'eine',
  bedingungen: r.bedingungen.map(({ nicht, ...b }) => (nicht ? b : { ...b, nicht: true })),
});

/** Das Feld mit seinen zutreffenden Abweichungen und dem Platz oben (0 = bleibt, wo es ist). */
function feldMit(f: Feld, treffer: Feldabweichung[]): { feld: Feld; oben: number } {
  let feld = f;
  for (const k of ['label', 'hilfe'] as const) {
    const a = treffer.find((x) => x[k] !== undefined);
    if (a) feld = { ...feld, [k]: a[k], beschriftungen: beschriftungenMit(feld, { [k]: a[k], beschriftungen: a.beschriftungen }) };
  }
  // Nicht zeigen: Die Bedingung trifft gerade zu, ihre Umkehrung also nicht – der Rest geht wie bei „Anzeigen, wenn …“.
  const verborgen = treffer.find((x) => x.verbergen);
  if (verborgen) return { feld: { ...feld, anzeigen: umgekehrt(verborgen.wenn) }, oben: 0 };
  if (!feld.pflicht && kannPflicht(f) && treffer.some((x) => x.pflicht)) feld = { ...feld, pflicht: true };
  return { feld, oben: f.ausgeblendet ? 0 : (treffer.find((x) => x.oben)?.oben ?? 0) };
}

/** Register ohne die Felder, die nach oben gehen; ein Abschnitt, der mit einem davon begann, beginnt beim nächsten Feld. */
function ohneFelder(r: Register, weg: Set<string>, reihe: string[]): Register {
  if (!r.felder?.some((k) => weg.has(k))) return r;
  const alle = reihe.filter((k) => r.felder!.includes(k));
  const starts = new Set((r.abschnitte ?? []).map((a) => a.vor));
  const abschnitte = r.abschnitte?.flatMap((a) => {
    if (!weg.has(a.vor)) return [a];
    for (let i = alle.indexOf(a.vor) + 1; i > 0 && i < alle.length && !starts.has(alle[i]); i++)
      if (!weg.has(alle[i])) return [{ ...a, vor: alle[i] }];
    return [];
  });
  return { ...r, felder: r.felder.filter((k) => !weg.has(k)), ...(abschnitte ? { abschnitte } : {}) };
}

/**
 * Der Typ, wie ihn eine Mappe zeigt: `gilt` sagt, ob die Bedingung einer Abweichung zutrifft. Felder mit Platz oben
 * stehen am Anfang des ersten Feldregisters, vor allen Abschnitten. Trifft keine zu, kommt derselbe Typ zurück.
 */
export function wendeAbweichungenAn<T extends Pick<MappentypDaten, 'felder'> & { register?: Register[] }>(
  typ: T,
  register: Register[],
  gilt: (a: Feldabweichung) => boolean,
): T {
  const oben: Array<{ key: string; platz: number }> = [];
  let anders = false;
  const felder = typ.felder.map((f) => {
    const treffer = (f.abweichungen ?? []).filter(gilt);
    if (!treffer.length) return f;
    anders = true;
    const x = feldMit(f as Feld, treffer);
    if (x.oben) oben.push({ key: f.key, platz: x.oben });
    return x.feld;
  });
  if (!anders) return typ;
  const ziel = register.find((r) => r.art === 'felder' && !r.ausgeblendet);
  if (!oben.length || !ziel) return { ...typ, felder };
  const vorn = oben.sort((a, b) => a.platz - b.platz).map((x) => x.key);
  const weg = new Set(vorn);
  const reihe = typ.felder.map((f) => f.key);
  return {
    ...typ,
    felder: [...vorn.map((k) => felder.find((f) => f.key === k)!), ...felder.filter((f) => !weg.has(f.key))],
    register: register.map((r) => {
      const ohne = ohneFelder(r, weg, reihe);
      return r === ziel ? { ...ohne, felder: [...vorn, ...(ohne.felder ?? [])] } : ohne;
    }),
  };
}
