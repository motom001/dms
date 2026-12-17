/**
 * Felder für mehrere Mappen auf einmal ändern (#1414): welche Felder angeboten werden, wann zwei Felder „dasselbe Feld“
 * sind, wer es darf und die Form von Lauf und Ergebnis. Server und Oberfläche rechnen mit denselben Regeln.
 *
 * **Dasselbe Feld:** gleiche Kennung (`key`), gleiche Feldart, beide einfach oder beide mehrfach, bei Verweisen
 * dieselben Ziel-Mappentypen und bei Auswahllisten dieselben Werte (Reihenfolge egal). Der Name allein zählt nie –
 * „Kostenstelle“ in zwei Typen ist nur dann dasselbe Feld, wenn auch die Kennung gleich ist. Gleiche Kennungen
 * entstehen, wenn Felder aus derselben Vorlage oder demselben Paket stammen oder in der Werkbank bewusst gleich
 * benannt sind.
 */
import type { Automatisierung } from './automatisierung';
import type { Feld, Mappentyp, Werte } from './model';
import { geschuetzteFelder, istLeer } from './model';
import { kreisVon } from './nummernkreis';
import { hatGesamt } from './verwaltungsrecht';

/** Höchstens so viele Mappen in einem Lauf. */
export const MEHRERE_AENDERN_HOECHSTENS = 20_000;
/** Kennung des Rechts an der Rolle (Ja/Nein-Feld der Systemrolle). */
const RECHT_MEHRERE_AENDERN = 'mehrere_aendern';

/** Nur leere Felder füllen, auch gesetzte überschreiben, oder das Feld leeren. */
export type AenderModus = 'leere' | 'ueberschreiben' | 'leeren';
export const AENDER_MODI: readonly AenderModus[] = ['leere', 'ueberschreiben', 'leeren'];

/** Feldarten ohne eigenen oder ohne frei setzbaren Wert. */
const OHNE_WERT = new Set<string>(['passwort', 'tabelle', 'zusammengesetzt']);

/**
 * Lässt sich dieses Feld für viele Mappen auf einmal setzen? Nicht: Systemfelder, berechnete Felder (#1034),
 * Passwörter, Tabellen, zusammengesetzte Felder, Nummernkreise, eindeutige Felder (ein Wert für viele Mappen wäre nie
 * eindeutig) und geschützte Felder.
 */
export function mehrfachAenderbar(typ: Pick<Mappentyp, 'system' | 'felder'>, f: Feld): boolean {
  if (f.system || f.berechnetVon || OHNE_WERT.has(f.typ) || f.eindeutig || kreisVon(f)) return false;
  return !(f.key in geschuetzteFelder(typ));
}

const sortiert = (l: readonly string[] | undefined) => [...(l ?? [])].sort();

/** Merkmal für „dasselbe Feld“: Kennung, Feldart, mehrfach, Verweisziele, Werteliste. */
export function feldMerkmal(f: Feld): string {
  return JSON.stringify([
    f.key,
    f.typ,
    !!f.mehrfach,
    f.typ === 'referenz' ? sortiert(f.zielTypen) : null,
    f.typ === 'auswahl' ? sortiert(f.optionen) : null,
  ]);
}

export interface GemeinsamesFeld {
  key: string;
  label: string;
  /** Das Feld des ersten Mappentyps – danach richtet sich die Eingabe. */
  feld: Feld;
}

/** Felder, die es in allen diesen Mappentypen gibt und die dort dasselbe Feld sind. */
export function gemeinsameFelder(typen: readonly Mappentyp[]): GemeinsamesFeld[] {
  const [erster, ...rest] = typen;
  if (!erster) return [];
  return erster.felder
    .filter((f) => mehrfachAenderbar(erster, f))
    .filter((f) => rest.every((typ) => typ.felder.some((g) => mehrfachAenderbar(typ, g) && feldMerkmal(g) === feldMerkmal(f))))
    .map((f) => ({ key: f.key, label: f.label, feld: f }));
}

