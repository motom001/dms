/**
 * Abgleich „steht im Dokument“ (#1717): Ein Auswahlfeld zeigt, ob Werte der verknüpften Mappe im Text des Dokuments
 * vorkommen – etwa „Passt zum Fahrzeug“ bei einer ABE oder einem Teilegutachten, gesucht werden Typgenehmigung und
 * HSN/TSN des Fahrzeugs. Auch anderswo nützlich: Steht die Vertragsnummer im Brief?
 *
 * Gespeichert am Auswahlfeld als `abgleich: { verweis, felder, werte }`. Leerzeichen, `*`, Punkte, Schrägstriche und
 * Bindestriche zählen beim Vergleich nicht („e1*2007/46*0123“ = „e1 2007/46 0123“), Groß- und Kleinschreibung auch
 * nicht. Nur „gefunden“ ist eine sichere Aussage; „nicht gefunden“ heißt: selbst prüfen – der Wert kann anders
 * geschrieben oder schlecht gelesen sein.
 *
 * Reine Funktionen für Server, Oberfläche und Tests; den Wert der verknüpften Mappe holt der Server mit den Rechten der
 * Person, beim Ausfüllen aus dem Dokument.
 */
import type { Dokumentabgleich, Feld, Wert } from './model/basis';
export type { Dokumentabgleich } from './model/basis';
import { einzigesZiel, zieleVon } from './verweisziele';
import { SCHLUESSEL } from './kennungen';
import { t } from './texte';

/** Höchstens so viele Felder der verknüpften Mappe. */
export const ABGLEICH_FELDER_MAX = 5;
/** Kürzere Werte zählen nicht – sie kämen zufällig im Text vor. */
export const ABGLEICH_MIN_ZEICHEN = 4;
/** Feldarten, deren Werte sich im Text suchen lassen. */
const SUCHBAR = new Set<Feld['typ']>(['text', 'zahl']);

export type AbgleichErgebnis = 'gefunden' | 'nichtGefunden' | 'nichtGeprueft';

/** Eingabe (Editor, Paket, Schnittstelle) bereinigen; ungültig = keine Angabe. */
export function bereinigeDokumentabgleich(e: unknown): Dokumentabgleich | undefined {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return undefined;
  const x = e as Record<string, unknown>;
  const verweis = typeof x.verweis === 'string' ? x.verweis.trim() : '';
  const felder = [...new Set((Array.isArray(x.felder) ? x.felder : [x.felder]).map((y) => (typeof y === 'string' ? y.trim() : '')))];
  if (!SCHLUESSEL.test(verweis) || !felder.length || felder.length > ABGLEICH_FELDER_MAX || !felder.every((y) => SCHLUESSEL.test(y)))
    return undefined;
  const werte = Array.isArray(x.werte) ? x.werte.map((y) => (typeof y === 'string' ? y.trim() : '')) : [];
  return werte.length === 3 && werte.every(Boolean) ? { verweis, felder, werte: werte as [string, string, string] } : { verweis, felder };
}

/** Die Optionen für gefunden, nicht gefunden und nicht geprüft: `werte` oder die ersten drei Optionen des Felds. */
export function abgleichWerte(f: Pick<Feld, 'optionen' | 'abgleich'>): Record<AbgleichErgebnis, string> | null {
  const w = f.abgleich?.werte ?? (f.optionen ?? []).slice(0, 3);
  return w.length === 3 ? { gefunden: w[0], nichtGefunden: w[1], nichtGeprueft: w[2] } : null;
}

/** Probleme am Mappentyp: Auswahlfeld mit drei passenden Optionen, Verweisfeld mit einem Zieltyp, suchbare Felder dort. */
export function abgleichProbleme(felder: readonly Feld[], f: Feld, felderVon: (typId: string) => readonly Feld[] | undefined): string[] {
  const a = f.abgleich;
  if (!a) return [];
  if (f.typ !== 'auswahl' || f.mehrfach) return [t('gemeinsam.abgleich.nur-auswahl')];
  const w = abgleichWerte(f);
  if (!w || Object.values(w).some((x) => !(f.optionen ?? []).includes(x))) return [t('gemeinsam.abgleich.drei-optionen')];
  const v = felder.find((x) => x.key === a.verweis);
  const ziel = v?.typ === 'referenz' ? einzigesZiel(v) : null;
  if (!v || !ziel) return [t('gemeinsam.abgleich.verweis-fehlt', { verweis: a.verweis })];
  const zielFelder = felderVon(ziel);
  if (!zielFelder) return [];
  return a.felder
    .filter((k) => !zielFelder.some((x) => x.key === k && SUCHBAR.has(x.typ)))
    .map((k) => t('gemeinsam.abgleich.feld-fehlt', { feld: k }));
}

/** Text zum Vergleichen: ohne Leerzeichen, `*`, Punkte, Schrägstriche und Bindestriche, klein. */
export const zumVergleich = (s: string) => s.replace(/[\s*.\-–/]+/g, '').toLocaleLowerCase('de-DE');

/**
 * Steht einer der Werte im Text? `werte`: die Werte der Felder der verknüpften Mappe. nichtGeprueft = keine Mappe oder
 * kein Wert, der lang genug ist.
 */
export function gleicheMitDokumentAb(text: string, werte: readonly Wert[]): { ergebnis: AbgleichErgebnis; wert?: string } {
  const gesucht = werte
    .flatMap((w) => (Array.isArray(w) ? w : [w]))
    .map((w) => (typeof w === 'number' ? String(w) : typeof w === 'string' ? w.trim() : ''))
    .filter((w) => zumVergleich(w).length >= ABGLEICH_MIN_ZEICHEN);
  if (!gesucht.length) return { ergebnis: 'nichtGeprueft' };
  const im = zumVergleich(text);
  const wert = gesucht.find((w) => im.includes(zumVergleich(w)) || alleTeile(text, w));
  return wert ? { ergebnis: 'gefunden', wert } : { ergebnis: 'nichtGefunden' };
}

/**
 * Zusammengesetzte Werte („9911/KCA“ für HSN/TSN) stehen im Dokument oft getrennt („HSN 9911 TSN KCA“): Dann zählt,
 * wenn jeder Teil als eigenes Wort im Text steht.
 */
function alleTeile(text: string, wert: string): boolean {
  const teile = wert.split('/').map((x) => x.trim());
  if (teile.length < 2 || teile.some((x) => x.length < 2)) return false;
  return teile.every((x) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text),
  );
}

/** Verweisfelder, deren Ziel für den Abgleich gebraucht wird – mit einem Zieltyp. */
export const abgleichVerweis = (felder: readonly Feld[], f: Feld): Feld | undefined => {
  const v = f.abgleich ? felder.find((x) => x.key === f.abgleich!.verweis && x.typ === 'referenz') : undefined;
  return v && zieleVon(v).length === 1 ? v : undefined;
};
