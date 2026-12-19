/**
 * Dokumente in der Mappe groß ansehen (#2207): was ein Rechtsklick auf die Zeile tut und welches Bild die Vorschau beim
 * Darüberfahren zeigt. Ohne React, damit es sich prüfen lässt.
 */
import type { Dokument } from '../../../../shared/src/model';
import type { Sicht } from './hilfen';

/** Wartezeit, bis die Vorschau beim Darüberfahren erscheint – kurz, aber nicht schon beim Vorbeiziehen der Maus. */
export const VORSCHAU_NACH_MS = 450;

/** Stellen, an denen der Browser sein eigenes Menü behält: Eingaben, Links, Text zum Markieren, die offene Anzeige.
 * Nicht `form`: Die ganze Mappe ist ein Formular. */
const EIGENES_MENUE = 'a, input, textarea, select, pre, .asnform, .dokansicht, .pdfseiten, .leerseiten, [role="menu"], .menue-baustein';

/**
 * Öffnet ein Rechtsklick auf die Zeile das Menü „⋯“ von Ablago? Nicht mit Umschalt (dann das Menü des Browsers), nicht
 * am Handy (langes Tippen bleibt beim Browser), nicht über Eingaben, Links, Text und der offenen Anzeige.
 */
export function rechtsklickOeffnetMenue(e: { shiftKey: boolean; target: EventTarget | null }, handy: boolean): boolean {
  if (e.shiftKey || handy) return false;
  const ziel = e.target as { closest?(s: string): unknown } | null;
  return !ziel?.closest?.(EIGENES_MENUE);
}

/**
 * Bild für die Vorschau beim Darüberfahren, passend zu dem, was „Ansehen“ zeigt: die erste Seite der Archivfassung oder
 * des PDFs, ein Bild selbst; sonst keins (Lesefassung, entsperrtes PDF, nicht anzeigbar) – dann bleibt es beim kleinen
 * Vorschaubild.
 */
export function grossesVorschaubild(sicht: Sicht, ersteSeite: (archiv: boolean) => string): string | null {
  if (sicht?.art === 'archiv') return ersteSeite(true);
  if (sicht?.art === 'original') return sicht.pdf ? ersteSeite(false) : sicht.url;
  return null;
}

/** Breite der großen Vorschau; die Höhe folgt der Seite (höchstens 90 % des Fensters). */
export const GROSS_BREITE = 320;

/** Wo die große Vorschau liegt: rechts neben dem kleinen Bild, sonst links; senkrecht ins Fenster geschoben. */
export function grossLage(
  bild: { top: number; left: number; right: number },
  fenster: { breite: number; hoehe: number },
  hoehe: number,
): { top: number; left: number } {
  const rand = 8;
  const rechts = bild.right + rand + GROSS_BREITE + rand <= fenster.breite;
  const left = rechts ? bild.right + rand : Math.max(rand, bild.left - rand - GROSS_BREITE);
  const top = Math.max(rand, Math.min(bild.top, fenster.hoehe - rand - hoehe));
  return { top, left };
}

/** Was im großen Fenster blättert (#2207): die Dokumente der Liste in ihrer Reihenfolge, ohne Entfernte und ohne, was
 * sich nicht ansehen lässt. */
export function fensterReihe(reihe: Dokument[], entfernt: string[], ansehbar: (x: Dokument) => boolean): Dokument[] {
  return reihe.filter((x) => !entfernt.includes(x.id) && ansehbar(x));
}

/** Das Dokument einen Schritt weiter oder zurück; am Anfang und am Ende keins (kein Sprung ans andere Ende). */
export function blaettern<T>(reihe: T[], jetzt: number, schritt: -1 | 1): T | undefined {
  if (jetzt < 0) return undefined;
  return reihe[jetzt + schritt];
}

/** Punkte im Menü „⋯“, die im Fenster bleiben: ein neuer Tab und Herunterladen. */
const IM_FENSTER = new Set(['tab', 'laden', 'pdfa', 'original', 'anlagen']);

/** Schließt ein Punkt im Menü „⋯“ das Fenster zuerst? Ja, außer neuer Tab und Herunterladen – alles andere (Text,
 * Seiten, Schwärzen, Umbenennen …) geht unter der Zeile auf. */
export function schliesstFenster(key: string): boolean {
  return !IM_FENSTER.has(key);
}
