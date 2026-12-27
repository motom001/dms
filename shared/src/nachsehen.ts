/**
 * „Zum Nachsehen“ (#1568): Was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von sich aus
 * übernommen hat – je Mappe und Änderung ein Eintrag, neueste oben. Je Eintrag „Passt“, „Falsch“ (macht rückgängig und
 * speichert die Rückmeldung) und „Rückgängig“. Rückgängig geht über denselben Weg wie eine Änderung von Hand; was nicht
 * mehr zurückgeht, steht in Worten da. Gemeinsam für Server und Oberfläche.
 *
 * Arten:
 * - `zugeordnet`: Post einer vorhandenen Mappe zugeordnet (#337).
 * - `angelegt`: Mappe aus Post neu angelegt, weil der Mappentyp sicher erkannt war und es keine passende Mappe gab.
 * - `ausgefuellt`: leere Felder einer Mappe aus dem Dokument gefüllt (nie überschrieben) – oder aus einem Dienst im Netz
 *   abgerufen (#2185).
 * - `benannt`: Dokumente aus der Post, die noch den Namen von Scanner oder Handy trugen, passend benannt (#2608). Je Dokument
 *   ein Eintrag in `felder`: `key` ist seine Kennung, `vorher` der alte, `neu` der neue Name.
 * - `paket`: Paket selbst installiert, weil die Post es braucht (#2389); steht an der Post. Nur zur Kenntnis – entfernen
 *   lässt es sich in der Werkbank.
 */
import type { Vorschlaege } from './erkennung';
import type { Wert } from './model';

type NachsehenArt = 'zugeordnet' | 'angelegt' | 'ausgefuellt' | 'benannt' | 'paket';
const BEWERTUNGEN = ['passt', 'falsch'] as const;
export type Bewertung = (typeof BEWERTUNGEN)[number];
export const istBewertung = (x: unknown): x is Bewertung => (BEWERTUNGEN as readonly unknown[]).includes(x);

/**
 * Ein Feld, das Ablago gesetzt hat: vorher leer, danach `neu`. `exakt`: aus E-Rechnung oder Code gelesen, nicht gedeutet.
 * `vorher`: Hatte Ablago das Feld eben selbst gefüllt und ein Abruf aus einem Dienst im Netz (#2185) den Wert genauer
 * gesetzt, steht hier der gelesene Wert – Rückgängig stellt ihn wieder her statt das Feld zu leeren. Bei `benannt` der alte Name.
 */
export interface NachsehenFeld {
  key: string;
  neu: Wert;
  exakt?: boolean;
  vorher?: Wert;
}

export interface NachsehenEintrag {
  id: string;
  zeit: string;
  art: NachsehenArt;
  /** Die Mappe, die Ablago geändert oder angelegt hat. */
  mappe: string;
  /** Die Post, aus der es kam (bei `zugeordnet` und `angelegt`; bei `ausgefuellt`, wenn die Werte aus Post stammen). */
  post: string | null;
  /** Gesetzte Felder (`angelegt`, `ausgefuellt`) bzw. Dokumente mit neuem Namen (`benannt`). */
  felder: NachsehenFeld[];
  /** Warum und woher, in Worten (z. B. „Absender „Stadtwerke“ eindeutig über die Kundennummer“, „Angaben aus dem Dokument gelesen“). */
  grund: string;
  /** Aufgabe „Automatisch zugeordnet – bitte prüfen“ (#337), die mit diesem Eintrag erledigt wird. */
  aufgabe: string | null;
  bewertung: { wert: Bewertung; von: string; zeit: string } | null;
  rueckgaengig: { von: string; zeit: string; hinweis?: string } | null;
}

/** Was die Oberfläche bekommt: dazu Titel und Typ der Mappe(n) – nur, was die Person lesen darf. */
export interface NachsehenAnsicht extends NachsehenEintrag {
  titel: string;
  typId: string;
  postTitel?: string;
  /** Feldnamen zu den Keys (Beschriftung des Mappentyps); bei `benannt` der alte Name je Dokument. */
  labels: Record<string, string>;
  /** Die gesetzten Werte lesbar (wie in der Historie). */
  texte: Record<string, string>;
  /** Darf die Person rückgängig machen (Bearbeiten an der Mappe)? */
  darf: boolean;
}

/**
 * Nur Angaben am Brief selbst (Von, Datum, Betreff, #2186), keine andere Mappe berührt: steht nicht von sich aus in der
 * Liste und zählt nicht mit (#2392).
 */
export const nurAmBrief = (e: Pick<NachsehenEintrag, 'art' | 'mappe' | 'post'>) => e.art === 'ausgefuellt' && e.mappe === e.post;

/** Höchstens so viele Einträge je Abruf. */
export const NACHSEHEN_SEITE = 200;
/** So lange steht ein offener Eintrag von sich aus in der Liste (#2392). Danach gilt er als gesehen; geändert wird nichts. */
export const NACHSEHEN_TAGE = 30;
/** Ist der Eintrag noch offen (weder bewertet noch rückgängig)? */
export const offen = (e: Pick<NachsehenEintrag, 'bewertung' | 'rueckgaengig'>) => !e.bewertung && !e.rueckgaengig;

/** Ergebnis eines Abrufs von selbst (#2185): Vorschläge und Verweise ohne passende Mappe, wie nach dem Klick. */
export interface SelbstAbruf {
  paket: { id: string; name: string };
  angebot: string;
  vorschlaege: Vorschlaege;
  neu: Record<string, { typId: string; werte: Record<string, string | number>; fundstelle: string }>;
}
