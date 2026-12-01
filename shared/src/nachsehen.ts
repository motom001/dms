/**
 * „Zum Nachsehen“ (#1568): Was Ablago bei „Was Ablago darf“ → „Alles erledigen, ich prüfe danach“ von sich aus
 * übernommen hat – je Mappe und Änderung ein Eintrag, neueste oben. Je Eintrag „Passt“, „Falsch“ (macht rückgängig und
 * speichert die Rückmeldung) und „Rückgängig“. Rückgängig geht über denselben Weg wie eine Änderung von Hand; was nicht
 * mehr zurückgeht, steht in Worten da. Gemeinsam für Server und Oberfläche.
 *
 * Arten:
 * - `zugeordnet`: Post einer vorhandenen Mappe zugeordnet (#337).
 * - `angelegt`: Mappe aus Post neu angelegt, weil der Mappentyp sicher erkannt war und es keine passende Mappe gab.
 * - `ausgefuellt`: leere Felder einer Mappe aus dem Dokument gefüllt (nie überschrieben).
 */
import type { Wert } from './model';

const NACHSEHEN_ARTEN = ['zugeordnet', 'angelegt', 'ausgefuellt'] as const;
type NachsehenArt = (typeof NACHSEHEN_ARTEN)[number];
const BEWERTUNGEN = ['passt', 'falsch'] as const;
export type Bewertung = (typeof BEWERTUNGEN)[number];
export const istBewertung = (x: unknown): x is Bewertung => (BEWERTUNGEN as readonly unknown[]).includes(x);

/** Ein Feld, das Ablago gesetzt hat: vorher leer, danach `neu`. `exakt`: aus E-Rechnung oder Code gelesen, nicht gedeutet. */
export interface NachsehenFeld {
  key: string;
  neu: Wert;
  exakt?: boolean;
}

export interface NachsehenEintrag {
  id: string;
  zeit: string;
  art: NachsehenArt;
  /** Die Mappe, die Ablago geändert oder angelegt hat. */
  mappe: string;
  /** Die Post, aus der es kam (bei `zugeordnet` und `angelegt`; bei `ausgefuellt`, wenn die Werte aus Post stammen). */
  post: string | null;
  /** Gesetzte Felder (`angelegt`, `ausgefuellt`). */
  felder: NachsehenFeld[];
  /** Warum, in Worten (z. B. „Absender „Stadtwerke“ eindeutig über die Kundennummer“). */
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
  /** Feldnamen zu den Keys (Beschriftung des Mappentyps). */
  labels: Record<string, string>;
  /** Die gesetzten Werte lesbar (wie in der Historie). */
  texte: Record<string, string>;
  /** Darf die Person rückgängig machen (Bearbeiten an der Mappe)? */
  darf: boolean;
}

/** Höchstens so viele Einträge je Abruf. */
export const NACHSEHEN_SEITE = 200;
/** Ist der Eintrag noch offen (weder bewertet noch rückgängig)? */
export const offen = (e: Pick<NachsehenEintrag, 'bewertung' | 'rueckgaengig'>) => !e.bewertung && !e.rueckgaengig;
