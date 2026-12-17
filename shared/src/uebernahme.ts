/**
 * Vorschläge in die verknüpfte Mappe (#1717): Strukturierte Papiere pflegen die Daten einer anderen Mappe – die
 * Zulassungsbescheinigung das Fahrzeug, ein HU-Bericht dessen „Nächste HU“. Am Verweisfeld steht, welche Felder dieser
 * Mappe auf welche Felder des Ziels wirken:
 *
 * ```yaml
 * - key: fahrzeug
 *   typ: referenz
 *   ziel: fahrzeug
 *   uebernehmen: { felder: { kennzeichen: kennzeichen, naechste_hu: hu_faellig }, pruefen: { fin: fin }, datum: ausgestellt_am }
 * ```
 *
 * Kurz geht auch `uebernehmen: { kennzeichen: kennzeichen }` (nur Felder).
 *
 * - Ist das Zielfeld leer, schlägt Ablago den Wert vor, angehakt. Steht dort etwas anderes, erscheint „Neuer Wert laut
 *   … vom …“ – nicht angehakt. Ablago überschreibt nie stillschweigend; geändert wird erst beim Speichern, was die
 *   Person angehakt lässt, mit ihren Rechten am Ziel.
 * - Prüffelder (`pruefen`) schlagen nichts vor, sie warnen nur: „Die FIN im Dokument passt nicht zum Fahrzeug.“ Dann
 *   ist auch nichts angehakt.
 * - Nur das jüngste Papier zählt (`datum`): Gibt es eine andere Mappe dieses Typs mit neuerem Datum, die auf dasselbe
 *   Ziel zeigt, schlägt Ablago nichts vor und nennt sie.
 *
 * Reine Funktionen für Server, Oberfläche und Tests; die Werte des Ziels holt der Server mit den Rechten der Person.
 */
import type { Feld, Uebernahme, Wert } from './model/basis';
export type { Uebernahme } from './model/basis';
import { einzigesZiel } from './verweisziele';
import { passtZusammen } from './vorbelegen';
import { SCHLUESSEL } from './kennungen';
import { t } from './texte';

/** Ab dieser Version kennt Ablago `uebernehmen` (#1717); ältere übergehen die Angabe. */
export const DMS_UEBERNAHME_AB = '0.355.0';
/** Höchstzahl der Felder bzw. Prüffelder an einem Verweisfeld. */
export const UEBERNAHME_MAX = 50;

const paare = (v: unknown): Record<string, string> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const aus: Record<string, string> = {};
  for (const [hier, dort] of Object.entries(v as Record<string, unknown>)) {
    const d = typeof dort === 'string' ? dort.trim() : '';
    if (SCHLUESSEL.test(hier) && SCHLUESSEL.test(d) && Object.keys(aus).length < UEBERNAHME_MAX) aus[hier] = d;
  }
  return aus;
};

/** Eingabe (Paket, Schnittstelle) bereinigen; ohne ein gültiges Paar = keine Angabe. Kurzform: nur die Felder. */
export function bereinigeUebernahme(e: unknown): Uebernahme | undefined {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return undefined;
  const x = e as Record<string, unknown>;
  const lang = 'felder' in x || 'pruefen' in x || 'datum' in x;
  const felder = paare(lang ? x.felder : x);
  const pruefen = lang ? paare(x.pruefen) : {};
  if (!Object.keys(felder).length) return undefined;
  const datum = lang && typeof x.datum === 'string' && SCHLUESSEL.test(x.datum.trim()) ? x.datum.trim() : undefined;
  return { felder, ...(Object.keys(pruefen).length ? { pruefen } : {}), ...(datum ? { datum } : {}) };
}