/** Was der Lauf in dieser Mappe schreiben würde; null = auslassen (Wert schon gesetzt bzw. schon so). */
export function neuerWert(
  modus: AenderModus,
  alt: Werte[string] | undefined,
  wert: Werte[string] | null,
): Werte[string] | null | undefined {
  if (modus === 'leeren') return istLeer(alt) ? undefined : null;
  if (modus === 'leere' && !istLeer(alt)) return undefined;
  return JSON.stringify(alt ?? null) === JSON.stringify(wert ?? null) ? undefined : wert;
}

/**
 * Darf die Person mehrere Mappen auf einmal ändern? Mit „Gesamte Verwaltung“ immer; sonst nur, wenn eine ihrer Rollen
 * das Recht hat. Konten, die kein Mensch sind, nie.
 */
export function darfMehrereAendern(
  b: { verwaltung?: string[] | null; art?: string } | null | undefined,
  rollen: ReadonlyArray<{ werte: Werte }>,
): boolean {
  if (!b || b.art) return false;
  return hatGesamt(b) || rollen.some((r) => r.werte[RECHT_MEHRERE_AENDERN] === true);
}

/** Warum eine Mappe nicht geändert wurde. */
export type AuslassGrund =
  'unbekannt' | 'recht' | 'feld' | 'gesetzt' | 'gleich' | 'zwischendurch' | 'pruefung' | 'automatisierung' | 'fehler' | 'abgebrochen';

export interface AuslassEintrag {
  id: string;
  titel: string;
  grund: AuslassGrund;
  /** Lesbarer Grund in der Sprache der startenden Person. */
  text: string;
  /** „nicht übernommen“ (Automatisierung): ihre Kennung, für den Verweis auf den Verlauf. */
  automatisierung?: string;
  /** „zwischendurch geändert“: von wem und wann (die Oberfläche zeigt die Uhrzeit). */
  name?: string;
  zeit?: string;
}

/** Zustand eines Laufs, für alle Prozesse gleich (Kurzzustand). */
export interface MehrereAendernLauf {
  id: string;
  von: string;
  feld: string;
  label: string;
  modus: AenderModus;
  /** Startzeitpunkt: Was an einer Mappe seitdem an diesem Feld geändert wurde, bleibt. */
  start: string;
  gesamt: number;
  erledigt: number;
  geaendert: number;
  /** Nicht übernommen: Eine Automatisierung hat den Wert zurückgesetzt oder ist fehlgeschlagen. */
  nichtUebernommen: number;
  ausgelassen: number;
  liste: AuslassEintrag[];
  zustand: 'laeuft' | 'fertig' | 'abgebrochen' | 'unterbrochen';
  /** Zuletzt gemeldet (ms): Bleibt das lange aus, ist der Prozess weg („unterbrochen“). */
  puls: number;
  ende: string | null;
}

/** Was eine Automatisierung zum Auswählen braucht (Teil von `Automatisierung`). */
type AutomatisierungKurz = Pick<Automatisierung, 'id' | 'name' | 'aktiv' | 'angehalten' | 'wenn' | 'dann' | 'sonst'>;

/**
 * Automatisierungen, die eine Änderung dieses Felds an Mappen dieses Typs auslöst: „Mappe gespeichert“ (für den Typ
 * oder alle, ohne Feldliste oder mit diesem Feld) und „Datum erreicht“ an diesem Feld (läuft beim Speichern, wenn das
 * Datum schon im Vorlauf liegt).
 */
export function betroffeneAutomatisierungen<T extends AutomatisierungKurz>(liste: readonly T[], typId: string, feld: string): T[] {
  return liste.filter((a) => {
    if (!a.aktiv || a.angehalten) return false;
    const w = a.wenn;
    if (w.art === 'datum') return w.typ === typId && w.feld === feld && w.vorlauf > 0;
    if (w.art !== 'mappe.geaendert') return false;
    return (!w.typ || w.typ === typId) && (!w.felder?.length || w.felder.includes(feld));
  });
}

/** Schickt die Automatisierung etwas nach außen (E-Mail, Adresse im Netz)? Die Rückfrage nennt sie gesondert. */
export const nachAussen = (a: Pick<Automatisierung, 'dann' | 'sonst'>) =>
  [...a.dann, ...a.sonst].some((k) => k.art === 'email' || k.art === 'url');