/** Prüfung im Mappentyp: Verweis mit genau einem Zieltyp, Felder hier und dort, passende Feldarten, Datum hier. */
export function uebernahmeProbleme(felder: readonly Feld[], f: Feld, felderVon: (typId: string) => readonly Feld[] | undefined): string[] {
  const u = f.uebernehmen;
  if (!u) return [];
  const ziel = f.typ === 'referenz' ? einzigesZiel(f) : undefined;
  if (!ziel) return [t('gemeinsam.uebernahme.nur-verweis')];
  const dort = felderVon(ziel);
  const m: string[] = [];
  const hierFeld = (k: string) => felder.find((x) => x.key === k && x.key !== f.key && x.typ !== 'passwort');
  for (const [h, d] of Object.entries(u.felder)) {
    const quelle = hierFeld(h);
    const zielfeld = dort?.find((x) => x.key === d);
    if (!quelle) m.push(t('gemeinsam.uebernahme.feld-fehlt', { feld: h }));
    else if (dort && (!zielfeld || zielfeld.berechnetVon || zielfeld.system || !passtZusammen(quelle, zielfeld)))
      m.push(t('gemeinsam.uebernahme.ziel-passt-nicht', { feld: h, ziel: d }));
  }
  for (const [h, d] of Object.entries(u.pruefen ?? {}))
    if (!hierFeld(h) || (dort && !dort.some((x) => x.key === d && x.typ !== 'passwort')))
      m.push(t('gemeinsam.uebernahme.pruefen-fehlt', { feld: h, ziel: d }));
  if (u.datum && !felder.some((x) => x.key === u.datum && x.typ === 'datum'))
    m.push(t('gemeinsam.uebernahme.datum-fehlt', { feld: u.datum }));
  return m;
}

const leer = (w: unknown) => w === null || w === undefined || w === '' || (Array.isArray(w) && !w.length);
/** Gleich für den Vergleich: Text ohne Leerzeichen am Rand und ohne Groß/klein, sonst die Form. */
const gleich = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string'
    ? a.trim().toLocaleLowerCase('de-DE') === b.trim().toLocaleLowerCase('de-DE')
    : JSON.stringify(a) === JSON.stringify(b);
/** Für Prüffelder: auch ohne Leerzeichen, Bindestriche, Punkte und `*` („WV3307716“ = „WV 330 7716“). */
const kern = (w: unknown) => (typeof w === 'string' ? w.replace(/[\s*.\-/]+/g, '').toLocaleLowerCase('de-DE') : JSON.stringify(w));

export interface ZielAenderung {
  /** Feld des Ziels. */
  feld: string;
  /** Feld dieser Mappe, aus dem der Wert kommt. */
  von: string;
  wert: Wert;
  /** Was im Ziel steht; null = leer. */
  alt: Wert | null;
}
export interface ZielPruefung {
  feld: string;
  ziel: string;
  hier: Wert;
  dort: Wert;
}

/**
 * Was diese Mappe am Ziel ändern würde und welche Prüffelder nicht passen. Nur gefüllte Felder dieser Mappe; gleiche
 * Werte fallen weg.
 */
export function zielAbgleich(
  u: Uebernahme,
  werte: Record<string, unknown>,
  ziel: Record<string, unknown>,
): { aenderungen: ZielAenderung[]; pruefungen: ZielPruefung[] } {
  const aenderungen: ZielAenderung[] = [];
  for (const [h, d] of Object.entries(u.felder)) {
    const w = werte[h];
    if (leer(w) || gleich(w, ziel[d])) continue;
    aenderungen.push({ feld: d, von: h, wert: w as Wert, alt: leer(ziel[d]) ? null : (ziel[d] as Wert) });
  }
  const pruefungen: ZielPruefung[] = [];
  for (const [h, d] of Object.entries(u.pruefen ?? {})) {
    const hier = werte[h];
    const dort = ziel[d];
    if (!leer(hier) && !leer(dort) && kern(hier) !== kern(dort))
      pruefungen.push({ feld: h, ziel: d, hier: hier as Wert, dort: dort as Wert });
  }
  return { aenderungen, pruefungen };
}

/** Vorschau für das Formular (POST /api/mappen/uebernahme): Ziel, Änderungen, Prüffelder, ein neueres Papier. */
export interface UebernahmeVorschau {
  ziel: { id: string; titel: string; typId: string } | null;
  aenderungen: ZielAenderung[];
  pruefungen: ZielPruefung[];
  /** Eine andere Mappe dieses Typs mit neuerem Datum zeigt auf dasselbe Ziel: Dann gibt es keine Änderungen. */
  neuere?: { id: string; titel: string; datum: string };
}
